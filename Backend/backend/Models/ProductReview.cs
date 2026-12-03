using System;

namespace backend.Models;

public class ProductReview
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public string UserId { get; set; } = null!;
    public int? OrderId { get; set; }
    public int Rating { get; set; }
    public string? Title { get; set; }
    public string Comment { get; set; } = null!;
    public bool IsVerifiedPurchase { get; set; }
    public string Status { get; set; } = "Approved"; // Pending | Approved | Rejected
    public string? ModeratedByUserId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public virtual Product Product { get; set; } = null!;
    public virtual ApplicationUser User { get; set; } = null!;
}
