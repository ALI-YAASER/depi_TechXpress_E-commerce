import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";

export function RequireAuth() {
  const { isAuthenticated } = useShop();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function RequireAdmin() {
  const { isAuthenticated, isAdmin, user } = useShop();
  const { t } = useLanguage();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Wait until user profile is loaded if token exists but user object hasn't hydrated yet
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-500">
        {t("common.verifyingPermissions")}
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
