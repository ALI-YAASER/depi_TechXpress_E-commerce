using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Security.Cryptography;
using backend.Data;
using backend.Helpers;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

public class CreateReturnItemInput
{
    [Range(1, int.MaxValue)] public int OrderItemId { get; set; }
    [Range(1, 100)] public int Quantity { get; set; } = 1;
    [MaxLength(300)] public string? ConditionNotes { get; set; }
}

public class CreateReturnRequestDto
{
    [Range(1, int.MaxValue)] public int OrderId { get; set; }
    [Required] public string Type { get; set; } = "Return"; // Return | Replacement | Exchange | WarrantyClaim
    [Required, MaxLength(500)] public string Reason { get; set; } = string.Empty;
    [MaxLength(1000)] public string? CustomerNotes { get; set; }
    [Required, MinLength(1)] public List<CreateReturnItemInput> Items { get; set; } = new();
}

public class UpdateReturnStatusRequest
{
    [Required] public string Status { get; set; } = string.Empty; // Approved | Rejected | ItemReceived | Inspected | Completed
    public bool? RestockItems { get; set; }
    [MaxLength(1000)] public string? AdminNotes { get; set; }
}

public record ReturnItemDto(int Id, int OrderItemId, string ProductName, string? Sku, int Quantity, string? ConditionNotes);

public record ReturnRequestDto(
    int Id, string RmaNumber, int OrderId, string OrderNumber,
    string? CustomerEmail, string Type, string Status,
    string Reason, string? CustomerNotes, string? AdminNotes,
    bool RestockItems, DateTime CreatedAt, DateTime? UpdatedAt,
    List<ReturnItemDto> Items);

[ApiController]
[Authorize]
[Route("api/returns")]
public class ReturnsController : ControllerBase
{
    private static readonly string[] ValidTypes = { "Return", "Replacement", "Exchange", "WarrantyClaim" };
    private static readonly string[] ValidStatuses = { "Requested", "Approved", "Rejected", "ItemReceived", "Inspected", "Completed" };

    private readonly TechXpressDbContext _db;
    private readonly InventoryService _inventory;
    private readonly NotificationService _notifications;
    private readonly AuditLogService _audit;

    public ReturnsController(
        TechXpressDbContext db,
        InventoryService inventory,
        NotificationService notifications,
        AuditLogService audit)
    {
        _db = db;
        _inventory = inventory;
        _notifications = notifications;
        _audit = audit;
    }

    private string ActorId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpPost]
    public async Task<IActionResult> Create(CreateReturnRequestDto req)
    {
        var returnType = ValidTypes.FirstOrDefault(t => string.Equals(t, req.Type.Trim(), StringComparison.OrdinalIgnoreCase));
        if (returnType is null)
            return BadRequest(ApiResponse.Fail($"Type must be one of: {string.Join(", ", ValidTypes)}."));

        var order = await _db.Orders
            .Include(o => o.OrderItems)
            .Include(o => o.ReturnRequests).ThenInclude(r => r.Items)
            .FirstOrDefaultAsync(o => o.Id == req.OrderId && o.UserId == ActorId);
        if (order is null) return NotFound(ApiResponse.Fail("Order not found."));

        if (order.Status != OrderStatuses.Delivered && order.Status != OrderStatuses.ReturnRequested)
            return Conflict(ApiResponse.Fail("Returns and warranty claims can only be opened after the order is Delivered."));

        // Enforce ReturnWindowDays unless WarrantyClaim (checked against product warranty months)
        var returnWindowSetting = await _db.SystemSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Key == "ReturnWindowDays");
        var windowDays = returnWindowSetting is not null && int.TryParse(returnWindowSetting.Value, out var d) ? d : 14;
        var daysSinceUpdate = (DateTime.UtcNow - (order.UpdatedAt ?? order.CreatedAt)).TotalDays;

        if (returnType != "WarrantyClaim" && daysSinceUpdate > windowDays)
            return Conflict(ApiResponse.Fail($"Standard return window of {windowDays} days has expired. Use WarrantyClaim if product warranty applies."));

        foreach (var itemReq in req.Items)
        {
            var oi = order.OrderItems.FirstOrDefault(i => i.Id == itemReq.OrderItemId);
            if (oi is null)
                return BadRequest(ApiResponse.Fail($"Order item #{itemReq.OrderItemId} does not belong to this order."));

            if (returnType == "WarrantyClaim")
            {
                var warrantyMonths = oi.WarrantyMonthsSnapshot ?? 12;
                if (DateTime.UtcNow > (order.UpdatedAt ?? order.CreatedAt).AddMonths(warrantyMonths))
                    return Conflict(ApiResponse.Fail($"Warranty period ({warrantyMonths} months) for '{oi.ProductNameSnapshot}' has expired."));
            }

            var alreadyClaimedQty = order.ReturnRequests
                .Where(r => r.Status != "Rejected")
                .SelectMany(r => r.Items)
                .Where(ri => ri.OrderItemId == oi.Id)
                .Sum(ri => ri.Quantity);

            if (alreadyClaimedQty + itemReq.Quantity > oi.Quantity)
                return Conflict(ApiResponse.Fail($"Cannot return more units of '{oi.ProductNameSnapshot}' than purchased ({oi.Quantity - alreadyClaimedQty} remaining)."));
        }

        var now = DateTime.UtcNow;
        var rmaNumber = $"RMA-{now:yyyyMMdd}-{RandomNumberGenerator.GetInt32(100000, 999999)}";
        var rr = new ReturnRequest
        {
            RmaNumber = rmaNumber,
            OrderId = order.Id,
            UserId = ActorId,
            GuestEmail = order.GuestEmail,
            Type = returnType,
            Status = "Requested",
            Reason = req.Reason.Trim(),
            CustomerNotes = req.CustomerNotes?.Trim(),
            RestockItems = returnType is "Return" or "Exchange",
            CreatedAt = now
        };
        foreach (var i in req.Items)
        {
            rr.Items.Add(new ReturnItem
            {
                OrderItemId = i.OrderItemId,
                Quantity = i.Quantity,
                ConditionNotes = i.ConditionNotes?.Trim()
            });
        }

        _db.ReturnRequests.Add(rr);

        if (order.Status == OrderStatuses.Delivered)
        {
            order.Status = OrderStatuses.ReturnRequested;
            order.UpdatedAt = now;
            _db.OrderStatusHistories.Add(new OrderStatusHistory
            {
                OrderId = order.Id,
                OldStatus = OrderStatuses.Delivered,
                NewStatus = OrderStatuses.ReturnRequested,
                ChangedAt = now,
                ChangedByUserId = ActorId,
                ActorRole = Roles.Customer,
                Note = $"{returnType} request opened ({rmaNumber}): {rr.Reason}"
            });
        }

        await _db.SaveChangesAsync();
        await _notifications.NotifyUserAsync(ActorId, "Return", $"RMA {rmaNumber} Created",
            $"Your {returnType} request for Order #{order.OrderNumber} has been logged.", $"/orders/{order.Id}");

        var dto = await ProjectQuery(_db.ReturnRequests.AsNoTracking().Where(r => r.Id == rr.Id)).FirstAsync();
        return StatusCode(StatusCodes.Status201Created, dto);
    }

    [HttpPost("order/{orderId:int}/cancel")]
    public async Task<IActionResult> CancelByOrder(int orderId)
    {
        var rr = await _db.ReturnRequests
            .Include(r => r.Order)
            .Where(r => r.OrderId == orderId && r.UserId == ActorId && (r.Status == "Pending" || r.Status == "Requested"))
            .OrderByDescending(r => r.Id)
            .FirstOrDefaultAsync();

        if (rr is null)
            return NotFound(ApiResponse.Fail("No active return request found for this order."));

        var now = DateTime.UtcNow;
        rr.Status = "Cancelled";
        rr.UpdatedAt = now;

        if (rr.Order.Status == OrderStatuses.ReturnRequested)
        {
            rr.Order.Status = OrderStatuses.Delivered;
            rr.Order.UpdatedAt = now;
            _db.OrderStatusHistories.Add(new OrderStatusHistory
            {
                OrderId = rr.OrderId,
                OldStatus = OrderStatuses.ReturnRequested,
                NewStatus = OrderStatuses.Delivered,
                ChangedAt = now,
                ChangedByUserId = ActorId,
                ActorRole = Roles.Customer,
                Note = $"RMA {rr.RmaNumber} cancelled by customer"
            });
        }

        await _db.SaveChangesAsync();
        return Ok(new { message = "Return request cancelled.", orderStatus = rr.Order.Status });
    }

    [HttpGet("my")]
    public async Task<ActionResult<List<ReturnRequestDto>>> My()
    {
        var list = await ProjectQuery(_db.ReturnRequests.AsNoTracking().Where(r => r.UserId == ActorId))
            .OrderByDescending(r => r.CreatedAt).ToListAsync();
        return Ok(list);
    }

    [Authorize(Policy = Permissions.ReturnsManage)]
    [HttpGet]
    public async Task<ActionResult<PagedResult<ReturnRequestDto>>> AdminList([FromQuery] PaginationParams page, [FromQuery] string? status = null)
    {
        var q = _db.ReturnRequests.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(r => r.Status == status.Trim());

        var total = await q.CountAsync();
        var items = await ProjectQuery(q.OrderByDescending(r => r.CreatedAt))
            .Skip((page.Page - 1) * page.PageSize).Take(page.PageSize)
            .ToListAsync();

        return Ok(new PagedResult<ReturnRequestDto> { Items = items, Page = page.Page, PageSize = page.PageSize, TotalCount = total });
    }

    [Authorize(Policy = Permissions.ReturnsManage)]
    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, UpdateReturnStatusRequest req)
    {
        var targetStatus = ValidStatuses.FirstOrDefault(s => string.Equals(s, req.Status.Trim(), StringComparison.OrdinalIgnoreCase));
        if (targetStatus is null)
            return BadRequest(ApiResponse.Fail($"Invalid return status. Allowed: {string.Join(", ", ValidStatuses)}."));

        var rr = await _db.ReturnRequests
            .Include(r => r.Order)
            .Include(r => r.Items).ThenInclude(i => i.OrderItem)
            .FirstOrDefaultAsync(r => r.Id == id);
        if (rr is null) return NotFound(ApiResponse.Fail("Return request not found."));

        var prevStatus = rr.Status;
        var now = DateTime.UtcNow;

        await using var tx = await _db.Database.BeginTransactionAsync();
        rr.Status = targetStatus;
        if (req.RestockItems.HasValue) rr.RestockItems = req.RestockItems.Value;
        if (!string.IsNullOrWhiteSpace(req.AdminNotes)) rr.AdminNotes = req.AdminNotes.Trim();
        rr.UpdatedAt = now;

        // Restock items only once when entering ItemReceived or Completed (if not already ItemReceived/Completed)
        var wasRestocked = prevStatus is "ItemReceived" or "Inspected" or "Completed";
        if (!wasRestocked && targetStatus is "ItemReceived" or "Completed" && rr.RestockItems)
        {
            foreach (var item in rr.Items.Where(i => i.OrderItem.ProductId.HasValue))
            {
                await _inventory.RestockReturnAsync(
                    item.OrderItem.ProductId!.Value,
                    item.OrderItem.ProductVariantId,
                    item.Quantity,
                    rr.RmaNumber,
                    ActorId,
                    $"Restocked from {rr.Type} {rr.RmaNumber}");
            }
        }

        if (targetStatus == "ItemReceived" && OrderStatuses.CanTransition(rr.Order.Status, OrderStatuses.Returned))
        {
            var old = rr.Order.Status;
            rr.Order.Status = OrderStatuses.Returned;
            rr.Order.UpdatedAt = now;
            _db.OrderStatusHistories.Add(new OrderStatusHistory
            {
                OrderId = rr.OrderId, OldStatus = old, NewStatus = OrderStatuses.Returned,
                ChangedAt = now, ChangedByUserId = ActorId, Note = $"RMA {rr.RmaNumber} items received"
            });
        }
        else if (targetStatus == "Completed" && OrderStatuses.CanTransition(rr.Order.Status, OrderStatuses.RefundPending))
        {
            var old = rr.Order.Status;
            rr.Order.Status = OrderStatuses.RefundPending;
            rr.Order.UpdatedAt = now;
            _db.OrderStatusHistories.Add(new OrderStatusHistory
            {
                OrderId = rr.OrderId, OldStatus = old, NewStatus = OrderStatuses.RefundPending,
                ChangedAt = now, ChangedByUserId = ActorId, Note = $"RMA {rr.RmaNumber} completed & queued for refund"
            });
        }
        else if (targetStatus == "Rejected" && rr.Order.Status == OrderStatuses.ReturnRequested && OrderStatuses.CanTransition(rr.Order.Status, OrderStatuses.Delivered))
        {
            rr.Order.Status = OrderStatuses.Delivered;
            rr.Order.UpdatedAt = now;
            _db.OrderStatusHistories.Add(new OrderStatusHistory
            {
                OrderId = rr.OrderId, OldStatus = OrderStatuses.ReturnRequested, NewStatus = OrderStatuses.Delivered,
                ChangedAt = now, ChangedByUserId = ActorId, Note = $"RMA {rr.RmaNumber} rejected: {rr.AdminNotes}"
            });
        }

        await _db.SaveChangesAsync();
        await tx.CommitAsync();

        await _audit.LogAsync(ActorId, User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            "ReturnStatusChanged", "ReturnRequest", id.ToString(),
            new { Status = prevStatus }, new { Status = targetStatus, rr.RestockItems }, req.AdminNotes,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        await _notifications.NotifyUserAsync(rr.UserId, "Return",
            $"RMA {rr.RmaNumber} Updated: {targetStatus}",
            $"Your {rr.Type} request for Order #{rr.Order.OrderNumber} is now {targetStatus}.",
            $"/orders/{rr.OrderId}");

        var dto = await ProjectQuery(_db.ReturnRequests.AsNoTracking().Where(r => r.Id == id)).FirstAsync();
        return Ok(dto);
    }

    private static IQueryable<ReturnRequestDto> ProjectQuery(IQueryable<ReturnRequest> q) =>
        q.Select(r => new ReturnRequestDto(
            r.Id, r.RmaNumber, r.OrderId, r.Order.OrderNumber, r.GuestEmail,
            r.Type, r.Status, r.Reason, r.CustomerNotes, r.AdminNotes,
            r.RestockItems, r.CreatedAt, r.UpdatedAt,
            r.Items.Select(i => new ReturnItemDto(
                i.Id, i.OrderItemId, i.OrderItem.ProductNameSnapshot, i.OrderItem.Skusnapshot,
                i.Quantity, i.ConditionNotes)).ToList()));
}
