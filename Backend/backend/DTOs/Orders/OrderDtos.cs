using System.ComponentModel.DataAnnotations;
using backend.Helpers;

namespace backend.DTOs.Orders;

// ---------- Addresses ----------
public class AddressRequest
{
    [Required, MaxLength(200)] public string RecipientName { get; set; } = string.Empty;
    [Required, RegularExpression(@"^\+?[0-9\s\-]{7,20}$", ErrorMessage = "Invalid phone number.")]
    public string PhoneNumber { get; set; } = string.Empty;
    [Required, MaxLength(100)] public string City { get; set; } = string.Empty;
    [Required, MaxLength(250)] public string Street { get; set; } = string.Empty;
    [MaxLength(50)] public string? BuildingNumber { get; set; }
    [MaxLength(500)] public string? AdditionalDetails { get; set; }
    public bool IsDefault { get; set; }
}

public record AddressDto(int Id, string RecipientName, string PhoneNumber, string City, string Street,
    string? BuildingNumber, string? AdditionalDetails, bool IsDefault, bool IsLocked);

// ---------- Orders ----------
public class CreateOrderRequest
{
    [Range(1, int.MaxValue)] public int AddressId { get; set; }
    [Required] public string PaymentMethod { get; set; } = PaymentProviders.CashOnDelivery;
    [MaxLength(50)] public string? CouponCode { get; set; }
    public int? ShippingZoneId { get; set; }
    [MaxLength(500)] public string? Note { get; set; }
}

public class GuestOrderItemRequest
{
    [Range(1, int.MaxValue)] public int ProductId { get; set; }
    public int? ProductVariantId { get; set; }
    [Range(1, 10)] public int Quantity { get; set; } = 1;
}

public class CreateGuestOrderRequest
{
    [Required, EmailAddress, MaxLength(256)] public string GuestEmail { get; set; } = string.Empty;
    [Required, MaxLength(200)] public string RecipientName { get; set; } = string.Empty;
    [Required, RegularExpression(@"^\+?[0-9\s\-]{7,20}$", ErrorMessage = "Invalid phone number.")]
    public string PhoneNumber { get; set; } = string.Empty;
    [MaxLength(100)] public string? Governorate { get; set; }
    [Required, MaxLength(100)] public string City { get; set; } = string.Empty;
    [Required, MaxLength(250)] public string Street { get; set; } = string.Empty;
    [MaxLength(50)] public string? BuildingNumber { get; set; }
    [MaxLength(500)] public string? AdditionalDetails { get; set; }
    [Required] public string PaymentMethod { get; set; } = PaymentProviders.CashOnDelivery;
    [MaxLength(50)] public string? CouponCode { get; set; }
    public int? ShippingZoneId { get; set; }
    [Required, MinLength(1)] public List<GuestOrderItemRequest> Items { get; set; } = new();
}

public class ChangeStatusRequest
{
    [Required] public string Status { get; set; } = string.Empty;
    [MaxLength(1000)] public string? Note { get; set; }
}

public class CancelOrderRequest
{
    [MaxLength(1000)] public string? Note { get; set; }
}

public class SubmitPaymentProofRequest
{
    [Required, MaxLength(150)] public string ExternalReference { get; set; } = string.Empty;
    [MaxLength(500)] public string? ProofNote { get; set; }
}

public class AssignOrderRequest
{
    public string? StaffUserId { get; set; }
    [MaxLength(2000)] public string? InternalNotes { get; set; }
}

public class UpdateOrderNotesRequest
{
    [MaxLength(2000)] public string? InternalNotes { get; set; }
}

public class MyOrdersQuery : PaginationParams
{
    public string? Status { get; set; }
}

public class AdminOrderQuery : PaginationParams
{
    public string? Status { get; set; }
    public string? PaymentStatus { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
    public string? Search { get; set; }
}

public record OrderItemDto(
    int? ProductId,
    string Name,
    string? Sku,
    decimal UnitPrice,
    int Quantity,
    decimal LineTotal,
    int? ProductVariantId = null,
    string? VariantSnapshot = null,
    string? ImageUrl = null,
    int? WarrantyMonths = null,
    int OrderItemId = 0);

public record OrderAddressDto(
    string RecipientName,
    string PhoneNumber,
    string City,
    string Street,
    string? BuildingNumber,
    string? AdditionalDetails,
    string? Governorate = null);

public record OrderStatusHistoryDto(
    string? OldStatus,
    string NewStatus,
    DateTime ChangedAt,
    string? Note,
    string? ActorName = null,
    string? ActorRole = null);

public record ShipmentEventDto(int Id, string Status, string? Location, string Description, DateTime OccurredAt);

public record ShipmentDto(
    int Id,
    string Carrier,
    string? TrackingNumber,
    string Status,
    DateTime? EstimatedDeliveryAt,
    DateTime? ShippedAt,
    DateTime? DeliveredAt,
    List<ShipmentEventDto> Events);

public record RefundSummaryDto(
    int Id,
    decimal Amount,
    string Currency,
    string Provider,
    string Status,
    string Reason,
    DateTime CreatedAt,
    DateTime? CompletedAt);

public record OrderSummaryDto(
    int Id, string OrderNumber, string Status, string PaymentStatus, string? PaymentMethod,
    decimal TotalAmount, int ItemCount, DateTime CreatedAt,
    string? CustomerName = null, string? CustomerEmail = null,
    decimal TaxAmount = 0m, decimal ShippingCost = 0m, decimal DiscountAmount = 0m,
    string? AssignedStaffUserId = null);

public record OrderDetailDto(
    int Id, string OrderNumber, string Status, string PaymentStatus, string? PaymentMethod,
    decimal Subtotal, decimal ShippingCost, decimal DiscountAmount, decimal TotalAmount,
    DateTime CreatedAt, DateTime? UpdatedAt,
    OrderAddressDto? Address, List<OrderItemDto> Items, List<OrderStatusHistoryDto> History,
    string? CustomerName = null, string? CustomerEmail = null,
    decimal TaxAmount = 0m,
    string? CouponCode = null,
    string? CancellationReason = null,
    string? AssignedStaffUserId = null,
    string? InternalNotes = null,
    List<ShipmentDto>? Shipments = null,
    List<RefundSummaryDto>? Refunds = null,
    string? GuestAccessToken = null,
    string? GuestEmail = null);
