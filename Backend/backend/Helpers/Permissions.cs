using System.Security.Claims;

namespace backend.Helpers;

public static class Permissions
{
    public const string DashboardView = "dashboard.view";
    public const string ProductsView = "products.view";
    public const string ProductsManage = "products.manage";
    public const string CategoriesManage = "categories.manage";
    public const string InventoryView = "inventory.view";
    public const string InventoryManage = "inventory.manage";
    public const string OrdersView = "orders.view";
    public const string OrdersManage = "orders.manage";
    public const string OrdersAssign = "orders.assign";
    public const string ReturnsManage = "returns.manage";
    public const string CustomersView = "customers.view";
    public const string CustomersManage = "customers.manage";
    public const string FinanceView = "finance.view";
    public const string FinanceRefund = "finance.refund";
    public const string StaffManage = "staff.manage";
    public const string AuditView = "audit.view";
    public const string SettingsManage = "settings.manage";

    // Legacy constants kept only if referenced by non-admin endpoints
    public const string MarketingManage = "orders.manage";
    public const string ContentManage = "products.manage";
    public const string SupportManage = "orders.manage";

    public static readonly string[] All =
    {
        DashboardView,
        ProductsView,
        ProductsManage,
        CategoriesManage,
        InventoryView,
        InventoryManage,
        OrdersView,
        OrdersManage,
        OrdersAssign,
        ReturnsManage,
        CustomersView,
        CustomersManage,
        FinanceView,
        FinanceRefund,
        StaffManage,
        AuditView,
        SettingsManage
    };

    private static readonly Dictionary<string, string[]> RolePermissions = new(StringComparer.OrdinalIgnoreCase)
    {
        [Roles.SuperAdmin] = All,
        [Roles.Admin] = All,
        [Roles.OperationsManager] = new[]
        {
            DashboardView, ProductsView, ProductsManage, CategoriesManage,
            InventoryView, InventoryManage,
            OrdersView, OrdersManage, OrdersAssign, ReturnsManage,
            CustomersView, FinanceView, AuditView
        },
        [Roles.OrderManager] = new[]
        {
            DashboardView, OrdersView, OrdersManage, OrdersAssign, ReturnsManage, CustomersView
        },
        [Roles.InventoryManager] = new[]
        {
            DashboardView, ProductsView, InventoryView, InventoryManage
        },
        [Roles.FinanceManager] = new[]
        {
            DashboardView, OrdersView, FinanceView, FinanceRefund, AuditView
        },
        [Roles.Customer] = Array.Empty<string>()
    };

    public static IReadOnlyList<string> GetForRole(string role) =>
        RolePermissions.TryGetValue(role, out var perms) ? perms : Array.Empty<string>();

    public static IReadOnlyList<string> GetForRoles(IEnumerable<string> roles) =>
        roles.SelectMany(GetForRole).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();

    public static IReadOnlyList<string> GetPermissionsForRoles(IEnumerable<string> roles) => GetForRoles(roles);

    public static bool UserHasPermission(ClaimsPrincipal user, string permission)
    {
        if (user?.Identity?.IsAuthenticated != true) return false;
        if (user.IsInRole(Roles.Admin) || user.IsInRole(Roles.SuperAdmin)) return true;

        if (user.HasClaim(c => c.Type == "permission" && string.Equals(c.Value, permission, StringComparison.OrdinalIgnoreCase)))
            return true;

        var userRoles = user.FindAll(ClaimTypes.Role).Select(c => c.Value);
        return GetForRoles(userRoles).Contains(permission, StringComparer.OrdinalIgnoreCase);
    }
}
