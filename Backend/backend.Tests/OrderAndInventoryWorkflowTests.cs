using backend.DTOs.Orders;
using backend.Helpers;
using backend.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace backend.Tests;

[Collection("SqlServerIntegration")]
public class OrderAndInventoryWorkflowTests
{
    private readonly TestDatabaseFixture _fx;
    public OrderAndInventoryWorkflowTests(TestDatabaseFixture fx) => _fx = fx;

    private OrderService CreateOrderService(Data.TechXpressDbContext db) =>
        new(db, _fx.Config, new InventoryService(db), new NotificationService(db, NullLogger<NotificationService>.Instance));

    [Fact]
    public async Task OrderLifecycle_ReservesOnCreate_DeductsOnShip_RecordsImmutableHistory()
    {
        var tag = Guid.NewGuid().ToString("N")[..8];
        var (user, addr) = await _fx.SeedCustomerAsync($"life_{tag}");
        var product = await _fx.SeedProductAsync($"life_{tag}", stock: 5, price: 1500m);

        await using (var db = _fx.CreateDbContext())
        {
            var cart = new CartService(db);
            var addRes = await cart.AddItemAsync(user.Id, product.Id, null, 2);
            Assert.Null(addRes.Error);

            var orders = CreateOrderService(db);
            var created = await orders.CreateAsync(user.Id, new CreateOrderRequest
            {
                AddressId = addr.Id,
                PaymentMethod = PaymentProviders.CashOnDelivery
            });
            Assert.Null(created.Error);
            Assert.Equal(OrderStatuses.Processing, created.Order!.Status);

            var afterOrder = await db.Products.AsNoTracking().FirstAsync(p => p.Id == product.Id);
            Assert.Equal(5, afterOrder.StockQuantity);
            Assert.Equal(2, afterOrder.ReservedQuantity);

            var packed = await orders.ChangeStatusAsync(created.Order.Id, OrderStatuses.Packed, user.Id, isAdmin: true, "Packed carefully");
            Assert.Null(packed.Error);

            var shipped = await orders.ChangeStatusAsync(created.Order.Id, OrderStatuses.Shipped, user.Id, isAdmin: true, "Dispatched");
            Assert.Null(shipped.Error);

            var afterShip = await db.Products.AsNoTracking().FirstAsync(p => p.Id == product.Id);
            Assert.Equal(3, afterShip.StockQuantity);
            Assert.Equal(0, afterShip.ReservedQuantity);

            var invalidCancel = await orders.CancelAsync(user.Id, created.Order.Id, "Too late");
            Assert.Equal(409, invalidCancel.StatusCode);

            var delivered = await orders.ChangeStatusAsync(created.Order.Id, OrderStatuses.Delivered, user.Id, isAdmin: true, "Signed");
            Assert.Null(delivered.Error);
            Assert.Equal(PaymentStatuses.Paid, delivered.Order!.PaymentStatus);
            Assert.Equal(4, delivered.Order.History.Count);
        }
    }

    [Fact]
    public async Task ConcurrentPurchases_LastUnitInStock_AllowsOnlyOneOrderAndPreventsOversell()
    {
        var tag = Guid.NewGuid().ToString("N")[..8];
        var (u1, a1) = await _fx.SeedCustomerAsync($"conc1_{tag}");
        var (u2, a2) = await _fx.SeedCustomerAsync($"conc2_{tag}");
        var product = await _fx.SeedProductAsync($"conc_{tag}", stock: 1, price: 3000m);

        await using (var setupDb = _fx.CreateDbContext())
        {
            var cart = new CartService(setupDb);
            await cart.AddItemAsync(u1.Id, product.Id, null, 1);
            await cart.AddItemAsync(u2.Id, product.Id, null, 1);
        }

        async Task<OrderResult> PlaceAsync(string uid, int addrId)
        {
            await using var db = _fx.CreateDbContext();
            return await CreateOrderService(db).CreateAsync(uid, new CreateOrderRequest
            {
                AddressId = addrId,
                PaymentMethod = PaymentProviders.CashOnDelivery
            });
        }

        var results = await Task.WhenAll(PlaceAsync(u1.Id, a1.Id), PlaceAsync(u2.Id, a2.Id));
        var succeeded = results.Count(r => r.Error is null);
        var conflicted = results.Count(r => r.StatusCode == 409);

        Assert.Equal(1, succeeded);
        Assert.Equal(1, conflicted);

        await using var verifyDb = _fx.CreateDbContext();
        var p = await verifyDb.Products.AsNoTracking().FirstAsync(x => x.Id == product.Id);
        Assert.Equal(1, p.StockQuantity);
        Assert.Equal(1, p.ReservedQuantity);
    }

    [Fact]
    public async Task DuplicateIdempotencyKey_ReturnsSameOrderWithoutDoubleReserving()
    {
        var tag = Guid.NewGuid().ToString("N")[..8];
        var (user, addr) = await _fx.SeedCustomerAsync($"idem_{tag}");
        var product = await _fx.SeedProductAsync($"idem_{tag}", stock: 5, price: 1000m);

        await using var db = _fx.CreateDbContext();
        var cart = new CartService(db);
        await cart.AddItemAsync(user.Id, product.Id, null, 2);

        var orders = CreateOrderService(db);
        var key = $"key-{tag}";

        var r1 = await orders.CreateAsync(user.Id, new CreateOrderRequest { AddressId = addr.Id, PaymentMethod = PaymentProviders.CashOnDelivery }, key);
        var r2 = await orders.CreateAsync(user.Id, new CreateOrderRequest { AddressId = addr.Id, PaymentMethod = PaymentProviders.CashOnDelivery }, key);

        Assert.Null(r1.Error);
        Assert.Null(r2.Error);
        Assert.Equal(r1.Order!.Id, r2.Order!.Id);
        Assert.Equal(r1.Order.OrderNumber, r2.Order.OrderNumber);

        var p = await db.Products.AsNoTracking().FirstAsync(x => x.Id == product.Id);
        Assert.Equal(2, p.ReservedQuantity);
    }

    [Fact]
    public async Task GuestCheckout_TracksAndCancelsWithValidToken_ReleasesInventory()
    {
        var tag = Guid.NewGuid().ToString("N")[..8];
        var product = await _fx.SeedProductAsync($"guest_{tag}", stock: 4, price: 900m);

        await using var db = _fx.CreateDbContext();
        var orders = CreateOrderService(db);

        var created = await orders.CreateGuestAsync(new CreateGuestOrderRequest
        {
            GuestEmail = $"guest_{tag}@example.com",
            RecipientName = "Guest Buyer",
            PhoneNumber = "01099887766",
            City = "Giza",
            Street = "Dokki St",
            PaymentMethod = PaymentProviders.CashOnDelivery,
            Items = new List<GuestOrderItemRequest> { new() { ProductId = product.Id, Quantity = 2 } }
        });

        Assert.Null(created.Error);
        Assert.False(string.IsNullOrWhiteSpace(created.Order!.GuestAccessToken));

        var wrongTrack = await orders.TrackGuestOrderAsync(created.Order.OrderNumber, "invalid-token");
        Assert.Null(wrongTrack);

        var validTrack = await orders.TrackGuestOrderAsync(created.Order.OrderNumber, created.Order.GuestAccessToken!);
        Assert.NotNull(validTrack);
        Assert.Equal(created.Order.OrderNumber, validTrack!.OrderNumber);

        var cancelled = await orders.CancelGuestOrderAsync(created.Order.OrderNumber, created.Order.GuestAccessToken!, "Changed mind");
        Assert.Null(cancelled.Error);
        Assert.Equal(OrderStatuses.Cancelled, cancelled.Order!.Status);

        var p = await db.Products.AsNoTracking().FirstAsync(x => x.Id == product.Id);
        Assert.Equal(0, p.ReservedQuantity);
    }
}
