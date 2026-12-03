using backend.Data;
using backend.Helpers;
using backend.Models;
using Microsoft.EntityFrameworkCore;
using Stripe;
using Stripe.Checkout;

namespace backend.Services;

public record RefundResult(Models.Refund? Refund, int StatusCode, string? Error)
{
    public static RefundResult Ok(Models.Refund r) => new(r, StatusCodes.Status200OK, null);
    public static RefundResult Fail(int status, string err) => new(null, status, err);
}

public class RefundService
{
    private readonly TechXpressDbContext _db;
    private readonly IConfiguration _config;
    private readonly NotificationService _notifications;
    private readonly ILogger<RefundService> _logger;

    public RefundService(
        TechXpressDbContext db,
        IConfiguration config,
        NotificationService notifications,
        ILogger<RefundService> logger)
    {
        _db = db;
        _config = config;
        _notifications = notifications;
        _logger = logger;
    }

    public async Task<RefundResult> IssueRefundAsync(
        int orderId,
        decimal amount,
        string reason,
        string actorUserId,
        string? actorName = null,
        string? actorRole = null,
        int? returnRequestId = null)
    {
        if (amount <= 0)
            return RefundResult.Fail(StatusCodes.Status400BadRequest, "Refund amount must be greater than zero.");
        if (string.IsNullOrWhiteSpace(reason))
            return RefundResult.Fail(StatusCodes.Status400BadRequest, "Refund reason is required.");

        var order = await _db.Orders
            .Include(o => o.Payments)
            .Include(o => o.Refunds)
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order is null)
            return RefundResult.Fail(StatusCodes.Status404NotFound, "Order not found.");

        if (order.PaymentStatus != PaymentStatuses.Paid && order.PaymentStatus != PaymentStatuses.PartiallyRefunded)
            return RefundResult.Fail(StatusCodes.Status409Conflict, $"Order cannot be refunded while PaymentStatus is '{order.PaymentStatus}'.");

        var alreadyRefunded = order.Refunds.Where(r => r.Status == "Succeeded").Sum(r => r.Amount);
        var remaining = order.TotalAmount - alreadyRefunded;
        if (amount > remaining)
            return RefundResult.Fail(StatusCodes.Status409Conflict, $"Maximum refundable amount is {remaining:F2} EGP.");

        var paidPayment = order.Payments
            .Where(p => p.Status == PaymentStatuses.Paid || p.Status == PaymentStatuses.PartiallyRefunded || p.Status == PaymentStatuses.Refunded)
            .OrderByDescending(p => p.PaidAt ?? p.CreatedAt)
            .FirstOrDefault();

        var provider = paidPayment?.Provider ?? PaymentProviders.CashOnDelivery;
        string? providerRefundId = null;

        if (provider == PaymentProviders.Stripe && !string.IsNullOrWhiteSpace(paidPayment?.ProviderPaymentId))
        {
            var stripeKey = _config["Stripe:SecretKey"]?.Trim();
            if (string.IsNullOrWhiteSpace(stripeKey))
                return RefundResult.Fail(StatusCodes.Status503ServiceUnavailable, "Stripe is not configured to execute refunds.");

            try
            {
                var client = new StripeClient(stripeKey);
                var piId = paidPayment.ProviderPaymentId!;
                if (piId.StartsWith("cs_", StringComparison.OrdinalIgnoreCase))
                {
                    var session = await new SessionService(client).GetAsync(piId);
                    piId = session.PaymentIntentId ?? piId;
                }

                var stripeRefund = await new Stripe.RefundService(client).CreateAsync(new RefundCreateOptions
                {
                    PaymentIntent = piId,
                    Amount = (long)Math.Round(amount * 100m, MidpointRounding.AwayFromZero),
                    Reason = "requested_by_customer",
                    Metadata = new Dictionary<string, string>
                    {
                        ["orderId"] = order.Id.ToString(),
                        ["orderNumber"] = order.OrderNumber
                    }
                });
                providerRefundId = stripeRefund.Id;
            }
            catch (StripeException ex)
            {
                _logger.LogError(ex, "Stripe refund failed for order {OrderId}", orderId);
                return RefundResult.Fail(StatusCodes.Status400BadRequest, $"Stripe refund error: {ex.Message}");
            }
        }

        var now = DateTime.UtcNow;
        var refund = new Models.Refund
        {
            OrderId = order.Id,
            PaymentId = paidPayment?.Id,
            ReturnRequestId = returnRequestId,
            Amount = amount,
            Currency = "EGP",
            Provider = provider,
            ProviderRefundId = providerRefundId,
            Status = "Succeeded",
            Reason = reason.Trim(),
            ProcessedByUserId = actorUserId,
            CreatedAt = now,
            CompletedAt = now
        };
        _db.Refunds.Add(refund);

        var totalRefundedAfter = alreadyRefunded + amount;
        var isFullRefund = totalRefundedAfter >= order.TotalAmount;
        var oldOrderStatus = order.Status;

        order.PaymentStatus = isFullRefund ? PaymentStatuses.Refunded : PaymentStatuses.PartiallyRefunded;
        order.UpdatedAt = now;

        if (paidPayment is not null)
            paidPayment.Status = order.PaymentStatus;

        if (isFullRefund && OrderStatuses.CanTransition(order.Status, OrderStatuses.Refunded))
        {
            order.Status = OrderStatuses.Refunded;
            _db.OrderStatusHistories.Add(new OrderStatusHistory
            {
                OrderId = order.Id,
                OldStatus = oldOrderStatus,
                NewStatus = OrderStatuses.Refunded,
                ChangedAt = now,
                ChangedByUserId = actorUserId,
                ActorNameSnapshot = actorName,
                ActorRole = actorRole,
                Note = $"Full refund issued ({amount:F2} EGP): {reason.Trim()}"
            });
        }
        else
        {
            _db.OrderStatusHistories.Add(new OrderStatusHistory
            {
                OrderId = order.Id,
                OldStatus = oldOrderStatus,
                NewStatus = oldOrderStatus,
                ChangedAt = now,
                ChangedByUserId = actorUserId,
                ActorNameSnapshot = actorName,
                ActorRole = actorRole,
                Note = $"Partial refund issued ({amount:F2} EGP): {reason.Trim()}"
            });
        }

        await _db.SaveChangesAsync();

        await _notifications.NotifyUserAsync(
            order.UserId,
            "Payment",
            $"Refund Processed (#{order.OrderNumber})",
            $"A refund of {amount:F2} EGP has been issued. Reason: {reason.Trim()}",
            $"/orders/{order.Id}");

        return RefundResult.Ok(refund);
    }
}
