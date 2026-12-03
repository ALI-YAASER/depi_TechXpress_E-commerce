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

public record CouponDto(
    int Id, string Code, string? Description, string DiscountType, decimal Value,
    decimal? MinOrderAmount, decimal? MaxDiscountAmount,
    int? UsageLimit, int? PerUserLimit, int UsedCount,
    DateTime? StartsAt, DateTime? ExpiresAt, bool IsActive, DateTime CreatedAt);

public class CouponUpsertRequest
{
    [Required, MaxLength(50)] public string Code { get; set; } = string.Empty;
    [MaxLength(300)] public string? Description { get; set; }
    [Required] public string DiscountType { get; set; } = "Percentage"; // Percentage | Fixed | FreeShipping
    [Range(0, 1_000_000)] public decimal Value { get; set; }
    [Range(0, 10_000_000)] public decimal? MinOrderAmount { get; set; }
    [Range(0, 10_000_000)] public decimal? MaxDiscountAmount { get; set; }
    [Range(1, 1_000_000)] public int? UsageLimit { get; set; }
    [Range(1, 1000)] public int? PerUserLimit { get; set; }
    public DateTime? StartsAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public bool IsActive { get; set; } = true;
}

public class ValidateCouponRequest
{
    [Required, MaxLength(50)] public string Code { get; set; } = string.Empty;
    [Range(0, 10_000_000)] public decimal Subtotal { get; set; }
    public decimal ShippingCost { get; set; }
}

public record CouponValidationResponse(
    bool Valid,
    string Code,
    string DiscountType,
    decimal DiscountAmount,
    bool FreeShipping,
    string? Message);

[ApiController]
[Route("api/coupons")]
public class CouponsController : ControllerBase
{
    private readonly TechXpressDbContext _db;
    private readonly AuditLogService _audit;
    public CouponsController(TechXpressDbContext db, AuditLogService audit)
    {
        _db = db;
        _audit = audit;
    }

    [AllowAnonymous]
    [HttpPost("validate")]
    public async Task<ActionResult<CouponValidationResponse>> Validate(ValidateCouponRequest req)
    {
        var code = req.Code.Trim().ToUpperInvariant();
        var coupon = await _db.Coupons.AsNoTracking().FirstOrDefaultAsync(c => c.Code == code && c.IsActive);
        if (coupon is null)
            return Ok(new CouponValidationResponse(false, code, "", 0m, false, "Coupon code not found or inactive."));

        var now = DateTime.UtcNow;
        if (coupon.StartsAt.HasValue && coupon.StartsAt.Value > now)
            return Ok(new CouponValidationResponse(false, code, coupon.DiscountType, 0m, false, "Coupon is not active yet."));
        if (coupon.ExpiresAt.HasValue && coupon.ExpiresAt.Value < now)
            return Ok(new CouponValidationResponse(false, code, coupon.DiscountType, 0m, false, "Coupon has expired."));
        if (coupon.UsageLimit.HasValue && coupon.UsedCount >= coupon.UsageLimit.Value)
            return Ok(new CouponValidationResponse(false, code, coupon.DiscountType, 0m, false, "Coupon usage limit reached."));
        if (coupon.MinOrderAmount.HasValue && req.Subtotal < coupon.MinOrderAmount.Value)
            return Ok(new CouponValidationResponse(false, code, coupon.DiscountType, 0m, false, $"Minimum order subtotal is {coupon.MinOrderAmount.Value:F2} EGP."));

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (coupon.PerUserLimit.HasValue && !string.IsNullOrEmpty(userId))
        {
            var userUses = await _db.CouponUsages.CountAsync(u => u.CouponId == coupon.Id && u.UserId == userId);
            if (userUses >= coupon.PerUserLimit.Value)
                return Ok(new CouponValidationResponse(false, code, coupon.DiscountType, 0m, false, "You have already reached the usage limit for this coupon."));
        }

        var (discount, freeShip) = CalculateDiscount(coupon, req.Subtotal, req.ShippingCost);
        return Ok(new CouponValidationResponse(true, coupon.Code, coupon.DiscountType, discount, freeShip, coupon.Description ?? "Coupon applied."));
    }

    public static (decimal Discount, bool FreeShipping) CalculateDiscount(Coupon coupon, decimal subtotal, decimal shippingCost)
    {
        if (coupon.DiscountType.Equals("FreeShipping", StringComparison.OrdinalIgnoreCase))
            return (shippingCost, true);

        decimal discount = coupon.DiscountType.Equals("Percentage", StringComparison.OrdinalIgnoreCase)
            ? Math.Round(subtotal * (coupon.Value / 100m), 2, MidpointRounding.AwayFromZero)
            : coupon.Value;

        if (coupon.MaxDiscountAmount.HasValue)
            discount = Math.Min(discount, coupon.MaxDiscountAmount.Value);

        discount = Math.Min(discount, subtotal);
        return (Math.Max(0m, discount), false);
    }

    [Authorize(Policy = Permissions.MarketingManage)]
    [HttpGet]
    public async Task<ActionResult<List<CouponDto>>> List()
    {
        var items = await _db.Coupons.AsNoTracking()
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new CouponDto(
                c.Id, c.Code, c.Description, c.DiscountType, c.Value,
                c.MinOrderAmount, c.MaxDiscountAmount,
                c.UsageLimit, c.PerUserLimit, c.UsedCount,
                c.StartsAt, c.ExpiresAt, c.IsActive, c.CreatedAt))
            .ToListAsync();
        return Ok(items);
    }

    [Authorize(Policy = Permissions.MarketingManage)]
    [HttpPost]
    public async Task<IActionResult> Create(CouponUpsertRequest req)
    {
        if (req.DiscountType is not ("Percentage" or "Fixed" or "FreeShipping"))
            return BadRequest(ApiResponse.Fail("DiscountType must be Percentage, Fixed, or FreeShipping."));
        if (req.DiscountType == "Percentage" && (req.Value <= 0 || req.Value > 100))
            return BadRequest(ApiResponse.Fail("Percentage value must be between 0.01 and 100."));

        var code = req.Code.Trim().ToUpperInvariant();
        if (await _db.Coupons.AnyAsync(c => c.Code == code))
            return Conflict(ApiResponse.Fail("A coupon with this code already exists."));

        var coupon = new Coupon
        {
            Code = code,
            Description = req.Description?.Trim(),
            DiscountType = req.DiscountType,
            Value = req.Value,
            MinOrderAmount = req.MinOrderAmount,
            MaxDiscountAmount = req.MaxDiscountAmount,
            UsageLimit = req.UsageLimit,
            PerUserLimit = req.PerUserLimit,
            StartsAt = req.StartsAt,
            ExpiresAt = req.ExpiresAt,
            IsActive = req.IsActive,
            CreatedAt = DateTime.UtcNow
        };
        _db.Coupons.Add(coupon);
        await _db.SaveChangesAsync();

        await _audit.LogAsync(User.FindFirstValue(ClaimTypes.NameIdentifier), User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            "CouponCreated", "Coupon", coupon.Id.ToString(), null, new { coupon.Code, coupon.DiscountType, coupon.Value }, null,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return CreatedAtAction(nameof(List), new CouponDto(
            coupon.Id, coupon.Code, coupon.Description, coupon.DiscountType, coupon.Value,
            coupon.MinOrderAmount, coupon.MaxDiscountAmount, coupon.UsageLimit, coupon.PerUserLimit,
            coupon.UsedCount, coupon.StartsAt, coupon.ExpiresAt, coupon.IsActive, coupon.CreatedAt));
    }

    [Authorize(Policy = Permissions.MarketingManage)]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, CouponUpsertRequest req)
    {
        var coupon = await _db.Coupons.FirstOrDefaultAsync(c => c.Id == id);
        if (coupon is null) return NotFound(ApiResponse.Fail("Coupon not found."));
        if (req.DiscountType is not ("Percentage" or "Fixed" or "FreeShipping"))
            return BadRequest(ApiResponse.Fail("DiscountType must be Percentage, Fixed, or FreeShipping."));

        var code = req.Code.Trim().ToUpperInvariant();
        if (await _db.Coupons.AnyAsync(c => c.Code == code && c.Id != id))
            return Conflict(ApiResponse.Fail("A coupon with this code already exists."));

        coupon.Code = code;
        coupon.Description = req.Description?.Trim();
        coupon.DiscountType = req.DiscountType;
        coupon.Value = req.Value;
        coupon.MinOrderAmount = req.MinOrderAmount;
        coupon.MaxDiscountAmount = req.MaxDiscountAmount;
        coupon.UsageLimit = req.UsageLimit;
        coupon.PerUserLimit = req.PerUserLimit;
        coupon.StartsAt = req.StartsAt;
        coupon.ExpiresAt = req.ExpiresAt;
        coupon.IsActive = req.IsActive;
        await _db.SaveChangesAsync();

        return Ok(new CouponDto(
            coupon.Id, coupon.Code, coupon.Description, coupon.DiscountType, coupon.Value,
            coupon.MinOrderAmount, coupon.MaxDiscountAmount, coupon.UsageLimit, coupon.PerUserLimit,
            coupon.UsedCount, coupon.StartsAt, coupon.ExpiresAt, coupon.IsActive, coupon.CreatedAt));
    }

    [Authorize(Policy = Permissions.MarketingManage)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var coupon = await _db.Coupons.FirstOrDefaultAsync(c => c.Id == id);
        if (coupon is null) return NotFound(ApiResponse.Fail("Coupon not found."));
        if (await _db.CouponUsages.AnyAsync(u => u.CouponId == id))
        {
            coupon.IsActive = false;
            await _db.SaveChangesAsync();
        }
        else
        {
            _db.Coupons.Remove(coupon);
            await _db.SaveChangesAsync();
        }
        return NoContent();
    }
}
