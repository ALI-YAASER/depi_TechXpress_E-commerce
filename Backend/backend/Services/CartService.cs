using backend.Data;
using backend.DTOs.Cart;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public record CartResult(CartDto? Cart, int StatusCode, string? Error)
{
    public static CartResult Ok(CartDto cart) => new(cart, StatusCodes.Status200OK, null);
    public static CartResult Fail(int status, string error) => new(null, status, error);
}

public class CartService
{
    public const int MaxQuantityPerItem = 10;

    private readonly TechXpressDbContext _db;
    public CartService(TechXpressDbContext db) => _db = db;

    public async Task<CartDto> GetCartAsync(string userId)
    {
        var rows = await _db.CartItems.AsNoTracking()
            .Where(ci => ci.Cart.UserId == userId)
            .OrderBy(ci => ci.Id)
            .Select(ci => new
            {
                ci.Id,
                ci.ProductId,
                ci.ProductVariantId,
                ci.Quantity,
                ci.Product.Name,
                ci.Product.Slug,
                ProductSku = ci.Product.Sku,
                ProductPrice = ci.Product.Price,
                ProductDiscountPrice = ci.Product.DiscountPrice,
                ProductAvailable = ci.Product.StockQuantity - ci.Product.ReservedQuantity,
                ProductActive = ci.Product.IsActive,
                VariantName = ci.ProductVariant != null ? ci.ProductVariant.Name : null,
                VariantSku = ci.ProductVariant != null ? ci.ProductVariant.Sku : null,
                VariantPrice = ci.ProductVariant != null ? (decimal?)ci.ProductVariant.Price : null,
                VariantDiscount = ci.ProductVariant != null ? ci.ProductVariant.DiscountPrice : null,
                VariantAvailable = ci.ProductVariant != null ? (int?)(ci.ProductVariant.StockQuantity - ci.ProductVariant.ReservedQuantity) : null,
                VariantActive = ci.ProductVariant != null ? (bool?)ci.ProductVariant.IsActive : null,
                Image = ci.Product.ProductImages
                    .OrderByDescending(i => i.IsPrimary).ThenBy(i => i.SortOrder)
                    .Select(i => i.ImageUrl).FirstOrDefault()
            })
            .ToListAsync();

        var items = rows.Select(r =>
        {
            var isVariant = r.ProductVariantId.HasValue;
            var origPrice = isVariant ? (r.VariantPrice ?? r.ProductPrice) : r.ProductPrice;
            var discPrice = isVariant ? r.VariantDiscount : r.ProductDiscountPrice;
            var unit = discPrice ?? origPrice;
            var avail = Math.Max(0, isVariant ? (r.VariantAvailable ?? 0) : r.ProductAvailable);
            var active = r.ProductActive && (!isVariant || (r.VariantActive ?? false));
            var sku = isVariant ? (r.VariantSku ?? r.ProductSku) : r.ProductSku;

            string? issue = null;
            if (!active) issue = "This product is no longer available.";
            else if (avail <= 0) issue = "Out of stock.";
            else if (r.Quantity > avail) issue = $"Only {avail} left in stock.";

            return new CartItemDto(
                r.Id, r.ProductId, r.Name, r.Slug, sku, r.Image,
                origPrice, unit, r.Quantity, unit * r.Quantity,
                avail, active && avail > 0, issue,
                r.ProductVariantId, r.VariantName);
        }).ToList();

        return new CartDto(
            items,
            items.Sum(i => i.Quantity),
            items.Where(i => i.IsAvailable).Sum(i => i.LineTotal),
            items.Any(i => i.Issue is not null));
    }

    public async Task<CartResult> AddItemAsync(string userId, int productId, int? productVariantId, int quantity)
    {
        var stockCheck = await GetAvailableStockAsync(productId, productVariantId);
        if (!stockCheck.Found)
            return CartResult.Fail(StatusCodes.Status404NotFound, stockCheck.Error ?? "Product not found.");
        if (stockCheck.Available <= 0)
            return CartResult.Fail(StatusCodes.Status409Conflict, "Product is out of stock.");

        var cart = await GetOrCreateCartAsync(userId);
        var item = cart.CartItems.FirstOrDefault(ci => ci.ProductId == productId && ci.ProductVariantId == productVariantId);

        var newQuantity = (item?.Quantity ?? 0) + quantity;
        if (newQuantity > MaxQuantityPerItem)
            return CartResult.Fail(StatusCodes.Status409Conflict, $"You can order at most {MaxQuantityPerItem} of the same product.");
        if (newQuantity > stockCheck.Available)
            return CartResult.Fail(StatusCodes.Status409Conflict, $"Only {stockCheck.Available} left in stock.");

        if (item is null)
            cart.CartItems.Add(new CartItem { ProductId = productId, ProductVariantId = productVariantId, Quantity = newQuantity });
        else
            item.Quantity = newQuantity;

        cart.UpdatedAt = DateTime.UtcNow;

        try { await _db.SaveChangesAsync(); }
        catch (DbUpdateException)
        {
            return CartResult.Fail(StatusCodes.Status409Conflict, "The cart was changed at the same time. Please try again.");
        }
        return CartResult.Ok(await GetCartAsync(userId));
    }

    public async Task<CartResult> MergeItemsAsync(string userId, List<CartMergeItem> guestItems)
    {
        if (guestItems.Count == 0)
            return CartResult.Ok(await GetCartAsync(userId));

        var cart = await GetOrCreateCartAsync(userId);
        foreach (var gi in guestItems.Take(50))
        {
            if (gi.Quantity <= 0) continue;
            var stockCheck = await GetAvailableStockAsync(gi.ProductId, gi.ProductVariantId);
            if (!stockCheck.Found || stockCheck.Available <= 0) continue;

            var existing = cart.CartItems.FirstOrDefault(ci => ci.ProductId == gi.ProductId && ci.ProductVariantId == gi.ProductVariantId);
            var desired = Math.Min(MaxQuantityPerItem, Math.Min(stockCheck.Available, (existing?.Quantity ?? 0) + gi.Quantity));
            if (desired <= 0) continue;

            if (existing is null)
                cart.CartItems.Add(new CartItem { ProductId = gi.ProductId, ProductVariantId = gi.ProductVariantId, Quantity = desired });
            else
                existing.Quantity = desired;
        }
        cart.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return CartResult.Ok(await GetCartAsync(userId));
    }

    public async Task<CartResult> UpdateQuantityAsync(string userId, int itemId, int quantity)
    {
        var item = await _db.CartItems.Include(ci => ci.Cart).Include(ci => ci.Product).Include(ci => ci.ProductVariant)
            .FirstOrDefaultAsync(ci => ci.Id == itemId && ci.Cart.UserId == userId);
        if (item is null) return CartResult.Fail(StatusCodes.Status404NotFound, "Cart item not found.");

        var active = item.Product.IsActive && (item.ProductVariant is null || item.ProductVariant.IsActive);
        var avail = item.ProductVariant is not null
            ? item.ProductVariant.StockQuantity - item.ProductVariant.ReservedQuantity
            : item.Product.StockQuantity - item.Product.ReservedQuantity;

        if (!active || avail <= 0)
            return CartResult.Fail(StatusCodes.Status409Conflict, "This product is not available.");
        if (quantity > MaxQuantityPerItem)
            return CartResult.Fail(StatusCodes.Status409Conflict, $"You can order at most {MaxQuantityPerItem} of the same product.");
        if (quantity > avail)
            return CartResult.Fail(StatusCodes.Status409Conflict, $"Only {avail} left in stock.");

        item.Quantity = quantity;
        item.Cart.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return CartResult.Ok(await GetCartAsync(userId));
    }

    public async Task<CartResult> RemoveItemAsync(string userId, int itemId)
    {
        var item = await _db.CartItems.Include(ci => ci.Cart)
            .FirstOrDefaultAsync(ci => ci.Id == itemId && ci.Cart.UserId == userId);
        if (item is null) return CartResult.Fail(StatusCodes.Status404NotFound, "Cart item not found.");

        item.Cart.UpdatedAt = DateTime.UtcNow;
        _db.CartItems.Remove(item);
        await _db.SaveChangesAsync();
        return CartResult.Ok(await GetCartAsync(userId));
    }

    public async Task ClearAsync(string userId)
    {
        var items = await _db.CartItems.Where(ci => ci.Cart.UserId == userId).ToListAsync();
        if (items.Count == 0) return;
        _db.CartItems.RemoveRange(items);
        await _db.SaveChangesAsync();
    }

    private async Task<(bool Found, int Available, string? Error)> GetAvailableStockAsync(int productId, int? variantId)
    {
        var product = await _db.Products.AsNoTracking()
            .Where(p => p.Id == productId)
            .Select(p => new { p.IsActive, Available = p.StockQuantity - p.ReservedQuantity })
            .FirstOrDefaultAsync();
        if (product is null || !product.IsActive)
            return (false, 0, "Product not found.");

        if (variantId.HasValue)
        {
            var variant = await _db.ProductVariants.AsNoTracking()
                .Where(v => v.Id == variantId.Value && v.ProductId == productId)
                .Select(v => new { v.IsActive, Available = v.StockQuantity - v.ReservedQuantity })
                .FirstOrDefaultAsync();
            if (variant is null || !variant.IsActive)
                return (false, 0, "Product variant not found.");
            return (true, Math.Max(0, variant.Available), null);
        }

        return (true, Math.Max(0, product.Available), null);
    }

    private async Task<Cart> GetOrCreateCartAsync(string userId)
    {
        var cart = await _db.Carts.Include(c => c.CartItems)
            .Where(c => c.UserId == userId).OrderBy(c => c.Id).FirstOrDefaultAsync();
        if (cart is not null) return cart;

        cart = new Cart { UserId = userId, CreatedAt = DateTime.UtcNow };
        _db.Carts.Add(cart);
        await _db.SaveChangesAsync();
        return cart;
    }
}
