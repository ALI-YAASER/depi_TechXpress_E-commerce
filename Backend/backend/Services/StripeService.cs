using backend.Data;
using backend.DTOs.Payments;
using backend.Helpers;
using backend.Models;
using Microsoft.EntityFrameworkCore;
using Stripe;
using Stripe.Checkout;

namespace backend.Services;

public record StripeActionResult<T>(T? Data, int StatusCode, string? Error)
{
    public static StripeActionResult<T> Ok(T data, int status = StatusCodes.Status200OK) => new(data, status, null);
    public static StripeActionResult<T> Fail(int status, string error) => new(default, status, error);
}

public class StripeService
{
    private readonly TechXpressDbContext _db;
    private readonly IConfiguration _config;
    private readonly ILogger<StripeService> _logger;

    public StripeService(TechXpressDbContext db, IConfiguration config, ILogger<StripeService> logger)
    {
        _db = db;
        _config = config;
        _logger = logger;
    }

    private string? GetSecretKey() => _config["Stripe:SecretKey"]?.Trim();
    private string? GetPublishableKey() => _config["Stripe:PublishableKey"]?.Trim();

    public StripeConfigResponse GetConfig()
    {
        var pk = GetPublishableKey() ?? "";
        var sk = GetSecretKey() ?? "";
        return new StripeConfigResponse(pk, !string.IsNullOrWhiteSpace(pk) && !string.IsNullOrWhiteSpace(sk));
    }

    private StripeClient? CreateClient()
    {
        var key = GetSecretKey();
        return string.IsNullOrWhiteSpace(key) ? null : new StripeClient(key);
    }

    public async Task<StripeActionResult<CreateStripeSessionResponse>> CreateCheckoutSessionAsync(
        string userId, CreateStripeSessionRequest req)
    {
        var client = CreateClient();
        if (client is null)
        {
            return StripeActionResult<CreateStripeSessionResponse>.Fail(
                StatusCodes.Status503ServiceUnavailable,
                "Stripe is not configured. Set Stripe:SecretKey (sk_test_...) in user-secrets or appsettings.Development.json.");
        }

        var order = await _db.Orders
            .Include(o => o.OrderItems)
            .Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == req.OrderId && o.UserId == userId);

        if (order is null)
            return StripeActionResult<CreateStripeSessionResponse>.Fail(StatusCodes.Status404NotFound, "Order not found.");

        if (order.Status == OrderStatuses.Cancelled)
            return StripeActionResult<CreateStripeSessionResponse>.Fail(StatusCodes.Status409Conflict, "Cannot pay for a cancelled order.");

        if (order.PaymentStatus == PaymentStatuses.Paid)
            return StripeActionResult<CreateStripeSessionResponse>.Fail(StatusCodes.Status409Conflict, "Order is already paid.");

        var payment = order.Payments.FirstOrDefault(p => p.Provider == PaymentProviders.Stripe);
        if (payment is null)
            return StripeActionResult<CreateStripeSessionResponse>.Fail(StatusCodes.Status400BadRequest, "This order is not configured for Stripe payment.");

        var currency = (_config["Stripe:Currency"] ?? "egp").Trim().ToLowerInvariant();
        var defaultSuccess = _config["Stripe:SuccessUrl"]
            ?? "http://localhost:5173/order-confirmation/{ORDER_NUMBER}?session_id={CHECKOUT_SESSION_ID}";
        var defaultCancel = _config["Stripe:CancelUrl"]
            ?? "http://localhost:5173/checkout?payment=cancelled&order={ORDER_NUMBER}";

        var successUrl = (string.IsNullOrWhiteSpace(req.SuccessUrl) ? defaultSuccess : req.SuccessUrl.Trim())
            .Replace("{ORDER_NUMBER}", order.OrderNumber);
        var cancelUrl = (string.IsNullOrWhiteSpace(req.CancelUrl) ? defaultCancel : req.CancelUrl.Trim())
            .Replace("{ORDER_NUMBER}", order.OrderNumber);

        var lineItems = order.OrderItems.Select(item => new SessionLineItemOptions
        {
            Quantity = item.Quantity,
            PriceData = new SessionLineItemPriceDataOptions
            {
                Currency = currency,
                UnitAmount = (long)Math.Round(item.UnitPrice * 100m, MidpointRounding.AwayFromZero),
                ProductData = new SessionLineItemPriceDataProductDataOptions
                {
                    Name = item.ProductNameSnapshot
                }
            }
        }).ToList();

        if (order.ShippingCost > 0)
        {
            lineItems.Add(new SessionLineItemOptions
            {
                Quantity = 1,
                PriceData = new SessionLineItemPriceDataOptions
                {
                    Currency = currency,
                    UnitAmount = (long)Math.Round(order.ShippingCost * 100m, MidpointRounding.AwayFromZero),
                    ProductData = new SessionLineItemPriceDataProductDataOptions
                    {
                        Name = "Shipping Fee"
                    }
                }
            });
        }

        var options = new SessionCreateOptions
        {
            Mode = "payment",
            SuccessUrl = successUrl,
            CancelUrl = cancelUrl,
            ClientReferenceId = order.Id.ToString(),
            LineItems = lineItems,
            Metadata = new Dictionary<string, string>
            {
                ["orderId"] = order.Id.ToString(),
                ["orderNumber"] = order.OrderNumber,
                ["userId"] = userId
            }
        };

        var sessionService = new SessionService(client);
        var session = await sessionService.CreateAsync(options);

        payment.ProviderPaymentId = session.Id;
        await _db.SaveChangesAsync();

        return StripeActionResult<CreateStripeSessionResponse>.Ok(
            new CreateStripeSessionResponse(session.Id, session.Url));
    }

    public async Task<StripeActionResult<VerifyStripeSessionResponse>> VerifySessionAsync(
        string userId, string sessionId)
    {
        var client = CreateClient();
        if (client is null)
        {
            return StripeActionResult<VerifyStripeSessionResponse>.Fail(
                StatusCodes.Status503ServiceUnavailable,
                "Stripe is not configured.");
        }

        var sessionService = new SessionService(client);
        Session session;
        try
        {
            session = await sessionService.GetAsync(sessionId.Trim());
        }
        catch (StripeException ex)
        {
            return StripeActionResult<VerifyStripeSessionResponse>.Fail(StatusCodes.Status400BadRequest, ex.Message);
        }

        if (!int.TryParse(session.ClientReferenceId, out var orderId))
        {
            if (!(session.Metadata?.TryGetValue("orderId", out var metaId) == true && int.TryParse(metaId, out orderId)))
                return StripeActionResult<VerifyStripeSessionResponse>.Fail(StatusCodes.Status400BadRequest, "Order reference missing from Stripe session.");
        }

        var order = await _db.Orders.AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == orderId && o.UserId == userId);
        if (order is null)
            return StripeActionResult<VerifyStripeSessionResponse>.Fail(StatusCodes.Status404NotFound, "Order not found.");

        if (string.Equals(session.PaymentStatus, "paid", StringComparison.OrdinalIgnoreCase))
        {
            await MarkOrderPaidAsync(orderId, session.Id);
        }

        var updated = await _db.Orders.AsNoTracking().FirstAsync(o => o.Id == orderId);
        return StripeActionResult<VerifyStripeSessionResponse>.Ok(
            new VerifyStripeSessionResponse(updated.Id, updated.OrderNumber, updated.PaymentStatus, updated.Status));
    }

    public async Task<StripeActionResult<CreatePaymentIntentResponse>> CreatePaymentIntentAsync(
        string userId, int orderId)
    {
        var client = CreateClient();
        if (client is null)
        {
            return StripeActionResult<CreatePaymentIntentResponse>.Fail(
                StatusCodes.Status503ServiceUnavailable,
                "Stripe is not configured. Set Stripe:SecretKey (sk_test_...) and Stripe:PublishableKey (pk_test_...) in user-secrets.");
        }

        var order = await _db.Orders
            .Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == orderId && o.UserId == userId);

        if (order is null)
            return StripeActionResult<CreatePaymentIntentResponse>.Fail(StatusCodes.Status404NotFound, "Order not found.");

        if (order.Status == OrderStatuses.Cancelled)
            return StripeActionResult<CreatePaymentIntentResponse>.Fail(StatusCodes.Status409Conflict, "Cannot pay for a cancelled order.");

        if (order.PaymentStatus == PaymentStatuses.Paid)
            return StripeActionResult<CreatePaymentIntentResponse>.Fail(StatusCodes.Status409Conflict, "Order is already paid.");

        var payment = order.Payments.FirstOrDefault(p => p.Provider == PaymentProviders.Stripe);
        if (payment is null)
            return StripeActionResult<CreatePaymentIntentResponse>.Fail(StatusCodes.Status400BadRequest, "This order is not configured for Stripe payment.");

        var currency = (_config["Stripe:Currency"] ?? "egp").Trim().ToLowerInvariant();
        var options = new PaymentIntentCreateOptions
        {
            Amount = (long)Math.Round(order.TotalAmount * 100m, MidpointRounding.AwayFromZero),
            Currency = currency,
            AutomaticPaymentMethods = new PaymentIntentAutomaticPaymentMethodsOptions { Enabled = true },
            Description = $"TechXpress Order #{order.OrderNumber}",
            Metadata = new Dictionary<string, string>
            {
                ["orderId"] = order.Id.ToString(),
                ["orderNumber"] = order.OrderNumber,
                ["userId"] = userId
            }
        };

        var intentService = new PaymentIntentService(client);
        var intent = await intentService.CreateAsync(options);

        payment.ProviderPaymentId = intent.Id;
        await _db.SaveChangesAsync();

        return StripeActionResult<CreatePaymentIntentResponse>.Ok(
            new CreatePaymentIntentResponse(intent.ClientSecret, intent.Id, GetPublishableKey() ?? ""));
    }

    public async Task<StripeActionResult<VerifyStripeSessionResponse>> VerifyPaymentIntentAsync(
        string userId, string paymentIntentId)
    {
        var client = CreateClient();
        if (client is null)
        {
            return StripeActionResult<VerifyStripeSessionResponse>.Fail(
                StatusCodes.Status503ServiceUnavailable,
                "Stripe is not configured.");
        }

        var intentService = new PaymentIntentService(client);
        PaymentIntent intent;
        try
        {
            intent = await intentService.GetAsync(paymentIntentId.Trim());
        }
        catch (StripeException ex)
        {
            return StripeActionResult<VerifyStripeSessionResponse>.Fail(StatusCodes.Status400BadRequest, ex.Message);
        }

        if (!(intent.Metadata?.TryGetValue("orderId", out var metaId) == true && int.TryParse(metaId, out var orderId)))
            return StripeActionResult<VerifyStripeSessionResponse>.Fail(StatusCodes.Status400BadRequest, "Order reference missing from PaymentIntent.");

        var order = await _db.Orders.AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == orderId && o.UserId == userId);
        if (order is null)
            return StripeActionResult<VerifyStripeSessionResponse>.Fail(StatusCodes.Status404NotFound, "Order not found.");

        if (string.Equals(intent.Status, "succeeded", StringComparison.OrdinalIgnoreCase))
        {
            await MarkOrderPaidAsync(orderId, intent.Id);
        }

        var updated = await _db.Orders.AsNoTracking().FirstAsync(o => o.Id == orderId);
        return StripeActionResult<VerifyStripeSessionResponse>.Ok(
            new VerifyStripeSessionResponse(updated.Id, updated.OrderNumber, updated.PaymentStatus, updated.Status));
    }

    public async Task<StripeActionResult<string>> HandleWebhookAsync(string payload, string? signatureHeader)
    {
        var webhookSecret = _config["Stripe:WebhookSecret"]?.Trim();
        Event stripeEvent;

        try
        {
            if (!string.IsNullOrWhiteSpace(webhookSecret))
            {
                stripeEvent = EventUtility.ConstructEvent(payload, signatureHeader, webhookSecret);
            }
            else
            {
                // Local dev fallback when WebhookSecret is not configured
                stripeEvent = EventUtility.ParseEvent(payload);
            }
        }
        catch (StripeException ex)
        {
            _logger.LogWarning(ex, "Invalid Stripe webhook signature/payload.");
            return StripeActionResult<string>.Fail(StatusCodes.Status400BadRequest, "Invalid Stripe webhook.");
        }

        if (stripeEvent.Data.Object is PaymentIntent intent &&
            stripeEvent.Type == EventTypes.PaymentIntentSucceeded)
        {
            if (intent.Metadata?.TryGetValue("orderId", out var metaId) == true && int.TryParse(metaId, out var intentOrderId))
                await MarkOrderPaidAsync(intentOrderId, intent.Id);
        }
        else if (stripeEvent.Data.Object is Session session)
        {
            var orderId = ExtractOrderId(session);
            if (orderId.HasValue)
            {
                if (stripeEvent.Type == EventTypes.CheckoutSessionCompleted ||
                    stripeEvent.Type == EventTypes.CheckoutSessionAsyncPaymentSucceeded)
                {
                    if (string.Equals(session.PaymentStatus, "paid", StringComparison.OrdinalIgnoreCase))
                        await MarkOrderPaidAsync(orderId.Value, session.Id);
                }
                else if (stripeEvent.Type == EventTypes.CheckoutSessionExpired)
                {
                    await CancelExpiredOrderAsync(orderId.Value, session.Id);
                }
            }
        }

        return StripeActionResult<string>.Ok("received");
    }

    private static int? ExtractOrderId(Session session)
    {
        if (int.TryParse(session.ClientReferenceId, out var id)) return id;
        if (session.Metadata?.TryGetValue("orderId", out var metaId) == true && int.TryParse(metaId, out id)) return id;
        return null;
    }

    private async Task MarkOrderPaidAsync(int orderId, string sessionId)
    {
        await using var tx = await _db.Database.BeginTransactionAsync();

        var order = await _db.Orders
            .Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order is null || order.PaymentStatus == PaymentStatuses.Paid)
        {
            await tx.CommitAsync();
            return;
        }

        var now = DateTime.UtcNow;
        var payment = order.Payments.FirstOrDefault(p => p.Provider == PaymentProviders.Stripe);
        if (payment is not null)
        {
            payment.ProviderPaymentId ??= sessionId;
            payment.Status = PaymentStatuses.Paid;
            payment.PaidAt = now;
        }

        order.PaymentStatus = PaymentStatuses.Paid;
        order.UpdatedAt = now;

        if (order.Status == OrderStatuses.Pending)
        {
            var oldStatus = order.Status;
            order.Status = OrderStatuses.Processing;
            _db.OrderStatusHistories.Add(new OrderStatusHistory
            {
                OrderId = order.Id,
                OldStatus = oldStatus,
                NewStatus = OrderStatuses.Processing,
                ChangedAt = now,
                ChangedByUserId = order.UserId,
                Note = $"Stripe payment confirmed ({sessionId})"
            });
        }

        await _db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    private async Task CancelExpiredOrderAsync(int orderId, string sessionId)
    {
        await using var tx = await _db.Database.BeginTransactionAsync();

        var order = await _db.Orders
            .Include(o => o.OrderItems)
            .Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order is null || order.Status != OrderStatuses.Pending || order.PaymentStatus != PaymentStatuses.Pending)
        {
            await tx.CommitAsync();
            return;
        }

        var now = DateTime.UtcNow;
        foreach (var item in order.OrderItems.Where(i => i.ProductId != null))
        {
            var pid = item.ProductId!.Value;
            var qty = item.Quantity;
            await _db.Products.Where(p => p.Id == pid)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.StockQuantity, p => p.StockQuantity + qty));
        }

        foreach (var p in order.Payments.Where(p => p.Status == PaymentStatuses.Pending))
        {
            p.Status = PaymentStatuses.Cancelled;
        }

        order.Status = OrderStatuses.Cancelled;
        order.PaymentStatus = PaymentStatuses.Cancelled;
        order.UpdatedAt = now;

        _db.OrderStatusHistories.Add(new OrderStatusHistory
        {
            OrderId = order.Id,
            OldStatus = OrderStatuses.Pending,
            NewStatus = OrderStatuses.Cancelled,
            ChangedAt = now,
            ChangedByUserId = order.UserId,
            Note = $"Stripe checkout session expired ({sessionId})"
        });

        await _db.SaveChangesAsync();
        await tx.CommitAsync();
    }
}
