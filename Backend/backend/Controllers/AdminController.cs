using System.Security.Claims;
using backend.Data;
using backend.DTOs.Admin;
using backend.DTOs.Orders;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

[ApiController]
[Authorize]
[Route("api/admin")]
public class AdminController : ControllerBase
{
    private readonly OrderService _orders;
    private readonly DashboardService _dashboard;
    private readonly TechXpressDbContext _db;
    private readonly AuditLogService _audit;
    private readonly InventoryService _inventory;

    public AdminController(
        OrderService orders,
        DashboardService dashboard,
        TechXpressDbContext db,
        AuditLogService audit,
        InventoryService inventory)
    {
        _orders = orders;
        _dashboard = dashboard;
        _db = db;
        _audit = audit;
        _inventory = inventory;
    }

    private string ActorId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;
    private string? ActorEmail => User.FindFirstValue(ClaimTypes.Email);
    private string ActorRoles => string.Join(",", User.FindAll(ClaimTypes.Role).Select(c => c.Value));

    // ------------------------------------------------------------ dashboard

    [Authorize(Policy = Permissions.DashboardView)]
    [HttpGet("dashboard/stats")]
    public async Task<IActionResult> Stats([FromQuery] DateTime? from, [FromQuery] DateTime? to)
    {
        if (from > to) return BadRequest(ApiResponse.Fail("'from' must not be after 'to'."));
        return Ok(await _dashboard.GetStatsAsync(from, to));
    }

    [Authorize(Policy = Permissions.DashboardView)]
    [HttpGet("dashboard/sales")]
    public async Task<IActionResult> Sales(
        [FromQuery] DateTime? from, [FromQuery] DateTime? to, [FromQuery] string groupBy = "day")
    {
        var byMonth = string.Equals(groupBy, "month", StringComparison.OrdinalIgnoreCase);
        if (!byMonth && !string.Equals(groupBy, "day", StringComparison.OrdinalIgnoreCase))
            return BadRequest(ApiResponse.Fail("groupBy must be 'day' or 'month'."));

        var end = (to ?? DateTime.UtcNow).Date;
        var start = (from ?? end.AddDays(byMonth ? -364 : -29)).Date;
        if (start > end) return BadRequest(ApiResponse.Fail("'from' must not be after 'to'."));
        if (!byMonth && (end - start).TotalDays > 366)
            return BadRequest(ApiResponse.Fail("Daily range cannot exceed 366 days. Use groupBy=month."));
        if (byMonth && (end.Year - start.Year) * 12 + end.Month - start.Month > 60)
            return BadRequest(ApiResponse.Fail("Monthly range cannot exceed 60 months."));

        return Ok(await _dashboard.GetSalesAsync(start, end, byMonth));
    }

    [Authorize(Policy = Permissions.DashboardView)]
    [HttpGet("dashboard/best-sellers")]
    public async Task<IActionResult> BestSellers(
        [FromQuery] int take = 5, [FromQuery] DateTime? from = null, [FromQuery] DateTime? to = null)
    {
        if (take is < 1 or > 50) return BadRequest(ApiResponse.Fail("take must be between 1 and 50."));
        return Ok(await _dashboard.GetBestSellersAsync(take, from, to));
    }

    [Authorize(Policy = Permissions.DashboardView)]
    [HttpGet("dashboard/low-stock")]
    public async Task<IActionResult> LowStock([FromQuery] int take = 10)
    {
        if (take is < 1 or > 100) return BadRequest(ApiResponse.Fail("take must be between 1 and 100."));
        return Ok(await _dashboard.GetLowStockAsync(take));
    }

    // ------------------------------------------------------------ inventory

    [Authorize(Policy = Permissions.InventoryView)]
    [HttpGet("inventory")]
    public async Task<ActionResult<PagedResult<InventoryItemDto>>> Inventory([FromQuery] InventoryQuery query)
    {
        var threshold = _dashboard.LowStockThreshold;
        var q = _db.Products.AsNoTracking().AsQueryable();
        if (!query.IncludeInactive) q = q.Where(p => p.IsActive);
        if (query.LowStockOnly == true)
            q = q.Where(p => (p.StockQuantity - p.ReservedQuantity) <= (p.LowStockThreshold ?? threshold));
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim();
            q = q.Where(p => p.Name.Contains(s) || p.Sku.Contains(s));
        }

        var total = await q.CountAsync();
        var items = await q.OrderBy(p => p.StockQuantity - p.ReservedQuantity).ThenBy(p => p.Name)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .Select(p => new InventoryItemDto(
                p.Id, p.Name, p.Sku, p.StockQuantity, p.IsActive,
                p.Category.Name, p.Brand.Name,
                (p.StockQuantity - p.ReservedQuantity) <= (p.LowStockThreshold ?? threshold),
                p.ReservedQuantity,
                p.StockQuantity > p.ReservedQuantity ? p.StockQuantity - p.ReservedQuantity : 0,
                p.LowStockThreshold))
            .ToListAsync();

        return Ok(new PagedResult<InventoryItemDto>
        { Items = items, Page = query.Page, PageSize = query.PageSize, TotalCount = total });
    }

    [Authorize(Policy = Permissions.InventoryView)]
    [HttpGet("inventory/movements")]
    public async Task<ActionResult<PagedResult<InventoryMovementDto>>> Movements([FromQuery] InventoryMovementQuery query)
    {
        var q = _db.InventoryMovements.AsNoTracking().AsQueryable();
        if (query.ProductId is int pid) q = q.Where(m => m.ProductId == pid);
        if (!string.IsNullOrWhiteSpace(query.MovementType)) q = q.Where(m => m.MovementType == query.MovementType.Trim());

        var total = await q.CountAsync();
        var items = await q.OrderByDescending(m => m.CreatedAt).ThenByDescending(m => m.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .Select(m => new InventoryMovementDto(
                m.Id, m.ProductId, m.Product.Name, m.Product.Sku,
                m.ProductVariantId, m.ProductVariant != null ? m.ProductVariant.Name : null,
                m.DeltaOnHand, m.DeltaReserved, m.BalanceOnHand, m.BalanceReserved,
                m.MovementType, m.ReferenceType, m.ReferenceId, m.Reason, m.ActorUserId, m.CreatedAt))
            .ToListAsync();

        return Ok(new PagedResult<InventoryMovementDto>
        { Items = items, Page = query.Page, PageSize = query.PageSize, TotalCount = total });
    }

    [Authorize(Policy = Permissions.InventoryManage)]
    [HttpPatch("inventory/{productId:int}")]
    public async Task<IActionResult> UpdateStock(int productId, InventoryUpdateRequest req)
    {
        if ((req.StockQuantity is null) == (req.Delta is null))
            return BadRequest(ApiResponse.Fail("Send exactly one of 'stockQuantity' or 'delta'."));

        var reason = string.IsNullOrWhiteSpace(req.Reason)
            ? (req.Delta is int d ? $"Manual adjustment ({d:+#;-#;0})" : $"Manual set to {req.StockQuantity}")
            : req.Reason.Trim();

        DateTime? now = DateTime.UtcNow;

        if (req.ProductVariantId is int variantId)
        {
            var prevVariant = await _db.ProductVariants.AsNoTracking()
                .Where(v => v.Id == variantId && v.ProductId == productId)
                .Select(v => new { v.StockQuantity, v.ReservedQuantity })
                .FirstOrDefaultAsync();
            if (prevVariant is null) return NotFound(ApiResponse.Fail("Product variant not found."));

            var targetStock = req.StockQuantity ?? (prevVariant.StockQuantity + req.Delta!.Value);
            if (targetStock < prevVariant.ReservedQuantity)
                return Conflict(ApiResponse.Fail($"Stock cannot be below reserved quantity ({prevVariant.ReservedQuantity})."));

            var affected = await _db.ProductVariants
                .Where(v => v.Id == variantId && v.ProductId == productId && targetStock >= v.ReservedQuantity)
                .ExecuteUpdateAsync(s => s.SetProperty(v => v.StockQuantity, targetStock));
            if (affected == 0) return Conflict(ApiResponse.Fail("Concurrent variant stock conflict."));

            await _inventory.RecordManualAdjustmentAsync(
                productId, variantId, targetStock - prevVariant.StockQuantity,
                targetStock, prevVariant.ReservedQuantity, ActorId, reason);
        }
        else
        {
            var prev = await _db.Products.AsNoTracking()
                .Where(p => p.Id == productId)
                .Select(p => new { p.StockQuantity, p.ReservedQuantity })
                .FirstOrDefaultAsync();
            if (prev is null) return NotFound(ApiResponse.Fail("Product not found."));

            int targetStock;
            int affected;
            if (req.StockQuantity is int value)
            {
                if (value < prev.ReservedQuantity)
                    return Conflict(ApiResponse.Fail($"Stock cannot be below reserved quantity ({prev.ReservedQuantity})."));
                targetStock = value;
                affected = await _db.Products.Where(p => p.Id == productId && value >= p.ReservedQuantity)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(p => p.StockQuantity, value)
                        .SetProperty(p => p.UpdatedAt, now));
            }
            else
            {
                var delta = req.Delta!.Value;
                targetStock = prev.StockQuantity + delta;
                if (targetStock < prev.ReservedQuantity)
                    return Conflict(ApiResponse.Fail($"Stock cannot go below reserved quantity ({prev.ReservedQuantity})."));
                affected = await _db.Products.Where(p => p.Id == productId && p.StockQuantity + delta >= p.ReservedQuantity)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(p => p.StockQuantity, p => p.StockQuantity + delta)
                        .SetProperty(p => p.UpdatedAt, now));
            }

            if (affected == 0)
                return Conflict(ApiResponse.Fail("Stock update conflicted with concurrent reservations."));

            await _inventory.RecordManualAdjustmentAsync(
                productId, null, targetStock - prev.StockQuantity,
                targetStock, prev.ReservedQuantity, ActorId, reason);

            await _audit.LogAsync(
                ActorId, ActorEmail, ActorRoles,
                "InventoryAdjusted", "Product", productId.ToString(),
                new { prev.StockQuantity, prev.ReservedQuantity },
                new { StockQuantity = targetStock, prev.ReservedQuantity },
                reason,
                HttpContext.Connection.RemoteIpAddress?.ToString());
        }

        var threshold = _dashboard.LowStockThreshold;
        var dto = await _db.Products.AsNoTracking().Where(p => p.Id == productId)
            .Select(p => new InventoryItemDto(
                p.Id, p.Name, p.Sku, p.StockQuantity, p.IsActive,
                p.Category.Name, p.Brand.Name,
                (p.StockQuantity - p.ReservedQuantity) <= (p.LowStockThreshold ?? threshold),
                p.ReservedQuantity,
                p.StockQuantity > p.ReservedQuantity ? p.StockQuantity - p.ReservedQuantity : 0,
                p.LowStockThreshold))
            .FirstAsync();

        return Ok(dto);
    }

    // ------------------------------------------------------------ orders

    [Authorize(Policy = Permissions.OrdersView)]
    [HttpGet("orders")]
    public async Task<IActionResult> ListOrders([FromQuery] AdminOrderQuery query)
    {
        var result = await _orders.ListAdminAsync(query);
        return result is null ? BadRequest(ApiResponse.Fail("Unknown order status.")) : Ok(result);
    }

    [Authorize(Policy = Permissions.OrdersView)]
    [HttpGet("orders/{id:int}")]
    public async Task<IActionResult> GetOrder(int id)
    {
        var dto = await _orders.GetForAdminAsync(id);
        return dto is null ? NotFound(ApiResponse.Fail("Order not found.")) : Ok(dto);
    }

    [Authorize(Policy = Permissions.OrdersManage)]
    [HttpPatch("orders/{id:int}/status")]
    public async Task<IActionResult> ChangeStatus(int id, ChangeStatusRequest req)
    {
        var previous = await _db.Orders.AsNoTracking()
            .Where(o => o.Id == id)
            .Select(o => new { o.Status, o.PaymentStatus })
            .FirstOrDefaultAsync();

        var r = await _orders.ChangeStatusAsync(id, req.Status, ActorId, isAdmin: true, req.Note);
        if (r.Error is not null)
            return StatusCode(r.StatusCode, ApiResponse.Fail(r.Error));

        await _audit.LogAsync(
            ActorId, ActorEmail, ActorRoles,
            "OrderStatusChanged", "Order", id.ToString(),
            previous,
            new { r.Order!.Status, r.Order.PaymentStatus },
            req.Note,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return Ok(r.Order);
    }

    [Authorize(Policy = Permissions.OrdersAssign)]
    [HttpPatch("orders/{id:int}/assign")]
    public async Task<IActionResult> AssignOrder(int id, AssignOrderRequest req)
    {
        var order = await _db.Orders.FirstOrDefaultAsync(o => o.Id == id);
        if (order is null) return NotFound(ApiResponse.Fail("Order not found."));

        if (!string.IsNullOrWhiteSpace(req.StaffUserId))
        {
            var staffExists = await _db.Users.AnyAsync(u => u.Id == req.StaffUserId && u.IsActive);
            if (!staffExists) return BadRequest(ApiResponse.Fail("Assigned staff user not found or inactive."));
        }

        var prev = order.AssignedStaffUserId;
        order.AssignedStaffUserId = string.IsNullOrWhiteSpace(req.StaffUserId) ? null : req.StaffUserId.Trim();
        if (req.InternalNotes is not null)
            order.InternalNotes = string.IsNullOrWhiteSpace(req.InternalNotes) ? null : req.InternalNotes.Trim();
        order.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await _audit.LogAsync(ActorId, ActorEmail, ActorRoles, "OrderAssigned", "Order", id.ToString(),
            new { AssignedStaffUserId = prev }, new { order.AssignedStaffUserId }, null,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return Ok(await _orders.GetForAdminAsync(id));
    }

    [Authorize(Policy = Permissions.OrdersManage)]
    [HttpPatch("orders/{id:int}/notes")]
    public async Task<IActionResult> UpdateOrderNotes(int id, UpdateOrderNotesRequest req)
    {
        var order = await _db.Orders.FirstOrDefaultAsync(o => o.Id == id);
        if (order is null) return NotFound(ApiResponse.Fail("Order not found."));

        order.InternalNotes = string.IsNullOrWhiteSpace(req.InternalNotes) ? null : req.InternalNotes.Trim();
        order.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await _audit.LogAsync(ActorId, ActorEmail, ActorRoles, "OrderInternalNotesUpdated", "Order", id.ToString(),
            null, new { order.InternalNotes }, null, HttpContext.Connection.RemoteIpAddress?.ToString());

        return Ok(await _orders.GetForAdminAsync(id));
    }
}
