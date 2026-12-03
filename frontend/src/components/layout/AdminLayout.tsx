import { NavLink, Outlet, Link } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Tags,
  ClipboardList,
  Warehouse,
  Store,
  Globe,
  Sun,
  Moon,
  Wallet,
  RotateCcw,
  Users,
  ShieldCheck,
  FileSearch,
  Megaphone,
  HeadphonesIcon,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { useShop } from "../../context/ShopContext";

export default function AdminLayout() {
  const { language, toggleLanguage, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { hasPermission, user } = useShop();

  const items = [
    { to: "/admin", label: t("admin.dashboard"), icon: LayoutDashboard, end: true, perm: "dashboard.view" },
    { to: "/admin/products", label: t("admin.products"), icon: Package, perm: "products.view" },
    { to: "/admin/categories", label: t("admin.categoriesBrands"), icon: Tags, perm: "categories.manage" },
    { to: "/admin/orders", label: t("admin.orders"), icon: ClipboardList, perm: "orders.view" },
    { to: "/admin/inventory", label: t("admin.inventory"), icon: Warehouse, perm: "inventory.view" },
    { to: "/admin/finance", label: "Finance & Refunds", icon: Wallet, perm: "finance.view" },
    { to: "/admin/returns", label: "Returns & RMA", icon: RotateCcw, perm: "returns.manage" },
    { to: "/admin/customers", label: "Customers", icon: Users, perm: "customers.view" },
    { to: "/admin/support", label: "Support Desk", icon: HeadphonesIcon, perm: "support.manage" },
    { to: "/admin/marketing", label: "Marketing & CMS", icon: Megaphone, perm: "marketing.manage" },
    { to: "/admin/staff", label: "Staff & Roles", icon: ShieldCheck, perm: "staff.manage" },
    { to: "/admin/audit-logs", label: "Audit Logs", icon: FileSearch, perm: "audit.view" },
  ].filter((item) => !item.perm || hasPermission(item.perm));

  return (
    <div className="flex min-h-screen flex-col md:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <aside className="border-b border-slate-800 bg-slate-900 text-slate-200 md:min-h-screen md:w-64 md:border-b-0 shrink-0">
        <div className="flex items-center justify-between px-4 py-4 md:block border-b border-slate-800">
          <div>
            <span className="text-lg font-bold text-white block">{t("admin.title")}</span>
            <span className="text-[11px] text-cyan-400 font-semibold">{user?.roles?.join(", ")}</span>
          </div>
          <Link to="/" className="flex items-center gap-1 text-xs text-slate-400 hover:text-white md:mt-2">
            <Store className="h-3.5 w-3.5" /> {t("admin.backToStore")}
          </Link>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 py-2 md:flex-col md:px-3">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive ? "bg-indigo-600 text-white shadow-sm" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-3 text-sm text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-200">{t("admin.panel")}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title={isDark ? t("common.lightMode") : t("common.darkMode")}
              aria-label={t("common.toggleTheme")}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-400" />
              <span>{language === "en" ? "العربية" : "English"}</span>
            </button>
          </div>
        </header>
        <main className="p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
