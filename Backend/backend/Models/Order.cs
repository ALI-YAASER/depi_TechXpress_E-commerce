using System;
using System.Collections.Generic;

namespace backend.Models;

public partial class Order
{
    public int Id { get; set; }

    public string OrderNumber { get; set; } = null!;

    public string? UserId { get; set; }

    public int? AddressId { get; set; }

    public string? GuestEmail { get; set; }

    public string? GuestAccessTokenHash { get; set; }

    public string? ShippingRecipientName { get; set; }

    public string? ShippingPhone { get; set; }

    public string? ShippingGovernorate { get; set; }

    public string? ShippingCity { get; set; }

    public string? ShippingStreet { get; set; }

    public string? ShippingBuilding { get; set; }

    public string? ShippingNotes { get; set; }

    public string? IdempotencyKey { get; set; }

    public string Status { get; set; } = null!;

    public string PaymentStatus { get; set; } = null!;

    public decimal Subtotal { get; set; }

    public decimal ShippingCost { get; set; }

    public decimal DiscountAmount { get; set; }

    public decimal TaxAmount { get; set; }

    public string? CouponCode { get; set; }

    public decimal TotalAmount { get; set; }

    public string? CancellationReason { get; set; }

    public string? AssignedStaffUserId { get; set; }

    public string? InternalNotes { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime? UpdatedAt { get; set; }

    public byte[] RowVersion { get; set; } = Array.Empty<byte>();

    public virtual Address? Address { get; set; }

    public virtual ApplicationUser? User { get; set; }

    public virtual ICollection<OrderItem> OrderItems { get; set; } = new List<OrderItem>();

    public virtual ICollection<OrderStatusHistory> OrderStatusHistories { get; set; } = new List<OrderStatusHistory>();

    public virtual ICollection<Payment> Payments { get; set; } = new List<Payment>();

    public virtual ICollection<Refund> Refunds { get; set; } = new List<Refund>();

    public virtual ICollection<Shipment> Shipments { get; set; } = new List<Shipment>();

    public virtual ICollection<ReturnRequest> ReturnRequests { get; set; } = new List<ReturnRequest>();
}
