namespace backend.Helpers;

public static class Roles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin = "Admin"; // Legacy super-admin alias preserved for existing accounts
    public const string OperationsManager = "OperationsManager";
    public const string ProductManager = "ProductManager";
    public const string InventoryManager = "InventoryManager";
    public const string OrderManager = "OrderManager";
    public const string CustomerSupportAgent = "CustomerSupportAgent";
    public const string FinanceManager = "FinanceManager";
    public const string MarketingManager = "MarketingManager";
    public const string ContentManager = "ContentManager";
    public const string Customer = "Customer";

    public static readonly string[] StaffRoles =
    {
        SuperAdmin,
        Admin,
        OperationsManager,
        ProductManager,
        InventoryManager,
        OrderManager,
        CustomerSupportAgent,
        FinanceManager,
        MarketingManager,
        ContentManager
    };

    public static readonly string[] All =
    {
        SuperAdmin,
        Admin,
        OperationsManager,
        ProductManager,
        InventoryManager,
        OrderManager,
        CustomerSupportAgent,
        FinanceManager,
        MarketingManager,
        ContentManager,
        Customer
    };

    public static bool IsStaff(string role) =>
        StaffRoles.Contains(role, StringComparer.OrdinalIgnoreCase);

    public static string? Normalize(string? value) =>
        All.FirstOrDefault(r => string.Equals(r, value?.Trim(), StringComparison.OrdinalIgnoreCase));
}
