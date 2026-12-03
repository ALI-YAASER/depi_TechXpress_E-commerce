using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using backend.Data;
using backend.Helpers;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

public class FinancePaymentQuery : PaginationParams
{
    public string? Provider { get; set; }
    public string? Status { get; set; }
    public string? Search { get; set; }
}

public record FinancePaymentDto(
    int Id,
    int OrderId,
    string OrderNumber,
    string? CustomerName,
    string? CustomerEmail,
    string Provider,
    string? ProviderPaymentId,
    decimal Amount,
    string Currency,
    string Status,
    string? ExternalReference,
    string? ProofNote,
    string? FailureReason,
    DateTime CreatedAt,
    DateTime? PaidAt,
    DateTime? VerifiedAt);

public class VerifyManualPaymentRequest
{
    public bool Approve { get; set; }
    [MaxLength(500)] public string? Note { get; set; }
}

public class IssueRefundRequest
{
    [Range(0.01, 10_000_000)] public decimal Amount { get; set; }
    [Required, MaxLength(500)] public string Reason { get; set; } = string.Empty;
    public int? ReturnRequestId { get; set; }
}

public record FinanceRefundDto(
    int Id,
    int OrderId,
    string OrderNumber,
    decimal Amount,
    string Currency,
    string Provider,
    string? ProviderRefundId,
    string Status,
    string Reason,
    string? ProcessedByUserId,
    DateTime CreatedAt,
    DateTime? CompletedAt);

[ApiController]
[Authorize]
[Route("api/admin/finance")]
public class AdminFinanceController : ControllerBase
{
    private readonly TechXpressDbContext _db;
    private readonly RefundService _refunds;
    private readonly NotificationService _notifications;
    private readonly AuditLogService _audit;

    public AdminFinanceController(
        TechXpressDbContext db,
        RefundService refunds,
        NotificationService notifications,
        AuditLogService audit)
    {
        _db = db;
        _refunds = refunds;
        _notifications = notifications;
        _audit = audit;
    }

    private string ActorId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;
    private string? ActorEmail => User.FindFirstValue(ClaimTypes.Email);
    private string ActorRoles => string.Join(",", User.FindAll(ClaimTypes.Role).Select(c => c.Value));

    [Authorize(Policy = Permissions.FinanceView)]
    [HttpGet("payments")]
    public async Task<ActionResult<PagedResult<FinancePaymentDto>>> ListPayments([FromQuery] FinancePaymentQuery query)
    {
        var q = _db.Payments.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Provider))
            q = q.Where(p => p.Provider == query.Provider.Trim());
        if (!string.IsNullOrWhiteSpace(query.Status))
            q = q.Where(p => p.Status == query.Status.Trim());
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim();
            q = q.Where(p => p.Order.OrderNumber.Contains(s) ||
                             (p.ExternalReference != null && p.ExternalReference.Contains(s)) ||
                             (p.ProviderPaymentId != null && p.ProviderPaymentId.Contains(s)));
        }

        var total = await q.CountAsync();
        var items = await q.OrderByDescending(p => p.CreatedAt).ThenByDescending(p => p.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .Select(p => new FinancePaymentDto(
                p.Id,
                p.OrderId,
                p.Order.OrderNumber,
                p.Order.User != null ? p.Order.User.FullName : p.Order.ShippingRecipientName,
                p.Order.User != null ? p.Order.User.Email : p.Order.GuestEmail,
                p.Provider,
                p.ProviderPaymentId,
                p.Amount,
                p.Currency,
                p.Status,
                p.ExternalReference,
                p.ProofNote,
                p.FailureReason,
                p.CreatedAt,
                p.PaidAt,
                p.VerifiedAt))
            .ToListAsync();

        return Ok(new PagedResult<FinancePaymentDto>
        { Items = items, Page = query.Page, PageSize = query.PageSize, TotalCount = total });
    }

    [Authorize(Policy = Permissions.FinanceRefund)]
    [HttpPost("payments/{paymentId:int}/verify")]
    public async Task<IActionResult> VerifyManualPayment(int paymentId, VerifyManualPaymentRequest req)
    {
        var payment = await _db.Payments.Include(p => p.Order)
            .FirstOrDefaultAsync(p => p.Id == paymentId);
        if (payment is null) return NotFound(ApiResponse.Fail("Payment not found."));

        if (payment.Status == PaymentStatuses.Paid)
            return Conflict(ApiResponse.Fail("Payment is already verified as Paid."));

        var now = DateTime.UtcNow;
        var prevStatus = payment.Status;

        if (req.Approve)
        {
            payment.Status = PaymentStatuses.Paid;
            payment.PaidAt = now;
            payment.VerifiedByUserId = ActorId;
            payment.VerifiedAt = now;
            payment.Order.PaymentStatus = PaymentStatuses.Paid;
            payment.Order.UpdatedAt = now;

            if (payment.Order.Status == OrderStatuses.Pending || payment.Order.Status == OrderStatuses.AwaitingPayment)
            {
                var oldOrderStatus = payment.Order.Status;
                payment.Order.Status = OrderStatuses.Confirmed;
                _db.OrderStatusHistories.Add(new OrderStatusHistory
                {
                    OrderId = payment.OrderId,
                    OldStatus = oldOrderStatus,
                    NewStatus = OrderStatuses.Confirmed,
                    ChangedAt = now,
                    ChangedByUserId = ActorId,
                    ActorRole = ActorRoles,
                    Note = string.IsNullOrWhiteSpace(req.Note) ? $"{payment.Provider} payment verified by finance" : req.Note.Trim()
                });
            }
        }
        else
        {
            payment.Status = PaymentStatuses.Failed;
            payment.FailureReason = string.IsNullOrWhiteSpace(req.Note) ? "Payment verification rejected" : req.Note.Trim();
            payment.VerifiedByUserId = ActorId;
            payment.VerifiedAt = now;
            payment.Order.PaymentStatus = PaymentStatuses.Failed;
            payment.Order.UpdatedAt = now;

            _db.OrderStatusHistories.Add(new OrderStatusHistory
            {
                OrderId = payment.OrderId,
                OldStatus = payment.Order.Status,
                NewStatus = payment.Order.Status,
                ChangedAt = now,
                ChangedByUserId = ActorId,
                ActorRole = ActorRoles,
                Note = $"Payment proof rejected: {payment.FailureReason}"
            });
        }

        await _db.SaveChangesAsync();

        await _audit.LogAsync(ActorId, ActorEmail, ActorRoles,
            req.Approve ? "PaymentVerified" : "PaymentRejected", "Payment", paymentId.ToString(),
            new { Status = prevStatus }, new { payment.Status, payment.Order.OrderNumber }, req.Note,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        await _notifications.NotifyUserAsync(
            payment.Order.UserId, "Payment",
            req.Approve ? $"Payment Verified (#{payment.Order.OrderNumber})" : $"Payment Verification Issue (#{payment.Order.OrderNumber})",
            req.Approve ? "Your transfer has been confirmed and your order is now confirmed." : $"Your transfer verification failed: {payment.FailureReason}",
            $"/orders/{payment.OrderId}");

        return Ok(new { payment.Id, payment.Status, orderPaymentStatus = payment.Order.PaymentStatus, orderStatus = payment.Order.Status });
    }

    [Authorize(Policy = Permissions.FinanceView)]
    [HttpGet("refunds")]
    public async Task<ActionResult<PagedResult<FinanceRefundDto>>> ListRefunds([FromQuery] PaginationParams page)
    {
        var q = _db.Refunds.AsNoTracking();
        var total = await q.CountAsync();
        var items = await q.OrderByDescending(r => r.CreatedAt)
            .Skip((page.Page - 1) * page.PageSize).Take(page.PageSize)
            .Select(r => new FinanceRefundDto(
                r.Id, r.OrderId, r.Order.OrderNumber, r.Amount, r.Currency,
                r.Provider, r.ProviderRefundId, r.Status, r.Reason,
                r.ProcessedByUserId, r.CreatedAt, r.CompletedAt))
            .ToListAsync();

        return Ok(new PagedResult<FinanceRefundDto>
        { Items = items, Page = page.Page, PageSize = page.PageSize, TotalCount = total });
    }

    [Authorize(Policy = Permissions.FinanceRefund)]
    [HttpPost("orders/{orderId:int}/refund")]
    public async Task<IActionResult> IssueRefund(int orderId, IssueRefundRequest req)
    {
        var result = await _refunds.IssueRefundAsync(
            orderId, req.Amount, req.Reason, ActorId, ActorEmail, ActorRoles, req.ReturnRequestId);
        if (result.Error is not null)
            return StatusCode(result.StatusCode, ApiResponse.Fail(result.Error));

        var r = result.Refund!;
        await _audit.LogAsync(ActorId, ActorEmail, ActorRoles,
            "RefundIssued", "Order", orderId.ToString(),
            null, new { RefundId = r.Id, r.Amount, r.Provider, r.ProviderRefundId }, req.Reason,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return Ok(new { r.Id, r.OrderId, r.Amount, r.Currency, r.Provider, r.ProviderRefundId, r.Status, r.Reason, r.CreatedAt });
    }
}
