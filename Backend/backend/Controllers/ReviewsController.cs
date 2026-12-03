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

public class UpsertReviewRequest
{
    [Range(1, int.MaxValue)] public int ProductId { get; set; }
    [Range(1, 5)] public int Rating { get; set; }
    [MaxLength(150)] public string? Title { get; set; }
    [Required, MinLength(5), MaxLength(2000)] public string Comment { get; set; } = string.Empty;
}

public class ModerateReviewRequest
{
    [Required] public string Status { get; set; } = "Approved"; // Approved | Rejected | Pending
}

public record ProductReviewDto(
    int Id, int ProductId, string ProductName, string AuthorName,
    int Rating, string? Title, string Comment,
    bool IsVerifiedPurchase, string Status, DateTime CreatedAt);

[ApiController]
[Route("api/reviews")]
public class ReviewsController : ControllerBase
{
    private readonly TechXpressDbContext _db;
    private readonly AuditLogService _audit;

    public ReviewsController(TechXpressDbContext db, AuditLogService audit)
    {
        _db = db;
        _audit = audit;
    }

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [AllowAnonymous]
    [HttpGet("product/{productId:int}")]
    public async Task<IActionResult> ForProduct(int productId, [FromQuery] PaginationParams page)
    {
        var q = _db.ProductReviews.AsNoTracking()
            .Where(r => r.ProductId == productId && r.Status == "Approved");

        var total = await q.CountAsync();
        var items = await q.OrderByDescending(r => r.IsVerifiedPurchase).ThenByDescending(r => r.CreatedAt)
            .Skip((page.Page - 1) * page.PageSize).Take(page.PageSize)
            .Select(r => new ProductReviewDto(
                r.Id, r.ProductId, r.Product.Name, r.User.FullName,
                r.Rating, r.Title, r.Comment, r.IsVerifiedPurchase, r.Status, r.CreatedAt))
            .ToListAsync();

        var dist = await q.GroupBy(r => r.Rating)
            .Select(g => new { Rating = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Rating, x => x.Count);

        return Ok(new
        {
            items,
            page = page.Page,
            pageSize = page.PageSize,
            totalCount = total,
            distribution = dist
        });
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateOrUpdate(UpsertReviewRequest req)
    {
        if (!await _db.Products.AnyAsync(p => p.Id == req.ProductId && p.IsActive))
            return NotFound(ApiResponse.Fail("Product not found."));

        // Verify purchase from delivered or shipped orders belonging to the customer
        var verifiedOrderId = await _db.Orders.AsNoTracking()
            .Where(o => o.UserId == UserId &&
                        (o.Status == OrderStatuses.Delivered || o.Status == OrderStatuses.Shipped || o.Status == OrderStatuses.OutForDelivery) &&
                        o.OrderItems.Any(i => i.ProductId == req.ProductId))
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => (int?)o.Id)
            .FirstOrDefaultAsync();

        var existing = await _db.ProductReviews
            .FirstOrDefaultAsync(r => r.ProductId == req.ProductId && r.UserId == UserId);

        if (existing is null)
        {
            existing = new ProductReview
            {
                ProductId = req.ProductId,
                UserId = UserId,
                OrderId = verifiedOrderId,
                Rating = req.Rating,
                Title = req.Title?.Trim(),
                Comment = req.Comment.Trim(),
                IsVerifiedPurchase = verifiedOrderId.HasValue,
                Status = "Approved",
                CreatedAt = DateTime.UtcNow
            };
            _db.ProductReviews.Add(existing);
        }
        else
        {
            existing.Rating = req.Rating;
            existing.Title = req.Title?.Trim();
            existing.Comment = req.Comment.Trim();
            existing.OrderId ??= verifiedOrderId;
            existing.IsVerifiedPurchase = existing.IsVerifiedPurchase || verifiedOrderId.HasValue;
            existing.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();
        await RecalculateProductRatingAsync(req.ProductId);

        var dto = await _db.ProductReviews.AsNoTracking()
            .Where(r => r.Id == existing.Id)
            .Select(r => new ProductReviewDto(
                r.Id, r.ProductId, r.Product.Name, r.User.FullName,
                r.Rating, r.Title, r.Comment, r.IsVerifiedPurchase, r.Status, r.CreatedAt))
            .FirstAsync();
        return Ok(dto);
    }

    [Authorize(Policy = Permissions.ContentManage)]
    [HttpGet("admin")]
    public async Task<ActionResult<PagedResult<ProductReviewDto>>> AdminList([FromQuery] PaginationParams page, [FromQuery] string? status = null)
    {
        var q = _db.ProductReviews.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(r => r.Status == status.Trim());

        var total = await q.CountAsync();
        var items = await q.OrderByDescending(r => r.CreatedAt)
            .Skip((page.Page - 1) * page.PageSize).Take(page.PageSize)
            .Select(r => new ProductReviewDto(
                r.Id, r.ProductId, r.Product.Name, r.User.FullName,
                r.Rating, r.Title, r.Comment, r.IsVerifiedPurchase, r.Status, r.CreatedAt))
            .ToListAsync();

        return Ok(new PagedResult<ProductReviewDto> { Items = items, Page = page.Page, PageSize = page.PageSize, TotalCount = total });
    }

    [Authorize(Policy = Permissions.ContentManage)]
    [HttpPatch("{id:int}/moderate")]
    public async Task<IActionResult> Moderate(int id, ModerateReviewRequest req)
    {
        if (req.Status is not ("Approved" or "Rejected" or "Pending"))
            return BadRequest(ApiResponse.Fail("Status must be Approved, Rejected, or Pending."));

        var review = await _db.ProductReviews.FirstOrDefaultAsync(r => r.Id == id);
        if (review is null) return NotFound(ApiResponse.Fail("Review not found."));

        var prev = review.Status;
        review.Status = req.Status;
        review.ModeratedByUserId = UserId;
        review.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await RecalculateProductRatingAsync(review.ProductId);

        await _audit.LogAsync(UserId, User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            "ReviewModerated", "ProductReview", id.ToString(),
            new { Status = prev }, new { Status = review.Status }, null,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return Ok(new { review.Id, review.Status });
    }

    private async Task RecalculateProductRatingAsync(int productId)
    {
        var stats = await _db.ProductReviews.AsNoTracking()
            .Where(r => r.ProductId == productId && r.Status == "Approved")
            .GroupBy(r => r.ProductId)
            .Select(g => new { Avg = g.Average(x => (decimal)x.Rating), Count = g.Count() })
            .FirstOrDefaultAsync();

        var avg = stats is not null ? Math.Round(stats.Avg, 2) : 0m;
        var count = stats?.Count ?? 0;

        await _db.Products.Where(p => p.Id == productId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.AverageRating, avg)
                .SetProperty(p => p.ReviewCount, count));
    }
}
