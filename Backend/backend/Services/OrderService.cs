using System.Security.Cryptography;
using System.Text;
using backend.Controllers;
using backend.Data;
using backend.DTOs.Orders;
using backend.Helpers;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public record OrderResult(OrderDetailDto? Order, int StatusCode, string? Error)
{
    public static OrderResult Ok(OrderDetailDto o, int status = StatusCodes.Status200OK) => new(o, status, null);
    public static OrderResult Fail(int status, string error) => new(null, status, error);
}

public class OrderService
{
    private readonly TechXpressDbContext _db;
    private readonly IConfiguration _config;
    private readonly InventoryService _inventory;
    private readonly NotificationService _notifications;

    public OrderService(
        TechXpressDbContext db,
        IConfiguration config,
        InventoryService inventory,
        NotificationService notifications)
    {
        _db = db;
        _config = config;
        _inventory = inventory;
        _notifications = notifications;
    }

    // ------------------------------------------------------------------ create (authenticated)

    public async Task<OrderResult> CreateAsync(string userId, CreateOrderRequest req, string? idempotencyKey = null)
    {
        var provider = PaymentProviders.Normalize(req.PaymentMethod);
        if (provider is null)
            return OrderResult.Fail(StatusCodes.Status400BadRequest,
                $"Unsupported payment method. Supported: {string.Join(", ", PaymentProviders.All)}.");

        var cleanKey = string.IsNullOrWhiteSpace(idempotencyKey) ? null : idempotencyKey.Trim();
        if (cleanKey is not null)
        {
            if (cleanKey.Length > 100)
                return OrderResult.Fail(StatusCodes.Status400BadRequest, "Idempotency-Key cannot exceed 100 characters.");

            var existingId = await _db.Orders.AsNoTracking()
                .Where(o => o.UserId == userId && o.IdempotencyKey == cleanKey)
                .Select(o => (int?)o.Id)
                .FirstOrDefaultAsync();
            if (existingId is int eid)
            {
                var existingDto = await ProjectDetail(_db.Orders.AsNoTracking().Where(o => o.Id == eid)).FirstAsync();
                return OrderResult.Ok(existingDto, StatusCodes.Status200OK);
            }
        }

        var address = await _db.Addresses.AsNoTracking()
            .Where(a => a.Id == req.AddressId && a.UserId == userId)
            .FirstOrDefaultAsync();
        if (address is null)
            return OrderResult.Fail(StatusCodes.Status400BadRequest, "Shipping address not found.");

        await using var tx = await _db.Database.BeginTransactionAsync();

        var lines = await _db.CartItems.AsNoTracking()
            .Where(ci => ci.Cart.UserId == userId)
            .Select(ci => new ResolvedOrderLine(
                ci.Id,
                ci.ProductId,
                ci.ProductVariantId,
                ci.Quantity,
                ci.Product.Name,
                ci.Product.Sku,
                ci.Product.Brand.Name,
                ci.Product.ProductImages.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.SortOrder).Select(i => i.ImageUrl).FirstOrDefault(),
                ci.Product.Price,
                ci.Product.DiscountPrice,
                ci.Product.WarrantyMonths,
                ci.Product.IsActive,
                ci.ProductVariant != null ? ci.ProductVariant.Name : null,
                ci.ProductVariant != null ? ci.ProductVariant.Sku : null,
                ci.ProductVariant != null ? (decimal?)ci.ProductVariant.Price : null,
                ci.ProductVariant != null ? ci.ProductVariant.DiscountPrice : null,
                ci.ProductVariant != null ? (int?)ci.ProductVariant.WarrantyMonths : null,
                ci.ProductVariant != null ? (bool?)ci.ProductVariant.IsActive : null))
            .ToListAsync();

        if (lines.Count == 0)
            return OrderResult.Fail(StatusCodes.Status400BadRequest, "Your cart is empty.");

        var inactive = lines.FirstOrDefault(l => !l.ProductActive || (l.VariantId.HasValue && l.VariantActive != true));
        if (inactive is not null)
            return OrderResult.Fail(StatusCodes.Status409Conflict, $"'{inactive.ProductName}' is no longer available. Remove it from your cart.");

        var orderNumber = await NewOrderNumberAsync();
        var userInfo = await _db.Users.AsNoTracking().Where(u => u.Id == userId)
            .Select(u => new { u.FullName }).FirstOrDefaultAsync();

        var (buildResult, order) = await BuildAndReserveOrderAsync(
            orderNumber, userId, userInfo?.FullName, Roles.Customer,
            null, null,
            req.AddressId, address.RecipientName, address.PhoneNumber, null,
            address.City, address.Street, address.BuildingNumber, address.AdditionalDetails,
            cleanKey, provider, req.ShippingZoneId, req.CouponCode, req.Note, lines);

        if (buildResult is not null)
        {
            await tx.RollbackAsync();
            return buildResult;
        }

        _db.Orders.Add(order!);
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException) when (cleanKey is not null)
        {
            await tx.RollbackAsync();
            var raceExisting = await _db.Orders.AsNoTracking()
                .Where(o => o.UserId == userId && o.IdempotencyKey == cleanKey)
                .Select(o => (int?)o.Id)
                .FirstOrDefaultAsync();
            if (raceExisting is int rid)
            {
                var dtoExisting = await ProjectDetail(_db.Orders.AsNoTracking().Where(o => o.Id == rid)).FirstAsync();
                return OrderResult.Ok(dtoExisting, StatusCodes.Status200OK);
            }
            throw;
        }

        await RecordCouponUsageIfAnyAsync(order!, req.CouponCode, userId);

        var cartItemIds = lines.Select(l => l.CartItemId).ToList();
        await _db.CartItems.Where(ci => cartItemIds.Contains(ci.Id)).ExecuteDeleteAsync();

        await tx.CommitAsync();

        await _notifications.NotifyUserAsync(
            userId, "Order",
            $"Order #{order!.OrderNumber} Placed",
            $"Thank you! Your order #{order.OrderNumber} totaling {order.TotalAmount:F2} EGP has been received.",
            $"/orders/{order.Id}");

        var dto = await ProjectDetail(_db.Orders.AsNoTracking().Where(o => o.Id == order.Id)).FirstAsync();
        return OrderResult.Ok(dto, StatusCodes.Status201Created);
    }

    // ------------------------------------------------------------------ create (guest)

    public async Task<OrderResult> CreateGuestAsync(CreateGuestOrderRequest req, string? idempotencyKey = null)
    {
        var provider = PaymentProviders.Normalize(req.PaymentMethod);
        if (provider is null)
            return OrderResult.Fail(StatusCodes.Status400BadRequest,
                $"Unsupported payment method. Supported: {string.Join(", ", PaymentProviders.All)}.");
        if (provider == PaymentProviders.Stripe)
            return OrderResult.Fail(StatusCodes.Status400BadRequest,
                "Online Stripe card checkout requires signing in or using Cash on Delivery / InstaPay / Smart Wallet.");

        var cleanKey = string.IsNullOrWhiteSpace(idempotencyKey) ? null : idempotencyKey.Trim();
        var cleanEmail = req.GuestEmail.Trim().ToLowerInvariant();
        if (cleanKey is not null)
        {
            var existingId = await _db.Orders.AsNoTracking()
                .Where(o => o.GuestEmail == cleanEmail && o.IdempotencyKey == cleanKey)
                .Select(o => (int?)o.Id)
                .FirstOrDefaultAsync();
            if (existingId is int eid)
            {
                var existingDto = await ProjectDetail(_db.Orders.AsNoTracking().Where(o => o.Id == eid)).FirstAsync();
                return OrderResult.Ok(existingDto, StatusCodes.Status200OK);
            }
        }

        var rawProductIds = req.Items.Select(i => i.ProductId).Distinct().ToList();
        var products = await _db.Products.AsNoTracking()
            .Where(p => rawProductIds.Contains(p.Id))
            .Select(p => new
            {
                p.Id, p.Name, p.Sku, BrandName = p.Brand.Name,
                ImageUrl = p.ProductImages.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.SortOrder).Select(i => i.ImageUrl).FirstOrDefault(),
                p.Price, p.DiscountPrice, p.WarrantyMonths, p.IsActive,
                Variants = p.Variants.Select(v => new { v.Id, v.Name, v.Sku, v.Price, v.DiscountPrice, v.WarrantyMonths, v.IsActive }).ToList()
            })
            .ToListAsync();

        var lines = new List<ResolvedOrderLine>();
        foreach (var item in req.Items)
        {
            var p = products.FirstOrDefault(x => x.Id == item.ProductId);
            if (p is null || !p.IsActive)
                return OrderResult.Fail(StatusCodes.Status404NotFound, $"Product #{item.ProductId} is not available.");
            var v = item.ProductVariantId.HasValue ? p.Variants.FirstOrDefault(vx => vx.Id == item.ProductVariantId.Value) : null;
            if (item.ProductVariantId.HasValue && (v is null || !v.IsActive))
                return OrderResult.Fail(StatusCodes.Status404NotFound, "Selected product variant is not available.");

            lines.Add(new ResolvedOrderLine(
                0, p.Id, item.ProductVariantId, item.Quantity,
                p.Name, p.Sku, p.BrandName, p.ImageUrl, p.Price, p.DiscountPrice, p.WarrantyMonths, p.IsActive,
                v?.Name, v?.Sku, v?.Price, v?.DiscountPrice, v?.WarrantyMonths, v?.IsActive));
        }

        var rawToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
        var tokenHash = HashToken(rawToken);
        var orderNumber = await NewOrderNumberAsync();

        await using var tx = await _db.Database.BeginTransactionAsync();

        var (buildResult, order) = await BuildAndReserveOrderAsync(
            orderNumber, null, req.RecipientName.Trim(), "Guest",
            cleanEmail, tokenHash,
            null, req.RecipientName.Trim(), req.PhoneNumber.Trim(), req.Governorate?.Trim(),
            req.City.Trim(), req.Street.Trim(), req.BuildingNumber?.Trim(), req.AdditionalDetails?.Trim(),
            cleanKey, provider, req.ShippingZoneId, req.CouponCode, "Guest order placed", lines);

        if (buildResult is not null)
        {
            await tx.RollbackAsync();
            return buildResult;
        }

        _db.Orders.Add(order!);
        await _db.SaveChangesAsync();
        await RecordCouponUsageIfAnyAsync(order!, req.CouponCode, null);
        await tx.CommitAsync();

        var dto = await ProjectDetail(_db.Orders.AsNoTracking().Where(o => o.Id == order!.Id)).FirstAsync();
        dto = dto with { GuestAccessToken = rawToken };
        return OrderResult.Ok(dto, StatusCodes.Status201Created);
    }

    public async Task<OrderDetailDto?> TrackGuestOrderAsync(string orderNumber, string accessToken)
    {
        if (string.IsNullOrWhiteSpace(orderNumber) || string.IsNullOrWhiteSpace(accessToken))
            return null;
        var hash = HashToken(accessToken.Trim());
        var num = orderNumber.Trim();
        return await ProjectDetail(_db.Orders.AsNoTracking()
            .Where(o => o.OrderNumber == num && o.GuestAccessTokenHash == hash))
            .FirstOrDefaultAsync();
    }

    public async Task<OrderResult> CancelGuestOrderAsync(string orderNumber, string accessToken, string? note)
    {
        if (string.IsNullOrWhiteSpace(orderNumber) || string.IsNullOrWhiteSpace(accessToken))
            return OrderResult.Fail(StatusCodes.Status400BadRequest, "Order number and tracking token are required.");
        var hash = HashToken(accessToken.Trim());
        var num = orderNumber.Trim();
        var order = await _db.Orders.AsNoTracking()
            .Where(o => o.OrderNumber == num && o.GuestAccessTokenHash == hash)
            .Select(o => new { o.Id })
            .FirstOrDefaultAsync();
        if (order is null)
            return OrderResult.Fail(StatusCodes.Status404NotFound, "Order not found or invalid tracking token.");

        return await CustomerCancelCoreAsync(order.Id, null, "Guest", note);
    }

    // ------------------------------------------------------------------ read

    public async Task<PagedResult<OrderSummaryDto>?> ListMineAsync(string userId, MyOrdersQuery query)
    {
        var q = _db.Orders.AsNoTracking().Where(o => o.UserId == userId);
        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            var status = OrderStatuses.Normalize(query.Status);
            if (status is null) return null;
            q = q.Where(o => o.Status == status);
        }
        return await PageSummariesAsync(q, query, includeCustomer: false);
    }

    public Task<OrderDetailDto?> GetForUserAsync(string userId, int id) =>
        ProjectDetail(_db.Orders.AsNoTracking().Where(o => o.Id == id && o.UserId == userId)).FirstOrDefaultAsync();

    public async Task<OrderDetailDto?> GetForAdminAsync(int id)
    {
        var dto = await ProjectDetail(_db.Orders.AsNoTracking().Where(o => o.Id == id), includeInternalNotes: true).FirstOrDefaultAsync();
        if (dto is null) return null;

        var uid = await _db.Orders.AsNoTracking().Where(o => o.Id == id).Select(o => o.UserId).FirstAsync();
        if (uid is null) return dto;
        var user = await _db.Users.AsNoTracking().Where(u => u.Id == uid)
            .Select(u => new { u.FullName, u.Email }).FirstOrDefaultAsync();
        return user is null ? dto : dto with { CustomerName = user.FullName, CustomerEmail = user.Email };
    }

    public async Task<PagedResult<OrderSummaryDto>?> ListAdminAsync(AdminOrderQuery query)
    {
        var q = _db.Orders.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            var status = OrderStatuses.Normalize(query.Status);
            if (status is null) return null;
            q = q.Where(o => o.Status == status);
        }
        if (!string.IsNullOrWhiteSpace(query.PaymentStatus))
        {
            var ps = query.PaymentStatus.Trim();
            q = q.Where(o => o.PaymentStatus == ps);
        }
        if (query.From is DateTime from) q = q.Where(o => o.CreatedAt >= from.Date);
        if (query.To is DateTime to) q = q.Where(o => o.CreatedAt < to.Date.AddDays(1));

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim();
            q = q.Where(o =>
                o.OrderNumber.Contains(s) ||
                (o.GuestEmail != null && o.GuestEmail.Contains(s)) ||
                (o.ShippingRecipientName != null && o.ShippingRecipientName.Contains(s)) ||
                (o.User != null && (o.User.Email!.Contains(s) || o.User.FullName.Contains(s))));
        }
        return await PageSummariesAsync(q, query, includeCustomer: true);
    }

    // ------------------------------------------------------------------ payment proof & reorder

    public async Task<OrderResult> SubmitPaymentProofAsync(string userId, int orderId, SubmitPaymentProofRequest req)
    {
        var order = await _db.Orders.Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == orderId && o.UserId == userId);
        if (order is null) return OrderResult.Fail(StatusCodes.Status404NotFound, "Order not found.");

        if (order.PaymentStatus == PaymentStatuses.Paid)
            return OrderResult.Fail(StatusCodes.Status409Conflict, "Order payment has already been confirmed.");

        var payment = order.Payments.OrderByDescending(p => p.Id).FirstOrDefault();
        if (payment is null || (payment.Provider != PaymentProviders.InstaPay && payment.Provider != PaymentProviders.SmartWallet))
            return OrderResult.Fail(StatusCodes.Status400BadRequest, "Payment proof is only accepted for InstaPay or Smart Wallet orders.");

        payment.ExternalReference = req.ExternalReference.Trim();
        payment.ProofNote = req.ProofNote?.Trim();
        payment.Status = "VerificationPending";

        var oldStatus = order.Status;
        if (order.Status == OrderStatuses.Pending)
            order.Status = OrderStatuses.AwaitingPayment;
        order.UpdatedAt = DateTime.UtcNow;

        _db.OrderStatusHistories.Add(new OrderStatusHistory
        {
            OrderId = order.Id,
            OldStatus = oldStatus,
            NewStatus = order.Status,
            ChangedAt = DateTime.UtcNow,
            ChangedByUserId = userId,
            ActorRole = Roles.Customer,
            Note = $"Payment proof submitted ({payment.Provider}): Ref {payment.ExternalReference}"
        });

        await _db.SaveChangesAsync();
        await _notifications.NotifyUserAsync(userId, "Payment", $"Payment Proof Submitted (#{order.OrderNumber})",
            "Our finance team will verify your transfer reference shortly.", $"/orders/{order.Id}");

        var dto = await GetForUserAsync(userId, orderId);
        return OrderResult.Ok(dto!);
    }

    public async Task<int> ReorderIntoCartAsync(string userId, int orderId, CartService cartService)
    {
        var order = await _db.Orders.AsNoTracking()
            .Where(o => o.Id == orderId && o.UserId == userId)
            .Select(o => new { Items = o.OrderItems.Select(i => new { i.ProductId, i.ProductVariantId, i.Quantity }).ToList() })
            .FirstOrDefaultAsync();
        if (order is null) return -1;

        var added = 0;
        foreach (var item in order.Items.Where(i => i.ProductId.HasValue))
        {
            var res = await cartService.AddItemAsync(userId, item.ProductId!.Value, item.ProductVariantId, item.Quantity);
            if (res.Error is null) added++;
        }
        return added;
    }

    // ------------------------------------------------------------------ status changes & cancellation

    public async Task<OrderResult> CancelAsync(string userId, int orderId, string? note) =>
        await CustomerCancelCoreAsync(orderId, userId, Roles.Customer, note);

    private async Task<OrderResult> CustomerCancelCoreAsync(int orderId, string? userId, string actorRole, string? note)
    {
        var query = _db.Orders.AsNoTracking().Where(o => o.Id == orderId);
        if (userId is not null) query = query.Where(o => o.UserId == userId);
        var order = await query.Select(o => new { o.Status, o.PaymentStatus }).FirstOrDefaultAsync();
        if (order is null) return OrderResult.Fail(StatusCodes.Status404NotFound, "Order not found.");

        if (!OrderStatuses.IsPreShipment(order.Status))
            return OrderResult.Fail(StatusCodes.Status409Conflict,
                "Order has already been dispatched and cannot be cancelled. You may request a return after delivery.");

        if (order.Status == OrderStatuses.CancellationRequested)
            return OrderResult.Fail(StatusCodes.Status409Conflict, "A cancellation request is already pending review.");

        var target = order.PaymentStatus == PaymentStatuses.Paid || order.Status == OrderStatuses.Packed
            ? OrderStatuses.CancellationRequested
            : OrderStatuses.Cancelled;

        return await ChangeStatusAsync(orderId, target, userId ?? "guest", isAdmin: false, note);
    }

    public async Task<OrderResult> ChangeStatusAsync(int orderId, string requestedStatus, string actorId, bool isAdmin, string? note)
    {
        var newStatus = OrderStatuses.Normalize(requestedStatus);
        if (newStatus is null)
            return OrderResult.Fail(StatusCodes.Status400BadRequest,
                $"Unknown status. Allowed: {string.Join(", ", OrderStatuses.All)}.");

        var query = _db.Orders.AsNoTracking().Where(o => o.Id == orderId);
        if (!isAdmin && actorId != "guest") query = query.Where(o => o.UserId == actorId);

        var order = await query.Select(o => new
        {
            o.Id, o.OrderNumber, o.UserId, o.Status, o.PaymentStatus,
            Provider = o.Payments.OrderBy(p => p.Id).Select(p => p.Provider).FirstOrDefault(),
            Items = o.OrderItems.Select(i => new { i.ProductId, i.ProductVariantId, i.Quantity }).ToList()
        }).FirstOrDefaultAsync();

        if (order is null) return OrderResult.Fail(StatusCodes.Status404NotFound, "Order not found.");

        if (!isAdmin && newStatus != OrderStatuses.Cancelled && newStatus != OrderStatuses.CancellationRequested)
            return OrderResult.Fail(StatusCodes.Status403Forbidden, "Customers can only cancel orders.");

        if (!OrderStatuses.CanTransition(order.Status, newStatus))
            return OrderResult.Fail(StatusCodes.Status409Conflict, $"Cannot change an order from {order.Status} to {newStatus}.");

        if (newStatus == OrderStatuses.Cancelled && order.PaymentStatus == PaymentStatuses.Paid)
            return OrderResult.Fail(StatusCodes.Status409Conflict,
                "This order is already paid. Issue a refund first or move it to CancellationRequested.");

        var actorUser = actorId != "guest"
            ? await _db.Users.AsNoTracking().Where(u => u.Id == actorId).Select(u => new { u.FullName }).FirstOrDefaultAsync()
            : null;
        var actorName = actorUser?.FullName ?? (actorId == "guest" ? "Guest" : "System");

        var oldStatus = order.Status;
        var isCod = order.Provider == PaymentProviders.CashOnDelivery;
        var newPaymentStatus = order.PaymentStatus;
        if (newStatus == OrderStatuses.Cancelled && (order.PaymentStatus == PaymentStatuses.Pending || order.PaymentStatus == "VerificationPending"))
            newPaymentStatus = PaymentStatuses.Cancelled;
        if (newStatus == OrderStatuses.Delivered && isCod)
            newPaymentStatus = PaymentStatuses.Paid;

        await using var tx = await _db.Database.BeginTransactionAsync();
        DateTime? now = DateTime.UtcNow;

        var claimed = await _db.Orders.Where(o => o.Id == orderId && o.Status == oldStatus)
            .ExecuteUpdateAsync(s => s
                .SetProperty(o => o.Status, newStatus)
                .SetProperty(o => o.PaymentStatus, newPaymentStatus)
                .SetProperty(o => o.CancellationReason, newStatus == OrderStatuses.Cancelled || newStatus == OrderStatuses.CancellationRequested ? (note ?? null) : null)
                .SetProperty(o => o.UpdatedAt, now));
        if (claimed == 0)
        {
            await tx.RollbackAsync();
            return OrderResult.Fail(StatusCodes.Status409Conflict, "The order was changed by someone else. Reload and try again.");
        }

        // Inventory transitions:
        // 1. Shipped -> deduct StockQuantity and release reservation
        if (newStatus == OrderStatuses.Shipped && OrderStatuses.IsPreShipment(oldStatus))
        {
            var hasReserveMovement = await _db.InventoryMovements.AnyAsync(m =>
                m.ReferenceType == "Order" && m.ReferenceId == order.OrderNumber && m.MovementType == "Reserve");

            foreach (var item in order.Items.Where(i => i.ProductId != null))
            {
                if (hasReserveMovement)
                {
                    await _inventory.DeductOnShipmentAsync(
                        item.ProductId!.Value, item.ProductVariantId, item.Quantity, order.OrderNumber, actorId == "guest" ? null : actorId);
                }
            }
        }
        // 2. Cancelled or Failed before shipment -> release reservation (or restore stock for legacy pre-reservation orders)
        else if ((newStatus == OrderStatuses.Cancelled || newStatus == OrderStatuses.Failed) && OrderStatuses.IsPreShipment(oldStatus))
        {
            var hasReserveMovement = await _db.InventoryMovements.AnyAsync(m =>
                m.ReferenceType == "Order" && m.ReferenceId == order.OrderNumber && m.MovementType == "Reserve");

            foreach (var item in order.Items.Where(i => i.ProductId != null))
            {
                if (hasReserveMovement)
                {
                    await _inventory.ReleaseReservationAsync(
                        item.ProductId!.Value, item.ProductVariantId, item.Quantity,
                        "Order", order.OrderNumber, actorId == "guest" ? null : actorId,
                        note ?? $"Order {newStatus}");
                }
                else
                {
                    var pid = item.ProductId!.Value;
                    var qty = item.Quantity;
                    await _db.Products.Where(p => p.Id == pid)
                        .ExecuteUpdateAsync(s => s.SetProperty(p => p.StockQuantity, p => p.StockQuantity + qty));
                }
            }

            await _db.Payments.Where(p => p.OrderId == orderId && (p.Status == PaymentStatuses.Pending || p.Status == "VerificationPending"))
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, PaymentStatuses.Cancelled));
        }
        else if (newStatus == OrderStatuses.Delivered && isCod)
        {
            await _db.Payments.Where(p => p.OrderId == orderId && p.Provider == PaymentProviders.CashOnDelivery
                                          && p.Status == PaymentStatuses.Pending)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(p => p.Status, PaymentStatuses.Paid)
                    .SetProperty(p => p.PaidAt, now));
        }

        _db.OrderStatusHistories.Add(new OrderStatusHistory
        {
            OrderId = orderId,
            OldStatus = oldStatus,
            NewStatus = newStatus,
            ChangedAt = now!.Value,
            ChangedByUserId = actorId == "guest" ? null : actorId,
            ActorNameSnapshot = actorName,
            ActorRole = isAdmin ? "Staff" : Roles.Customer,
            Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim()
        });
        await _db.SaveChangesAsync();
        await tx.CommitAsync();
        _db.ChangeTracker.Clear();

        var updatedEntity = await _db.Orders.AsNoTracking().FirstAsync(o => o.Id == orderId);
        await _notifications.NotifyOrderStatusAsync(updatedEntity, newStatus, note);

        var dto = isAdmin
            ? await GetForAdminAsync(orderId)
            : await ProjectDetail(_db.Orders.AsNoTracking().Where(o => o.Id == orderId)).FirstOrDefaultAsync();
        return OrderResult.Ok(dto!);
    }

    // ------------------------------------------------------------------ private builders

    private record ResolvedOrderLine(
        int CartItemId,
        int ProductId,
        int? VariantId,
        int Quantity,
        string ProductName,
        string ProductSku,
        string BrandName,
        string? ImageUrl,
        decimal ProductPrice,
        decimal? ProductDiscount,
        int ProductWarrantyMonths,
        bool ProductActive,
        string? VariantName,
        string? VariantSku,
        decimal? VariantPrice,
        decimal? VariantDiscount,
        int? VariantWarrantyMonths,
        bool? VariantActive);

    private async Task<(OrderResult? Error, Order? Order)> BuildAndReserveOrderAsync(
        string orderNumber,
        string? userId,
        string? actorName,
        string actorRole,
        string? guestEmail,
        string? guestTokenHash,
        int? addressId,
        string recipientName,
        string phone,
        string? governorate,
        string city,
        string street,
        string? building,
        string? notes,
        string? idempotencyKey,
        string provider,
        int? shippingZoneId,
        string? couponCode,
        string? orderNote,
        List<ResolvedOrderLine> lines)
    {
        var now = DateTime.UtcNow;

        // Reserve stock atomically inside active transaction
        foreach (var l in lines)
        {
            var ok = await _inventory.ReserveAsync(
                l.ProductId, l.VariantId, l.Quantity, "Order", orderNumber, userId);
            if (!ok)
            {
                return (OrderResult.Fail(StatusCodes.Status409Conflict,
                    $"'{l.ProductName}' doesn't have enough available stock for the quantity requested."), null);
            }
        }

        decimal subtotal = 0m;
        foreach (var l in lines)
        {
            var unit = (l.VariantId.HasValue ? l.VariantDiscount ?? l.VariantPrice : null) ?? l.ProductDiscount ?? l.ProductPrice;
            subtotal += unit * l.Quantity;
        }

        // Shipping cost calculation from ShippingZone or fallback
        decimal shipping = _config.GetValue("Shop:ShippingCost", 0m);
        ShippingZone? zone = null;
        if (shippingZoneId.HasValue)
            zone = await _db.ShippingZones.AsNoTracking().FirstOrDefaultAsync(z => z.Id == shippingZoneId.Value && z.IsActive);
        if (zone is null && !string.IsNullOrWhiteSpace(city))
        {
            var c = city.Trim();
            zone = await _db.ShippingZones.AsNoTracking()
                .FirstOrDefaultAsync(z => z.IsActive && (z.NameEn.Contains(c) || c.Contains(z.NameEn) || z.NameAr.Contains(c)));
        }
        if (zone is not null)
        {
            shipping = zone.FreeShippingThreshold.HasValue && subtotal >= zone.FreeShippingThreshold.Value
                ? 0m
                : zone.Cost;
        }

        // Coupon validation & atomic consumption
        decimal discount = 0m;
        string? appliedCouponCode = null;
        if (!string.IsNullOrWhiteSpace(couponCode))
        {
            var cleanCode = couponCode.Trim().ToUpperInvariant();
            var coupon = await _db.Coupons.FirstOrDefaultAsync(c => c.Code == cleanCode && c.IsActive);
            if (coupon is null)
                return (OrderResult.Fail(StatusCodes.Status400BadRequest, "Coupon code not found or inactive."), null);
            if (coupon.StartsAt.HasValue && coupon.StartsAt.Value > now)
                return (OrderResult.Fail(StatusCodes.Status400BadRequest, "Coupon is not active yet."), null);
            if (coupon.ExpiresAt.HasValue && coupon.ExpiresAt.Value < now)
                return (OrderResult.Fail(StatusCodes.Status400BadRequest, "Coupon has expired."), null);
            if (coupon.MinOrderAmount.HasValue && subtotal < coupon.MinOrderAmount.Value)
                return (OrderResult.Fail(StatusCodes.Status400BadRequest, $"Coupon requires a minimum subtotal of {coupon.MinOrderAmount.Value:F2} EGP."), null);
            if (coupon.PerUserLimit.HasValue && userId is not null)
            {
                var usedByUser = await _db.CouponUsages.CountAsync(u => u.CouponId == coupon.Id && u.UserId == userId);
                if (usedByUser >= coupon.PerUserLimit.Value)
                    return (OrderResult.Fail(StatusCodes.Status400BadRequest, "You have already reached the usage limit for this coupon."), null);
            }

            var claimed = await _db.Coupons
                .Where(c => c.Id == coupon.Id && (c.UsageLimit == null || c.UsedCount < c.UsageLimit))
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.UsedCount, c => c.UsedCount + 1));
            if (claimed == 0)
                return (OrderResult.Fail(StatusCodes.Status409Conflict, "Coupon usage limit has been reached."), null);

            var (calcDiscount, freeShip) = CouponsController.CalculateDiscount(coupon, subtotal, shipping);
            if (freeShip) shipping = 0m;
            else discount = calcDiscount;
            appliedCouponCode = coupon.Code;
        }

        // Tax calculation from SystemSettings
        decimal taxRate = 0m;
        var taxSetting = await _db.SystemSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Key == "TaxRatePercent");
        if (taxSetting is not null && decimal.TryParse(taxSetting.Value, out var parsedRate) && parsedRate > 0)
            taxRate = parsedRate;

        var taxableBase = Math.Max(0m, subtotal - discount);
        var taxAmount = Math.Round(taxableBase * (taxRate / 100m), 2, MidpointRounding.AwayFromZero);
        var total = taxableBase + shipping + taxAmount;

        var initialStatus = provider == PaymentProviders.Stripe
            ? OrderStatuses.Pending
            : (provider == PaymentProviders.InstaPay || provider == PaymentProviders.SmartWallet)
                ? OrderStatuses.AwaitingPayment
                : OrderStatuses.Processing;

        var initialNote = !string.IsNullOrWhiteSpace(orderNote) ? orderNote.Trim() : provider switch
        {
            PaymentProviders.Stripe => "Order placed (awaiting Stripe payment)",
            PaymentProviders.InstaPay => "Order placed (awaiting InstaPay transfer reference)",
            PaymentProviders.SmartWallet => "Order placed (awaiting Smart Wallet transfer reference)",
            _ => "Order placed (Cash on Delivery)"
        };

        var order = new Order
        {
            OrderNumber = orderNumber,
            UserId = userId,
            AddressId = addressId,
            GuestEmail = guestEmail,
            GuestAccessTokenHash = guestTokenHash,
            ShippingRecipientName = recipientName,
            ShippingPhone = phone,
            ShippingGovernorate = governorate,
            ShippingCity = city,
            ShippingStreet = street,
            ShippingBuilding = building,
            ShippingNotes = notes,
            IdempotencyKey = idempotencyKey,
            Status = initialStatus,
            PaymentStatus = PaymentStatuses.Pending,
            Subtotal = subtotal,
            ShippingCost = shipping,
            DiscountAmount = discount,
            TaxAmount = taxAmount,
            CouponCode = appliedCouponCode,
            TotalAmount = total,
            CreatedAt = now
        };

        foreach (var l in lines)
        {
            var orig = (l.VariantId.HasValue ? l.VariantPrice : null) ?? l.ProductPrice;
            var disc = l.VariantId.HasValue ? l.VariantDiscount : l.ProductDiscount;
            var unit = disc ?? orig;
            var sku = l.VariantSku ?? l.ProductSku;
            var warranty = l.VariantWarrantyMonths ?? l.ProductWarrantyMonths;

            order.OrderItems.Add(new OrderItem
            {
                ProductId = l.ProductId,
                ProductVariantId = l.VariantId,
                ProductNameSnapshot = l.ProductName,
                Skusnapshot = sku,
                VariantSnapshot = l.VariantName,
                BrandSnapshot = l.BrandName,
                ImageUrlSnapshot = l.ImageUrl,
                OriginalUnitPrice = orig,
                WarrantyMonthsSnapshot = warranty,
                UnitPrice = unit,
                Quantity = l.Quantity,
                LineTotal = unit * l.Quantity
            });
        }

        order.Payments.Add(new Payment
        {
            Provider = provider,
            Amount = total,
            Currency = "EGP",
            Status = PaymentStatuses.Pending,
            CreatedAt = now
        });

        order.OrderStatusHistories.Add(new OrderStatusHistory
        {
            OldStatus = null,
            NewStatus = initialStatus,
            ChangedAt = now,
            ChangedByUserId = userId,
            ActorNameSnapshot = actorName,
            ActorRole = actorRole,
            Note = initialNote
        });

        return (null, order);
    }

    private async Task RecordCouponUsageIfAnyAsync(Order order, string? couponCode, string? userId)
    {
        if (string.IsNullOrWhiteSpace(order.CouponCode)) return;
        var couponId = await _db.Coupons.AsNoTracking()
            .Where(c => c.Code == order.CouponCode)
            .Select(c => (int?)c.Id)
            .FirstOrDefaultAsync();
        if (!couponId.HasValue) return;

        _db.CouponUsages.Add(new CouponUsage
        {
            CouponId = couponId.Value,
            OrderId = order.Id,
            UserId = userId,
            DiscountApplied = order.DiscountAmount,
            UsedAt = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();
    }

    // ------------------------------------------------------------------ projection & helpers

    private async Task<PagedResult<OrderSummaryDto>> PageSummariesAsync(
        IQueryable<Order> q, PaginationParams page, bool includeCustomer)
    {
        var total = await q.CountAsync();
        var rows = await q.OrderByDescending(o => o.CreatedAt).ThenByDescending(o => o.Id)
            .Skip((page.Page - 1) * page.PageSize).Take(page.PageSize)
            .Select(o => new
            {
                o.Id, o.OrderNumber, o.Status, o.PaymentStatus,
                Method = o.Payments.OrderBy(p => p.Id).Select(p => p.Provider).FirstOrDefault(),
                o.TotalAmount, Count = o.OrderItems.Sum(i => i.Quantity), o.CreatedAt, o.UserId,
                o.GuestEmail, o.ShippingRecipientName,
                o.TaxAmount, o.ShippingCost, o.DiscountAmount, o.AssignedStaffUserId
            })
            .ToListAsync();

        var users = new Dictionary<string, (string Name, string? Email)>();
        if (includeCustomer && rows.Count > 0)
        {
            var ids = rows.Where(r => r.UserId != null).Select(r => r.UserId!).Distinct().ToList();
            if (ids.Count > 0)
            {
                users = await _db.Users.AsNoTracking().Where(u => ids.Contains(u.Id))
                    .ToDictionaryAsync(u => u.Id, u => (u.FullName, u.Email));
            }
        }

        var items = rows.Select(r => new OrderSummaryDto(
            r.Id, r.OrderNumber, r.Status, r.PaymentStatus, r.Method, r.TotalAmount, r.Count, r.CreatedAt,
            r.UserId != null && users.TryGetValue(r.UserId, out var u) ? u.Name : r.ShippingRecipientName,
            r.UserId != null && users.TryGetValue(r.UserId, out var u2) ? u2.Email : r.GuestEmail,
            r.TaxAmount, r.ShippingCost, r.DiscountAmount, r.AssignedStaffUserId)).ToList();

        return new PagedResult<OrderSummaryDto> { Items = items, Page = page.Page, PageSize = page.PageSize, TotalCount = total };
    }

    private static IQueryable<OrderDetailDto> ProjectDetail(IQueryable<Order> q, bool includeInternalNotes = false) =>
        q.Select(o => new OrderDetailDto(
            o.Id, o.OrderNumber, o.Status, o.PaymentStatus,
            o.Payments.OrderByDescending(p => p.Id).Select(p => p.Provider).FirstOrDefault(),
            o.Subtotal, o.ShippingCost, o.DiscountAmount, o.TotalAmount, o.CreatedAt, o.UpdatedAt,
            o.ShippingRecipientName != null
                ? new OrderAddressDto(
                    o.ShippingRecipientName,
                    o.ShippingPhone ?? string.Empty,
                    o.ShippingCity ?? string.Empty,
                    o.ShippingStreet ?? string.Empty,
                    o.ShippingBuilding,
                    o.ShippingNotes,
                    o.ShippingGovernorate)
                : o.Address == null ? null : new OrderAddressDto(
                    o.Address.RecipientName, o.Address.PhoneNumber, o.Address.City, o.Address.Street,
                    o.Address.BuildingNumber, o.Address.AdditionalDetails, null),
            o.OrderItems.OrderBy(i => i.Id)
                .Select(i => new OrderItemDto(
                    i.ProductId, i.ProductNameSnapshot, i.Skusnapshot, i.UnitPrice, i.Quantity, i.LineTotal,
                    i.ProductVariantId, i.VariantSnapshot, i.ImageUrlSnapshot, i.WarrantyMonthsSnapshot, i.Id))
                .ToList(),
            o.OrderStatusHistories.OrderBy(h => h.ChangedAt).ThenBy(h => h.Id)
                .Select(h => new OrderStatusHistoryDto(h.OldStatus, h.NewStatus, h.ChangedAt, h.Note, h.ActorNameSnapshot, h.ActorRole))
                .ToList(),
            null, o.GuestEmail,
            o.TaxAmount,
            o.CouponCode,
            o.CancellationReason,
            o.AssignedStaffUserId,
            includeInternalNotes ? o.InternalNotes : null,
            o.Shipments.OrderByDescending(s => s.CreatedAt)
                .Select(s => new ShipmentDto(
                    s.Id, s.Carrier, s.TrackingNumber, s.Status, s.EstimatedDeliveryAt, s.ShippedAt, s.DeliveredAt,
                    s.Events.OrderBy(e => e.OccurredAt).Select(e => new ShipmentEventDto(e.Id, e.Status, e.Location, e.Description, e.OccurredAt)).ToList()))
                .ToList(),
            o.Refunds.OrderByDescending(r => r.CreatedAt)
                .Select(r => new RefundSummaryDto(r.Id, r.Amount, r.Currency, r.Provider, r.Status, r.Reason, r.CreatedAt, r.CompletedAt))
                .ToList(),
            null,
            o.GuestEmail));

    private async Task<string> NewOrderNumberAsync()
    {
        for (var i = 0; i < 5; i++)
        {
            var number = $"TX-{DateTime.UtcNow:yyyyMMdd}-{RandomNumberGenerator.GetInt32(100000, 1000000)}";
            if (!await _db.Orders.AnyAsync(o => o.OrderNumber == number)) return number;
        }
        throw new InvalidOperationException("Could not generate a unique order number.");
    }

    public static string HashToken(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
