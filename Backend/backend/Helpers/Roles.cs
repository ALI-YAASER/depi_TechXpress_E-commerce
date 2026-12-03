namespace backend.Helpers;

public static class Roles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin = "Admin"; // Legacy alias mapped to SuperAdmin permissions
    public const string OperationsManager = "OperationsManager";
    public const string OrderManager = "OrderManager";
    public const string InventoryManager = "InventoryManager";
    public const string FinanceManager = "FinanceManager";
    public const string Customer = "Customer";

    public static readonly string[] StaffRoles =
    {
        SuperAdmin,
        Admin,
        OperationsManager,
        OrderManager,
        InventoryManager,
        FinanceManager
    };

    public static readonly string[] All =
    {
        SuperAdmin,
        Admin,
        OperationsManager,
        OrderManager,
        InventoryManager,
        FinanceManager,
        Customer
    };

    public static bool IsStaffRole(string? role) =>
        !string.IsNullOrWhiteSpace(role) &&
        StaffRoles.Contains(role.Trim(), StringComparer.OrdinalIgnoreCase);

    public static bool IsStaff(string? role) => IsStaffRole(role);

    public static string? Normalize(string? value) =>
        All.FirstOrDefault(r => string.Equals(r, value?.Trim(), StringComparison.OrdinalIgnoreCase));
}
