using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using backend.Data;
using backend.DTOs.Orders;
using backend.Helpers;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

public class CreateShipmentRequest
{
    [Range(1, int.MaxValue)] public int OrderId { get; set; }
    [Required, MaxLength(100)] public string Carrier { get; set; } = "TechXpress Express";
    [MaxLength(150)] public string? TrackingNumber { get; set; }
    public DateTime? EstimatedDeliveryAt { get; set; }
    public bool MarkOrderShipped { get; set; } = true;
}

public class AddShipmentEventRequest
{
    [Required, MaxLength(50)] public string Status { get; set; } = "InTransit"; // LabelCreated | InTransit | OutForDelivery | Delivered | FailedAttempt | Returned
    [MaxLength(150)] public string? Location { get; set; }
    [Required, MaxLength(500)] public string Description { get; set; } = string.Empty;
}

[ApiController]
[Authorize]
[Route("api/shipments")]
public class ShipmentsController : ControllerBase
{
    private readonly TechXpressDbContext _db;
    private readonly OrderService _orders;
    private readonly AuditLogService _audit;

    public ShipmentsController(TechXpressDbContext db, OrderService orders, AuditLogService audit)
    {
        _db = db;
        _orders = orders;
        _audit = audit;
    }

    private string ActorId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpGet("order/{orderId:int}")]
    public async Task<ActionResult<List<ShipmentDto>>> GetForOrder(int orderId)
    {
        var canAll = Permissions.UserHasPermission(User, Permissions.OrdersView);
        var ownsOrder = await _db.Orders.AsNoTracking().AnyAsync(o => o.Id == orderId && (canAll || o.UserId == ActorId));
        if (!ownsOrder) return NotFound(ApiResponse.Fail("Order not found."));

        var list = await _db.Shipments.AsNoTracking()
            .Where(s => s.OrderId == orderId)
            .OrderByDescending(s => s.CreatedAt)
            .Select(s => new ShipmentDto(
                s.Id, s.Carrier, s.TrackingNumber, s.Status, s.EstimatedDeliveryAt, s.ShippedAt, s.DeliveredAt,
                s.Events.OrderBy(e => e.OccurredAt).Select(e => new ShipmentEventDto(e.Id, e.Status, e.Location, e.Description, e.OccurredAt)).ToList()))
            .ToListAsync();

        return Ok(list);
    }

    [Authorize(Policy = Permissions.OrdersManage)]
    [HttpPost]
    public async Task<IActionResult> Create(CreateShipmentRequest req)
    {
        var order = await _db.Orders.FirstOrDefaultAsync(o => o.Id == req.OrderId);
        if (order is null) return NotFound(ApiResponse.Fail("Order not found."));

        if (order.Status == OrderStatuses.Cancelled || order.Status == OrderStatuses.Failed)
            return Conflict(ApiResponse.Fail("Cannot create a shipment for a cancelled or failed order."));

        var now = DateTime.UtcNow;
        var tracking = string.IsNullOrWhiteSpace(req.TrackingNumber)
            ? $"TRK-{DateTime.UtcNow:yyyyMMdd}-{order.Id:D5}"
            : req.TrackingNumber.Trim();

        var shipment = new Shipment
        {
            OrderId = order.Id,
            Carrier = req.Carrier.Trim(),
            TrackingNumber = tracking,
            Status = req.MarkOrderShipped ? "InTransit" : "LabelCreated",
            EstimatedDeliveryAt = req.EstimatedDeliveryAt ?? now.AddDays(3),
            ShippedAt = req.MarkOrderShipped ? now : null,
            CreatedAt = now
        };
        shipment.Events.Add(new ShipmentEvent
        {
            Status = shipment.Status,
            Location = "Cairo Fulfillment Hub",
            Description = req.MarkOrderShipped
                ? $"Dispatched via {shipment.Carrier} (Tracking: {tracking})"
                : $"Shipping label created for {shipment.Carrier}",
            OccurredAt = now
        });

        _db.Shipments.Add(shipment);
        await _db.SaveChangesAsync();

        if (req.MarkOrderShipped && OrderStatuses.CanTransition(order.Status, OrderStatuses.Shipped))
        {
            await _orders.ChangeStatusAsync(order.Id, OrderStatuses.Shipped, ActorId, isAdmin: true,
                $"Shipped via {shipment.Carrier} ({tracking})");
        }

        await _audit.LogAsync(ActorId, User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            "ShipmentCreated", "Shipment", shipment.Id.ToString(), null,
            new { order.OrderNumber, shipment.Carrier, shipment.TrackingNumber }, null,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return CreatedAtAction(nameof(GetForOrder), new { orderId = order.Id }, new ShipmentDto(
            shipment.Id, shipment.Carrier, shipment.TrackingNumber, shipment.Status,
            shipment.EstimatedDeliveryAt, shipment.ShippedAt, shipment.DeliveredAt,
            shipment.Events.Select(e => new ShipmentEventDto(e.Id, e.Status, e.Location, e.Description, e.OccurredAt)).ToList()));
    }

    [Authorize(Policy = Permissions.OrdersManage)]
    [HttpPost("{shipmentId:int}/events")]
    public async Task<IActionResult> AddEvent(int shipmentId, AddShipmentEventRequest req)
    {
        var shipment = await _db.Shipments.Include(s => s.Order).Include(s => s.Events)
            .FirstOrDefaultAsync(s => s.Id == shipmentId);
        if (shipment is null) return NotFound(ApiResponse.Fail("Shipment not found."));

        var now = DateTime.UtcNow;
        var st = req.Status.Trim();
        shipment.Status = st;
        shipment.UpdatedAt = now;
        if (st == "InTransit" && shipment.ShippedAt is null) shipment.ShippedAt = now;
        if (st == "Delivered") shipment.DeliveredAt = now;

        var ev = new ShipmentEvent
        {
            ShipmentId = shipment.Id,
            Status = st,
            Location = req.Location?.Trim(),
            Description = req.Description.Trim(),
            OccurredAt = now
        };
        _db.ShipmentEvents.Add(ev);
        await _db.SaveChangesAsync();

        // Sync order lifecycle when carrier scans OutForDelivery or Delivered
        var orderStatusTarget = st switch
        {
            "OutForDelivery" => OrderStatuses.OutForDelivery,
            "Delivered" => OrderStatuses.Delivered,
            _ => null
        };
        if (orderStatusTarget is not null && OrderStatuses.CanTransition(shipment.Order.Status, orderStatusTarget))
        {
            await _orders.ChangeStatusAsync(shipment.OrderId, orderStatusTarget, ActorId, isAdmin: true,
                $"{shipment.Carrier}: {req.Description.Trim()}");
        }

        return Ok(new ShipmentDto(
            shipment.Id, shipment.Carrier, shipment.TrackingNumber, shipment.Status,
            shipment.EstimatedDeliveryAt, shipment.ShippedAt, shipment.DeliveredAt,
            shipment.Events.OrderBy(e => e.OccurredAt)
                .Select(e => new ShipmentEventDto(e.Id, e.Status, e.Location, e.Description, e.OccurredAt)).ToList()));
    }
}
