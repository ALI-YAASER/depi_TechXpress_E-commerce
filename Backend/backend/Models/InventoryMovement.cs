using System;

namespace backend.Models;

public class InventoryMovement
{
    public long Id { get; set; }
    public int ProductId { get; set; }
    public int? ProductVariantId { get; set; }
    public int DeltaOnHand { get; set; }
    public int DeltaReserved { get; set; }
    public int BalanceOnHand { get; set; }
    public int BalanceReserved { get; set; }
    public string MovementType { get; set; } = null!;
    public string? ReferenceType { get; set; }
    public string? ReferenceId { get; set; }
    public string? Reason { get; set; }
    public string? ActorUserId { get; set; }
    public DateTime CreatedAt { get; set; }

    public virtual Product Product { get; set; } = null!;
    public virtual ProductVariant? ProductVariant { get; set; }
}
