using System;

namespace backend.Models;

public class Refund
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int? PaymentId { get; set; }
    public int? ReturnRequestId { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "EGP";
    public string Provider { get; set; } = null!;
    public string? ProviderRefundId { get; set; }
    public string Status { get; set; } = "Pending"; // Pending | Succeeded | Failed
    public string Reason { get; set; } = null!;
    public string? ProcessedByUserId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }

    public virtual Order Order { get; set; } = null!;
    public virtual Payment? Payment { get; set; }
}
