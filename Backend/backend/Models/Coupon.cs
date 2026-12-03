using System;
using System.Collections.Generic;

namespace backend.Models;

public class Coupon
{
    public int Id { get; set; }
    public string Code { get; set; } = null!;
    public string? Description { get; set; }
    public string DiscountType { get; set; } = "Percentage"; // Percentage | Fixed | FreeShipping
    public decimal Value { get; set; }
    public decimal? MinOrderAmount { get; set; }
    public decimal? MaxDiscountAmount { get; set; }
    public int? UsageLimit { get; set; }
    public int? PerUserLimit { get; set; }
    public int UsedCount { get; set; }
    public DateTime? StartsAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }

    public virtual ICollection<CouponUsage> Usages { get; set; } = new List<CouponUsage>();
}

public class CouponUsage
{
    public int Id { get; set; }
    public int CouponId { get; set; }
    public int OrderId { get; set; }
    public string? UserId { get; set; }
    public decimal DiscountApplied { get; set; }
    public DateTime UsedAt { get; set; }

    public virtual Coupon Coupon { get; set; } = null!;
    public virtual Order Order { get; set; } = null!;
}
