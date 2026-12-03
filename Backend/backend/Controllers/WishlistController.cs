using System.Security.Claims;
using backend.Data;
using backend.DTOs.Products;
using backend.Helpers;
using backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

[ApiController]
[Authorize]
[Route("api/wishlist")]
public class WishlistController : ControllerBase
{
    private readonly TechXpressDbContext _db;
    public WishlistController(TechXpressDbContext db) => _db = db;

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpGet]
    public async Task<ActionResult<List<ProductListItemDto>>> List()
    {
        var items = await _db.WishlistItems.AsNoTracking()
            .Where(w => w.UserId == UserId && w.Product.IsActive)
            .OrderByDescending(w => w.CreatedAt)
            .Select(w => new ProductListItemDto(
                w.Product.Id, w.Product.Name, w.Product.Slug, w.Product.Sku,
                w.Product.Price, w.Product.DiscountPrice, w.Product.DiscountPrice ?? w.Product.Price,
                w.Product.StockQuantity, (w.Product.StockQuantity - w.Product.ReservedQuantity) > 0,
                w.Product.BrandId, w.Product.Brand.Name, w.Product.CategoryId, w.Product.Category.Name,
                w.Product.ProductImages.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.SortOrder)
                    .Select(i => i.ImageUrl).FirstOrDefault(),
                0,
                w.Product.WarrantyMonths,
                w.Product.Condition,
                w.Product.AverageRating,
                w.Product.ReviewCount,
                w.Product.IsFeatured,
                w.Product.ReservedQuantity,
                w.Product.StockQuantity > w.Product.ReservedQuantity ? w.Product.StockQuantity - w.Product.ReservedQuantity : 0,
                w.Product.IsActive))
            .ToListAsync();

        return Ok(items);
    }

    [HttpPost("{productId:int}")]
    public async Task<IActionResult> Add(int productId)
    {
        var exists = await _db.Products.AnyAsync(p => p.Id == productId && p.IsActive);
        if (!exists) return NotFound(ApiResponse.Fail("Product not found."));

        var already = await _db.WishlistItems.AnyAsync(w => w.UserId == UserId && w.ProductId == productId);
        if (!already)
        {
            _db.WishlistItems.Add(new WishlistItem { UserId = UserId, ProductId = productId, CreatedAt = DateTime.UtcNow });
            await _db.SaveChangesAsync();
        }
        return Ok(new ApiResponse { Success = true, Message = "Added to wishlist." });
    }

    [HttpDelete("{productId:int}")]
    public async Task<IActionResult> Remove(int productId)
    {
        var item = await _db.WishlistItems.FirstOrDefaultAsync(w => w.UserId == UserId && w.ProductId == productId);
        if (item is not null)
        {
            _db.WishlistItems.Remove(item);
            await _db.SaveChangesAsync();
        }
        return NoContent();
    }

    [HttpPost("merge")]
    public async Task<ActionResult<List<ProductListItemDto>>> Merge([FromBody] WishlistMergeRequest req)
    {
        if (req.ProductIds is null || req.ProductIds.Count == 0)
            return await List();

        var existingList = await _db.WishlistItems.Where(w => w.UserId == UserId).Select(w => w.ProductId).ToListAsync();
        var existing = existingList.ToHashSet();
        var validIds = await _db.Products
            .Where(p => req.ProductIds.Contains(p.Id) && p.IsActive && !existing.Contains(p.Id))
            .Select(p => p.Id)
            .ToListAsync();

        foreach (var pid in validIds.Distinct().Take(50))
        {
            _db.WishlistItems.Add(new WishlistItem { UserId = UserId, ProductId = pid, CreatedAt = DateTime.UtcNow });
        }
        await _db.SaveChangesAsync();
        return await List();
    }
}

public class WishlistMergeRequest
{
    public List<int> ProductIds { get; set; } = new();
}
