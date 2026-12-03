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
    public const string MarketingManage = "marketing.manage";
    public const string ContentManage = "content.manage";
    public const string SupportManage = "support.manage";
    public const string StaffManage = "staff.manage";
    public const string AuditView = "audit.view";
    public const string SettingsManage = "settings.manage";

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
        MarketingManage,
        ContentManage,
        SupportManage,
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
            DashboardView, ProductsView, InventoryView, InventoryManage,
            OrdersView, OrdersManage, OrdersAssign, ReturnsManage,
            CustomersView, SupportManage, AuditView
        },
        [Roles.ProductManager] = new[]
        {
            DashboardView, ProductsView, ProductsManage, CategoriesManage
        },
        [Roles.InventoryManager] = new[]
        {
            DashboardView, ProductsView, InventoryView, InventoryManage
        },
        [Roles.OrderManager] = new[]
        {
            DashboardView, OrdersView, OrdersManage, OrdersAssign, ReturnsManage, CustomersView
        },
        [Roles.CustomerSupportAgent] = new[]
        {
            DashboardView, OrdersView, ReturnsManage, CustomersView, SupportManage
        },
        [Roles.FinanceManager] = new[]
        {
            DashboardView, OrdersView, FinanceView, FinanceRefund, MarketingManage, AuditView
        },
        [Roles.MarketingManager] = new[]
        {
            DashboardView, ProductsView, MarketingManage, ContentManage
        },
        [Roles.ContentManager] = new[]
        {
            DashboardView, ProductsView, ContentManage
        },
        [Roles.Customer] = Array.Empty<string>()
    };

    public static IReadOnlyList<string> GetPermissionsForRoles(IEnumerable<string> roles)
    {
        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var role in roles)
        {
            if (RolePermissions.TryGetValue(role, out var perms))
            {
                foreach (var p in perms) set.Add(p);
            }
        }
        return set.OrderBy(p => p).ToArray();
    }

    public static bool UserHasPermission(ClaimsPrincipal user, string permission)
    {
        if (user.HasClaim("permission", permission))
            return true;

        var roles = user.Claims
            .Where(c => c.Type == ClaimTypes.Role)
            .Select(c => c.Value);
        return GetPermissionsForRoles(roles).Contains(permission, StringComparer.OrdinalIgnoreCase);
    }
}
