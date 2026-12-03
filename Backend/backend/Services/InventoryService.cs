using backend.Data;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public class InventoryService
{
    private readonly TechXpressDbContext _db;

    public InventoryService(TechXpressDbContext db) => _db = db;

    /// <summary>
    /// Atomically reserves stock for an order line inside an active transaction.
    /// Returns false if insufficient available stock (StockQuantity - ReservedQuantity < quantity).
    /// </summary>
    public async Task<bool> ReserveAsync(
        int productId,
        int? variantId,
        int quantity,
        string referenceType,
        string referenceId,
        string? actorUserId)
    {
        if (quantity <= 0) return false;
        DateTime? now = DateTime.UtcNow;

        if (variantId is int vid)
        {
            var variantAffected = await _db.ProductVariants
                .Where(v => v.Id == vid && v.ProductId == productId && v.IsActive && (v.StockQuantity - v.ReservedQuantity) >= quantity)
                .ExecuteUpdateAsync(s => s.SetProperty(v => v.ReservedQuantity, v => v.ReservedQuantity + quantity));

            if (variantAffected == 0) return false;
        }

        var productAffected = await _db.Products
            .Where(p => p.Id == productId && p.IsActive && (p.StockQuantity - p.ReservedQuantity) >= quantity)
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.ReservedQuantity, p => p.ReservedQuantity + quantity)
                .SetProperty(p => p.UpdatedAt, now));

        if (productAffected == 0) return false;

        var balances = await GetBalancesAsync(productId, variantId);
        _db.InventoryMovements.Add(new InventoryMovement
        {
            ProductId = productId,
            ProductVariantId = variantId,
            DeltaOnHand = 0,
            DeltaReserved = quantity,
            BalanceOnHand = balances.OnHand,
            BalanceReserved = balances.Reserved,
            MovementType = "Reserve",
            ReferenceType = referenceType,
            ReferenceId = referenceId,
            ActorUserId = actorUserId,
            CreatedAt = now.Value
        });

        return true;
    }

    /// <summary>
    /// Releases previously reserved stock when a pre-shipment order is cancelled or fails.
    /// </summary>
    public async Task ReleaseReservationAsync(
        int productId,
        int? variantId,
        int quantity,
        string referenceType,
        string referenceId,
        string? actorUserId,
        string? reason = null)
    {
        if (quantity <= 0) return;
        DateTime? now = DateTime.UtcNow;

        if (variantId is int vid)
        {
            await _db.ProductVariants
                .Where(v => v.Id == vid && v.ProductId == productId)
                .ExecuteUpdateAsync(s => s.SetProperty(
                    v => v.ReservedQuantity,
                    v => v.ReservedQuantity >= quantity ? v.ReservedQuantity - quantity : 0));
        }

        await _db.Products
            .Where(p => p.Id == productId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.ReservedQuantity, p => p.ReservedQuantity >= quantity ? p.ReservedQuantity - quantity : 0)
                .SetProperty(p => p.UpdatedAt, now));

        var balances = await GetBalancesAsync(productId, variantId);
        _db.InventoryMovements.Add(new InventoryMovement
        {
            ProductId = productId,
            ProductVariantId = variantId,
            DeltaOnHand = 0,
            DeltaReserved = -quantity,
            BalanceOnHand = balances.OnHand,
            BalanceReserved = balances.Reserved,
            MovementType = "Release",
            ReferenceType = referenceType,
            ReferenceId = referenceId,
            Reason = reason,
            ActorUserId = actorUserId,
            CreatedAt = now.Value
        });
    }

    /// <summary>
    /// Deducts both StockQuantity and ReservedQuantity when an order transitions to Shipped.
    /// </summary>
    public async Task DeductOnShipmentAsync(
        int productId,
        int? variantId,
        int quantity,
        string referenceId,
        string? actorUserId)
    {
        if (quantity <= 0) return;
        DateTime? now = DateTime.UtcNow;

        if (variantId is int vid)
        {
            await _db.ProductVariants
                .Where(v => v.Id == vid && v.ProductId == productId)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(v => v.StockQuantity, v => v.StockQuantity >= quantity ? v.StockQuantity - quantity : 0)
                    .SetProperty(v => v.ReservedQuantity, v => v.ReservedQuantity >= quantity ? v.ReservedQuantity - quantity : 0));
        }

        await _db.Products
            .Where(p => p.Id == productId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.StockQuantity, p => p.StockQuantity >= quantity ? p.StockQuantity - quantity : 0)
                .SetProperty(p => p.ReservedQuantity, p => p.ReservedQuantity >= quantity ? p.ReservedQuantity - quantity : 0)
                .SetProperty(p => p.UpdatedAt, now));

        var balances = await GetBalancesAsync(productId, variantId);
        _db.InventoryMovements.Add(new InventoryMovement
        {
            ProductId = productId,
            ProductVariantId = variantId,
            DeltaOnHand = -quantity,
            DeltaReserved = -quantity,
            BalanceOnHand = balances.OnHand,
            BalanceReserved = balances.Reserved,
            MovementType = "SaleDeduction",
            ReferenceType = "Order",
            ReferenceId = referenceId,
            ActorUserId = actorUserId,
            CreatedAt = now.Value
        });
    }

    /// <summary>
    /// Restocks returned items back into physical StockQuantity.
    /// </summary>
    public async Task RestockReturnAsync(
        int productId,
        int? variantId,
        int quantity,
        string rmaNumber,
        string? actorUserId,
        string? reason = null)
    {
        if (quantity <= 0) return;
        DateTime? now = DateTime.UtcNow;

        if (variantId is int vid)
        {
            await _db.ProductVariants
                .Where(v => v.Id == vid && v.ProductId == productId)
                .ExecuteUpdateAsync(s => s.SetProperty(v => v.StockQuantity, v => v.StockQuantity + quantity));
        }

        await _db.Products
            .Where(p => p.Id == productId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.StockQuantity, p => p.StockQuantity + quantity)
                .SetProperty(p => p.UpdatedAt, now));

        var balances = await GetBalancesAsync(productId, variantId);
        _db.InventoryMovements.Add(new InventoryMovement
        {
            ProductId = productId,
            ProductVariantId = variantId,
            DeltaOnHand = quantity,
            DeltaReserved = 0,
            BalanceOnHand = balances.OnHand,
            BalanceReserved = balances.Reserved,
            MovementType = "Restock",
            ReferenceType = "ReturnRequest",
            ReferenceId = rmaNumber,
            Reason = reason,
            ActorUserId = actorUserId,
            CreatedAt = now.Value
        });
    }

    public async Task RecordManualAdjustmentAsync(
        int productId,
        int? variantId,
        int deltaOnHand,
        int newOnHand,
        int reserved,
        string? actorUserId,
        string? reason)
    {
        _db.InventoryMovements.Add(new InventoryMovement
        {
            ProductId = productId,
            ProductVariantId = variantId,
            DeltaOnHand = deltaOnHand,
            DeltaReserved = 0,
            BalanceOnHand = newOnHand,
            BalanceReserved = reserved,
            MovementType = "AdminAdjustment",
            ReferenceType = "Manual",
            ReferenceId = productId.ToString(),
            Reason = reason,
            ActorUserId = actorUserId,
            CreatedAt = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();
    }

    private async Task<(int OnHand, int Reserved)> GetBalancesAsync(int productId, int? variantId)
    {
        if (variantId is int vid)
        {
            var v = await _db.ProductVariants.AsNoTracking()
                .Where(x => x.Id == vid)
                .Select(x => new { x.StockQuantity, x.ReservedQuantity })
                .FirstOrDefaultAsync();
            if (v is not null) return (v.StockQuantity, v.ReservedQuantity);
        }

        var p = await _db.Products.AsNoTracking()
            .Where(x => x.Id == productId)
            .Select(x => new { x.StockQuantity, x.ReservedQuantity })
            .FirstOrDefaultAsync();
        return p is null ? (0, 0) : (p.StockQuantity, p.ReservedQuantity);
    }
}
