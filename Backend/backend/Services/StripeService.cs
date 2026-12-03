using System.Data;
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
    private readonly IHostEnvironment _env;
    private readonly ILogger<StripeService> _logger;
    private readonly InventoryService _inventory;
    private readonly NotificationService _notifications;

    public StripeService(
        TechXpressDbContext db,
        IConfiguration config,
        IHostEnvironment env,
        ILogger<StripeService> logger,
        InventoryService inventory,
        NotificationService notifications)
    {
        _db = db;
        _config = config;
        _env = env;
        _logger = logger;
        _inventory = inventory;
        _notifications = notifications;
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

    private bool IsAllowedRedirectUrl(string candidateUrl)
    {
        if (!Uri.TryCreate(candidateUrl, UriKind.Absolute, out var uri))
            return false;
        if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
            return false;

        var allowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var corsOrigins = _config.GetSection("Cors:AllowedOrigins").Get<string[]>();
        if (corsOrigins is not null)
        {
            foreach (var o in corsOrigins)
            {
                if (Uri.TryCreate(o, UriKind.Absolute, out var parsed))
                    allowed.Add(parsed.GetLeftPart(UriPartial.Authority));
            }
        }

        foreach (var cfgKey in new[] { "Stripe:SuccessUrl", "Stripe:CancelUrl" })
        {
            var raw = _config[cfgKey];
            if (!string.IsNullOrWhiteSpace(raw) && Uri.TryCreate(raw.Replace("{ORDER_NUMBER}", "X"), UriKind.Absolute, out var parsed))
                allowed.Add(parsed.GetLeftPart(UriPartial.Authority));
        }

        if (allowed.Count == 0)
            allowed.Add("http://localhost:5173");

        return allowed.Contains(uri.GetLeftPart(UriPartial.Authority));
    }

    public async Task<StripeActionResult<CreateStripeSessionResponse>> CreateCheckoutSessionAsync(
        string userId, CreateStripeSessionRequest req)
    {
        var client = CreateClient();
        if (client is null)
        {
            return StripeActionResult<CreateStripeSessionResponse>.Fail(
                StatusCodes.Status503ServiceUnavailable,
                "Stripe is not configured. Set Stripe:SecretKey (sk_test_...) in user-secrets or environment variables.");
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

        var stripePayment = order.Payments.FirstOrDefault(p => p.Provider == PaymentProviders.Stripe);
        if (stripePayment is null)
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

        if (!IsAllowedRedirectUrl(successUrl) || !IsAllowedRedirectUrl(cancelUrl))
        {
            return StripeActionResult<CreateStripeSessionResponse>.Fail(
                StatusCodes.Status400BadRequest,
                "Invalid redirect URL origin.");
        }

        // Charge exact authoritative Order.TotalAmount as a balanced line item breakdown or single total
        // when discounts/taxes apply, ensuring Stripe total always equals order.TotalAmount.
        List<SessionLineItemOptions> lineItems;
        if (order.DiscountAmount > 0)
        {
            lineItems = new List<SessionLineItemOptions>
            {
                new()
                {
                    Quantity = 1,
                    PriceData = new SessionLineItemPriceDataOptions
                    {
                        Currency = currency,
                        UnitAmount = (long)Math.Round(order.TotalAmount * 100m, MidpointRounding.AwayFromZero),
                        ProductData = new SessionLineItemPriceDataProductDataOptions
                        {
                            Name = $"TechXpress Order #{order.OrderNumber}"
                        }
                    }
                }
            };
        }
        else
        {
            lineItems = order.OrderItems.Select(item => new SessionLineItemOptions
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

        RecordPaymentAttempt(order, stripePayment, session.Id, currency);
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

        var orderId = ExtractOrderId(session);
        if (!orderId.HasValue)
            return StripeActionResult<VerifyStripeSessionResponse>.Fail(StatusCodes.Status400BadRequest, "Order reference missing from Stripe session.");

        var order = await _db.Orders.AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == orderId.Value && o.UserId == userId);
        if (order is null)
            return StripeActionResult<VerifyStripeSessionResponse>.Fail(StatusCodes.Status404NotFound, "Order not found.");

        if (string.Equals(session.PaymentStatus, "paid", StringComparison.OrdinalIgnoreCase))
        {
            await MarkOrderPaidAsync(orderId.Value, session.Id, session.AmountTotal, session.Currency);
        }

        var updated = await _db.Orders.AsNoTracking().FirstAsync(o => o.Id == orderId.Value);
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

        var stripePayment = order.Payments.FirstOrDefault(p => p.Provider == PaymentProviders.Stripe);
        if (stripePayment is null)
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

        RecordPaymentAttempt(order, stripePayment, intent.Id, currency);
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
            await MarkOrderPaidAsync(orderId, intent.Id, intent.AmountReceived, intent.Currency);
        }

        var updated = await _db.Orders.AsNoTracking().FirstAsync(o => o.Id == orderId);
        return StripeActionResult<VerifyStripeSessionResponse>.Ok(
            new VerifyStripeSessionResponse(updated.Id, updated.OrderNumber, updated.PaymentStatus, updated.Status));
    }

    public async Task<StripeActionResult<string>> HandleWebhookAsync(string payload, string? signatureHeader)
    {
        var webhookSecret = _config["Stripe:WebhookSecret"]?.Trim();
        var allowUnsignedDev = _env.IsDevelopment() && _config.GetValue("Stripe:AllowUnsignedWebhooksInDev", false);

        if (string.IsNullOrWhiteSpace(webhookSecret) && !allowUnsignedDev)
        {
            _logger.LogError("Stripe webhook rejected: Stripe:WebhookSecret is not configured.");
            return StripeActionResult<string>.Fail(
                StatusCodes.Status500InternalServerError,
                "Stripe webhook signature verification is not configured.");
        }

        Event stripeEvent;
        try
        {
            stripeEvent = !string.IsNullOrWhiteSpace(webhookSecret)
                ? EventUtility.ConstructEvent(payload, signatureHeader, webhookSecret)
                : EventUtility.ParseEvent(payload);
        }
        catch (StripeException ex)
        {
            _logger.LogWarning(ex, "Invalid Stripe webhook signature/payload.");
            return StripeActionResult<string>.Fail(StatusCodes.Status400BadRequest, "Invalid Stripe webhook.");
        }

        if (string.IsNullOrWhiteSpace(stripeEvent.Id))
            return StripeActionResult<string>.Fail(StatusCodes.Status400BadRequest, "Missing Stripe event id.");

        // Idempotent event gate inside serializable transaction so concurrent retries run at most once.
        await using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        if (await _db.ProcessedWebhookEvents.AnyAsync(e => e.EventId == stripeEvent.Id))
        {
            await tx.CommitAsync();
            return StripeActionResult<string>.Ok("already_processed");
        }

        int? targetOrderId = null;

        if (stripeEvent.Data.Object is PaymentIntent intent)
        {
            if (intent.Metadata?.TryGetValue("orderId", out var metaId) == true && int.TryParse(metaId, out var intentOrderId))
            {
                targetOrderId = intentOrderId;
                if (stripeEvent.Type == EventTypes.PaymentIntentSucceeded)
                {
                    await MarkOrderPaidCoreAsync(intentOrderId, intent.Id, intent.AmountReceived, intent.Currency);
                }
                else if (stripeEvent.Type == EventTypes.PaymentIntentPaymentFailed)
                {
                    await MarkPaymentFailedCoreAsync(intentOrderId, intent.Id, intent.LastPaymentError?.Message);
                }
            }
        }
        else if (stripeEvent.Data.Object is Session session)
        {
            var orderId = ExtractOrderId(session);
            if (orderId.HasValue)
            {
                targetOrderId = orderId.Value;
                if (stripeEvent.Type == EventTypes.CheckoutSessionCompleted ||
                    stripeEvent.Type == EventTypes.CheckoutSessionAsyncPaymentSucceeded)
                {
                    if (string.Equals(session.PaymentStatus, "paid", StringComparison.OrdinalIgnoreCase))
                        await MarkOrderPaidCoreAsync(orderId.Value, session.Id, session.AmountTotal, session.Currency);
                }
                else if (stripeEvent.Type == EventTypes.CheckoutSessionExpired)
                {
                    await CancelExpiredOrderCoreAsync(orderId.Value, session.Id);
                }
            }
        }

        _db.ProcessedWebhookEvents.Add(new ProcessedWebhookEvent
        {
            EventId = stripeEvent.Id,
            Provider = PaymentProviders.Stripe,
            EventType = stripeEvent.Type ?? "unknown",
            OrderId = targetOrderId,
            ProcessedAt = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
        await tx.CommitAsync();

        return StripeActionResult<string>.Ok("received");
    }

    private void RecordPaymentAttempt(Order order, Payment existingStripePayment, string providerPaymentId, string currency)
    {
        if (string.IsNullOrWhiteSpace(existingStripePayment.ProviderPaymentId))
        {
            existingStripePayment.ProviderPaymentId = providerPaymentId;
            return;
        }

        // Preserve previous Stripe attempt IDs if the user creates another PaymentIntent/Session
        existingStripePayment.Status = PaymentStatuses.Cancelled;
        _db.Payments.Add(new Payment
        {
            OrderId = order.Id,
            Provider = PaymentProviders.Stripe,
            ProviderPaymentId = providerPaymentId,
            Amount = order.TotalAmount,
            Currency = currency.ToUpperInvariant(),
            Status = PaymentStatuses.Pending,
            CreatedAt = DateTime.UtcNow
        });
    }

    private static int? ExtractOrderId(Session session)
    {
        if (int.TryParse(session.ClientReferenceId, out var id)) return id;
        if (session.Metadata?.TryGetValue("orderId", out var metaId) == true && int.TryParse(metaId, out id)) return id;
        return null;
    }

    private async Task MarkOrderPaidAsync(int orderId, string providerPaymentId, long? amountMinorUnits, string? currency)
    {
        await using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        await MarkOrderPaidCoreAsync(orderId, providerPaymentId, amountMinorUnits, currency);
        await _db.SaveChangesAsync();
        await tx.CommitAsync();
        var updatedOrder = await _db.Orders.AsNoTracking().FirstOrDefaultAsync(o => o.Id == orderId);
        if (updatedOrder is not null && updatedOrder.PaymentStatus == PaymentStatuses.Paid)
        {
            await _notifications.NotifyUserAsync(
                updatedOrder.UserId, "Payment",
                $"Payment Confirmed (#{updatedOrder.OrderNumber})",
                $"Your Stripe payment of {updatedOrder.TotalAmount:F2} EGP succeeded.",
                $"/orders/{updatedOrder.Id}");
        }
    }

    private async Task MarkOrderPaidCoreAsync(int orderId, string providerPaymentId, long? amountMinorUnits, string? currency)
    {
        var order = await _db.Orders
            .Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order is null || order.PaymentStatus == PaymentStatuses.Paid)
            return;

        if (order.Status == OrderStatuses.Cancelled)
        {
            _logger.LogWarning("Stripe payment {PaymentId} received for already-cancelled order {OrderId}.", providerPaymentId, orderId);
            return;
        }

        var expectedMinor = (long)Math.Round(order.TotalAmount * 100m, MidpointRounding.AwayFromZero);
        if (amountMinorUnits.HasValue && amountMinorUnits.Value != expectedMinor)
        {
            _logger.LogError(
                "Stripe amount mismatch for order {OrderId}: expected {Expected}, got {Actual}. Payment {PaymentId} not marked paid.",
                orderId, expectedMinor, amountMinorUnits.Value, providerPaymentId);
            return;
        }

        var expectedCurrency = (_config["Stripe:Currency"] ?? "egp").Trim();
        if (!string.IsNullOrWhiteSpace(currency) && !string.Equals(currency.Trim(), expectedCurrency, StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogError(
                "Stripe currency mismatch for order {OrderId}: expected {Expected}, got {Actual}.",
                orderId, expectedCurrency, currency);
            return;
        }

        var now = DateTime.UtcNow;
        var payment = order.Payments.FirstOrDefault(p => p.ProviderPaymentId == providerPaymentId)
                      ?? order.Payments.OrderByDescending(p => p.Id).FirstOrDefault(p => p.Provider == PaymentProviders.Stripe);
        if (payment is not null)
        {
            payment.ProviderPaymentId ??= providerPaymentId;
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
                Note = $"Stripe payment confirmed ({providerPaymentId})"
            });
        }
    }

    private async Task MarkPaymentFailedCoreAsync(int orderId, string providerPaymentId, string? failureMessage)
    {
        var order = await _db.Orders
            .Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order is null || order.PaymentStatus == PaymentStatuses.Paid)
            return;

        var payment = order.Payments.FirstOrDefault(p => p.ProviderPaymentId == providerPaymentId)
                      ?? order.Payments.OrderByDescending(p => p.Id).FirstOrDefault(p => p.Provider == PaymentProviders.Stripe);
        if (payment is not null && payment.Status == PaymentStatuses.Pending)
        {
            payment.Status = PaymentStatuses.Failed;
        }

        if (order.PaymentStatus == PaymentStatuses.Pending)
        {
            order.PaymentStatus = PaymentStatuses.Failed;
            order.UpdatedAt = DateTime.UtcNow;
            _db.OrderStatusHistories.Add(new OrderStatusHistory
            {
                OrderId = order.Id,
                OldStatus = order.Status,
                NewStatus = order.Status,
                ChangedAt = DateTime.UtcNow,
                ChangedByUserId = order.UserId,
                Note = string.IsNullOrWhiteSpace(failureMessage)
                    ? $"Stripe payment attempt failed ({providerPaymentId})"
                    : $"Stripe payment failed ({providerPaymentId}): {failureMessage}"
            });
        }
    }

    private async Task CancelExpiredOrderCoreAsync(int orderId, string sessionId)
    {
        var order = await _db.Orders
            .Include(o => o.OrderItems)
            .Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order is null || order.Status != OrderStatuses.Pending || order.PaymentStatus == PaymentStatuses.Paid)
            return;

        var now = DateTime.UtcNow;
        var hasReserveMovement = await _db.InventoryMovements.AnyAsync(m =>
            m.ReferenceType == "Order" && m.ReferenceId == order.OrderNumber && m.MovementType == "Reserve");

        foreach (var item in order.OrderItems.Where(i => i.ProductId != null))
        {
            if (hasReserveMovement)
            {
                await _inventory.ReleaseReservationAsync(
                    item.ProductId!.Value, item.ProductVariantId, item.Quantity,
                    "Order", order.OrderNumber, order.UserId, $"Stripe session expired ({sessionId})");
            }
            else
            {
                var pid = item.ProductId!.Value;
                var qty = item.Quantity;
                await _db.Products.Where(p => p.Id == pid)
                    .ExecuteUpdateAsync(s => s.SetProperty(p => p.StockQuantity, p => p.StockQuantity + qty));
            }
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
    }
}
