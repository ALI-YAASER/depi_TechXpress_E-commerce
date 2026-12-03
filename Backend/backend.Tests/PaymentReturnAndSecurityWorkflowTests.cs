using System.Security.Claims;
using backend.Controllers;
using backend.DTOs.Orders;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;

namespace backend.Tests;

internal sealed class FakeHostEnv : IHostEnvironment
{
    public string EnvironmentName { get; set; } = Environments.Production;
    public string ApplicationName { get; set; } = "backend";
    public string ContentRootPath { get; set; } = ".";
    public IFileProvider ContentRootFileProvider { get; set; } = null!;
}

[Collection("SqlServerIntegration")]
public class PaymentReturnAndSecurityWorkflowTests
{
    private readonly TestDatabaseFixture _fx;
    public PaymentReturnAndSecurityWorkflowTests(TestDatabaseFixture fx) => _fx = fx;

    private static ClaimsPrincipal MakeUserPrincipal(string userId, params string[] roles)
    {
        var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, userId) };
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Test"));
    }

    [Fact]
    public void RbacPermissionMatrix_EnforcesLeastPrivilegeAcrossRoles()
    {
        var inventoryMgr = MakeUserPrincipal("u1", Roles.InventoryManager);
        Assert.True(Permissions.UserHasPermission(inventoryMgr, Permissions.InventoryManage));
        Assert.False(Permissions.UserHasPermission(inventoryMgr, Permissions.FinanceRefund));
        Assert.False(Permissions.UserHasPermission(inventoryMgr, Permissions.StaffManage));

        var financeMgr = MakeUserPrincipal("u2", Roles.FinanceManager);
        Assert.True(Permissions.UserHasPermission(financeMgr, Permissions.FinanceView));
        Assert.True(Permissions.UserHasPermission(financeMgr, Permissions.FinanceRefund));
        Assert.False(Permissions.UserHasPermission(financeMgr, Permissions.ProductsManage));

        var customer = MakeUserPrincipal("u3", Roles.Customer);
        foreach (var perm in Permissions.All)
        {
            Assert.False(Permissions.UserHasPermission(customer, perm));
        }

        var superAdmin = MakeUserPrincipal("u4", Roles.SuperAdmin);
        foreach (var perm in Permissions.All)
        {
            Assert.True(Permissions.UserHasPermission(superAdmin, perm));
        }
    }

    [Fact]
    public async Task CustomerIsolation_PreventsIDORAccessToOrdersAndReturns()
    {
        var tag = Guid.NewGuid().ToString("N")[..8];
        var (owner, addr) = await _fx.SeedCustomerAsync($"own_{tag}");
        var (attacker, _) = await _fx.SeedCustomerAsync($"att_{tag}");
        var product = await _fx.SeedProductAsync($"idor_{tag}", stock: 3, price: 800m);

        await using var db = _fx.CreateDbContext();
        await new CartService(db).AddItemAsync(owner.Id, product.Id, null, 1);

        var orderSvc = new OrderService(db, _fx.Config, new InventoryService(db), new NotificationService(db, NullLogger<NotificationService>.Instance));
        var created = await orderSvc.CreateAsync(owner.Id, new CreateOrderRequest { AddressId = addr.Id, PaymentMethod = PaymentProviders.CashOnDelivery });
        Assert.Null(created.Error);

        var stolenRead = await orderSvc.GetForUserAsync(attacker.Id, created.Order!.Id);
        Assert.Null(stolenRead);

        var stolenCancel = await orderSvc.CancelAsync(attacker.Id, created.Order.Id, "IDOR attempt");
        Assert.Equal(404, stolenCancel.StatusCode);
    }

    [Fact]
    public async Task ReturnAndRefundWorkflow_ValidatesQuantitiesRestocksAndPreventsOverRefund()
    {
        var tag = Guid.NewGuid().ToString("N")[..8];
        var (user, addr) = await _fx.SeedCustomerAsync($"ret_{tag}");
        var product = await _fx.SeedProductAsync($"ret_{tag}", stock: 5, price: 1000m);

        await using var db = _fx.CreateDbContext();
        var inv = new InventoryService(db);
        var notif = new NotificationService(db, NullLogger<NotificationService>.Instance);
        var orderSvc = new OrderService(db, _fx.Config, inv, notif);

        await new CartService(db).AddItemAsync(user.Id, product.Id, null, 2);
        var created = await orderSvc.CreateAsync(user.Id, new CreateOrderRequest { AddressId = addr.Id, PaymentMethod = PaymentProviders.CashOnDelivery });
        await orderSvc.ChangeStatusAsync(created.Order!.Id, OrderStatuses.Shipped, user.Id, true, "Ship");
        var delivered = await orderSvc.ChangeStatusAsync(created.Order.Id, OrderStatuses.Delivered, user.Id, true, "Delivered");
        var orderItemId = delivered.Order!.Items[0].OrderItemId;
        var totalPaid = delivered.Order.TotalAmount;

        await using var retDb = _fx.CreateDbContext();
        var returnsCtrl = new ReturnsController(retDb, new InventoryService(retDb), new NotificationService(retDb, NullLogger<NotificationService>.Instance), new AuditLogService(retDb))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = MakeUserPrincipal(user.Id, Roles.Customer) } }
        };

        // Attempt returning more than bought (3 > 2)
        var overReturn = await returnsCtrl.Create(new CreateReturnRequestDto
        {
            OrderId = delivered.Order.Id,
            Type = "Return",
            Reason = "Defective",
            Items = new() { new CreateReturnItemInput { OrderItemId = orderItemId, Quantity = 3 } }
        });
        Assert.IsType<ConflictObjectResult>(overReturn);

        // Valid return for 1 item
        var validReturn = await returnsCtrl.Create(new CreateReturnRequestDto
        {
            OrderId = delivered.Order.Id,
            Type = "Return",
            Reason = "Not needed",
            Items = new() { new CreateReturnItemInput { OrderItemId = orderItemId, Quantity = 1 } }
        });
        var createdRma = Assert.IsType<ObjectResult>(validReturn);
        Assert.Equal(201, createdRma.StatusCode);
        var rmaDto = Assert.IsType<ReturnRequestDto>(createdRma.Value);

        // Admin approves & receives items -> stock increases by +1 (from 3 back to 4)
        await using var adminDb = _fx.CreateDbContext();
        var adminReturnsCtrl = new ReturnsController(adminDb, new InventoryService(adminDb), new NotificationService(adminDb, NullLogger<NotificationService>.Instance), new AuditLogService(adminDb))
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = MakeUserPrincipal("admin-id", Roles.OperationsManager) } }
        };
        await adminReturnsCtrl.UpdateStatus(rmaDto.Id, new UpdateReturnStatusRequest { Status = "Approved" });
        await adminReturnsCtrl.UpdateStatus(rmaDto.Id, new UpdateReturnStatusRequest { Status = "ItemReceived", RestockItems = true });

        var pAfterRestock = await adminDb.Products.AsNoTracking().FirstAsync(p => p.Id == product.Id);
        Assert.Equal(4, pAfterRestock.StockQuantity);

        // Finance issues partial refund then verifies over-refund is blocked
        await using var finDb = _fx.CreateDbContext();
        var refundSvc = new RefundService(finDb, _fx.Config, new NotificationService(finDb, NullLogger<NotificationService>.Instance), NullLogger<RefundService>.Instance);
        var overRefund = await refundSvc.IssueRefundAsync(delivered.Order.Id, totalPaid + 100m, "Too much", "fin-id");
        Assert.Equal(409, overRefund.StatusCode);

        var partial = await refundSvc.IssueRefundAsync(delivered.Order.Id, 500m, "Partial return", "fin-id", returnRequestId: rmaDto.Id);
        Assert.Null(partial.Error);

        var ordAfterPartial = await finDb.Orders.AsNoTracking().FirstAsync(o => o.Id == delivered.Order.Id);
        Assert.Equal(PaymentStatuses.PartiallyRefunded, ordAfterPartial.PaymentStatus);
    }

    [Fact]
    public async Task StripeWebhook_RejectsUnsignedRequests_InProductionMode()
    {
        await using var db = _fx.CreateDbContext();
        var stripe = new StripeService(
            db, _fx.Config, new FakeHostEnv(), NullLogger<StripeService>.Instance,
            new InventoryService(db), new NotificationService(db, NullLogger<NotificationService>.Instance));

        var result = await stripe.HandleWebhookAsync("{\"id\":\"evt_fake\"}", "invalid-signature");
        Assert.Equal(400, result.StatusCode);
        Assert.NotNull(result.Error);
    }
}
