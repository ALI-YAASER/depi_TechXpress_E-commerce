using System.ComponentModel.DataAnnotations;
using backend.Helpers;

namespace backend.DTOs.Admin;

public record OrderStatusCountDto(string Status, int Count);

public record PendingTaskSummaryDto(
    int PendingOrdersCount,
    int CancellationRequestsCount,
    int OpenReturnsCount,
    int PendingPaymentProofsCount,
    int OpenSupportTicketsCount,
    int LowStockCount);

public record DashboardStatsDto(
    decimal TotalRevenue, int PaidOrders, decimal AverageOrderValue,
    int TotalOrders, int CancelledOrders,
    int TotalCustomers, int TotalProducts, int LowStockCount, int OutOfStockCount,
    List<OrderStatusCountDto> OrdersByStatus,
    decimal TotalRefunded = 0m,
    PendingTaskSummaryDto? PendingTasks = null);

public record SalesPointDto(string Period, decimal Revenue, int Orders);

public record BestSellerDto(int ProductId, string Name, int UnitsSold, decimal Revenue);

public record LowStockProductDto(int ProductId, string Name, string Sku, int StockQuantity, int ReservedQuantity = 0, int AvailableQuantity = 0);

public class InventoryQuery : PaginationParams
{
    public string? Search { get; set; }
    public bool? LowStockOnly { get; set; }
    public bool IncludeInactive { get; set; }
}

public record InventoryItemDto(
    int ProductId, string Name, string Sku, int StockQuantity, bool IsActive,
    string CategoryName, string BrandName, bool IsLowStock,
    int ReservedQuantity = 0,
    int AvailableQuantity = 0,
    int? LowStockThreshold = null);

public class InventoryUpdateRequest
{
    public int? ProductVariantId { get; set; }
    [Range(0, 1_000_000)] public int? StockQuantity { get; set; }
    [Range(-100_000, 100_000)] public int? Delta { get; set; }
    [MaxLength(500)] public string? Reason { get; set; }
}

public class InventoryMovementQuery : PaginationParams
{
    public int? ProductId { get; set; }
    public string? MovementType { get; set; }
}

public record InventoryMovementDto(
    long Id,
    int ProductId,
    string ProductName,
    string ProductSku,
    int? ProductVariantId,
    string? VariantName,
    int DeltaOnHand,
    int DeltaReserved,
    int BalanceOnHand,
    int BalanceReserved,
    string MovementType,
    string? ReferenceType,
    string? ReferenceId,
    string? Reason,
    string? ActorUserId,
    DateTime CreatedAt);

// ---------- Staff, Customers & Audit ----------

public record RoleInfoDto(string Name, IReadOnlyList<string> Permissions);

public record StaffMemberDto(
    string Id,
    string FullName,
    string Email,
    string? PhoneNumber,
    bool IsActive,
    IList<string> Roles,
    DateTime CreatedAt,
    DateTime? LastLoginAt);

public class CreateStaffRequest
{
    [Required, MaxLength(150)] public string FullName { get; set; } = string.Empty;
    [Required, EmailAddress, MaxLength(256)] public string Email { get; set; } = string.Empty;
    [Required, MinLength(8), MaxLength(100)] public string Password { get; set; } = string.Empty;
    [Required, MinLength(1)] public List<string> Roles { get; set; } = new();
    [MaxLength(500)] public string? Reason { get; set; }
}

public class UpdateStaffRolesRequest
{
    [Required, MinLength(1)] public List<string> Roles { get; set; } = new();
    [MaxLength(500)] public string? Reason { get; set; }
}

public class UserStatusUpdateRequest
{
    public bool IsActive { get; set; }
    [MaxLength(500)] public string? Reason { get; set; }
}

public class AdminCustomerQuery : PaginationParams
{
    public string? Search { get; set; }
    public bool? IsActive { get; set; }
}

public record CustomerSummaryDto(
    string Id,
    string FullName,
    string Email,
    string? PhoneNumber,
    bool IsActive,
    string? SuspendedReason,
    DateTime CreatedAt,
    DateTime? LastLoginAt,
    int OrdersCount,
    decimal TotalSpent);

public record CustomerDetailDto(
    string Id,
    string FullName,
    string Email,
    string? PhoneNumber,
    bool IsActive,
    string? SuspendedReason,
    DateTime CreatedAt,
    DateTime? LastLoginAt,
    int OrdersCount,
    decimal TotalSpent,
    List<backend.DTOs.Orders.OrderSummaryDto> RecentOrders);

public class AuditLogQuery : PaginationParams
{
    public string? EntityType { get; set; }
    public string? Action { get; set; }
    public string? ActorEmail { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public record AuditLogDto(
    long Id,
    string? ActorUserId,
    string? ActorEmail,
    string? ActorRole,
    string Action,
    string EntityType,
    string? EntityId,
    string? BeforeJson,
    string? AfterJson,
    string? Reason,
    string? IpAddress,
    DateTime CreatedAt);
