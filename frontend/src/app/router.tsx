import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router-dom";

import MainLayout from "../components/layout/MainLayout";
import AdminLayout from "../components/layout/AdminLayout";
import NotFoundPage from "../components/common/NotFoundPage";
import { RequireAuth, RequireAdmin } from "../components/auth/ProtectedRoute";

const HomePage = lazy(() => import("../features/products/HomePage"));
const ProductsPage = lazy(() => import("../features/products/ProductsPage"));
const ProductDetailsPage = lazy(() => import("../features/products/ProductDetailsPage"));
const ComparePage = lazy(() => import("../features/products/ComparePage"));
const CartPage = lazy(() => import("../features/cart/CartPage"));
const WishlistPage = lazy(() => import("../features/wishlist/WishlistPage"));
const CheckoutPage = lazy(() => import("../features/checkout/CheckoutPage"));
const OrderConfirmationPage = lazy(() => import("../features/checkout/OrderConfirmationPage"));
const LoginPage = lazy(() => import("../features/auth/LoginPage"));
const RegisterPage = lazy(() => import("../features/auth/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("../features/auth/ForgotPasswordPage"));
const ProfilePage = lazy(() => import("../features/auth/ProfilePage"));
const OrdersPage = lazy(() => import("../features/orders/OrdersPage"));
const OrderDetailsPage = lazy(() => import("../features/orders/OrderDetailsPage"));
const GuestOrderTrackingPage = lazy(() => import("../features/orders/GuestOrderTrackingPage"));
const RecommendationsPage = lazy(() => import("../features/recommendations/RecommendationsPage"));
const SupportPage = lazy(() => import("../features/support/SupportPage"));

const AdminDashboard = lazy(() => import("../features/admin/AdminDashboard"));
const AdminProductsPage = lazy(() => import("../features/admin/AdminProductsPage"));
const AdminCategoriesPage = lazy(() => import("../features/admin/AdminCategoriesPage"));
const AdminOrdersPage = lazy(() => import("../features/admin/AdminOrdersPage"));
const AdminInventoryPage = lazy(() => import("../features/admin/AdminInventoryPage"));
const AdminFinancePage = lazy(() => import("../features/admin/AdminFinancePage"));
const AdminReturnsPage = lazy(() => import("../features/admin/AdminReturnsPage"));
const AdminCustomersPage = lazy(() => import("../features/admin/AdminCustomersPage"));
const AdminSupportPage = lazy(() => import("../features/admin/AdminSupportPage"));
const AdminMarketingPage = lazy(() => import("../features/admin/AdminMarketingPage"));
const AdminStaffPage = lazy(() => import("../features/admin/AdminStaffPage"));
const AdminAuditLogsPage = lazy(() => import("../features/admin/AdminAuditLogsPage"));

function PageLoader({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center text-xs font-bold text-slate-400">
          Loading...
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    element: <MainLayout />,
    children: [
      { path: "/", element: <PageLoader><HomePage /></PageLoader> },
      { path: "/products", element: <PageLoader><ProductsPage /></PageLoader> },
      { path: "/products/:id", element: <PageLoader><ProductDetailsPage /></PageLoader> },
      { path: "/compare", element: <PageLoader><ComparePage /></PageLoader> },
      { path: "/cart", element: <PageLoader><CartPage /></PageLoader> },
      { path: "/wishlist", element: <PageLoader><WishlistPage /></PageLoader> },
      { path: "/checkout", element: <PageLoader><CheckoutPage /></PageLoader> },
      { path: "/order-confirmation/:id", element: <PageLoader><OrderConfirmationPage /></PageLoader> },
      { path: "/orders/track", element: <PageLoader><GuestOrderTrackingPage /></PageLoader> },
      { path: "/login", element: <PageLoader><LoginPage /></PageLoader> },
      { path: "/register", element: <PageLoader><RegisterPage /></PageLoader> },
      { path: "/forgot-password", element: <PageLoader><ForgotPasswordPage /></PageLoader> },
      { path: "/recommendations", element: <PageLoader><RecommendationsPage /></PageLoader> },
      { path: "/support", element: <PageLoader><SupportPage /></PageLoader> },
      {
        element: <RequireAuth />,
        children: [
          { path: "/profile", element: <PageLoader><ProfilePage /></PageLoader> },
          { path: "/orders", element: <PageLoader><OrdersPage /></PageLoader> },
          { path: "/orders/:id", element: <PageLoader><OrderDetailsPage /></PageLoader> },
        ],
      },
    ],
  },
  {
    element: <RequireAdmin />,
    children: [
      {
        path: "/admin",
        element: <AdminLayout />,
        children: [
          { index: true, element: <PageLoader><AdminDashboard /></PageLoader> },
          { path: "products", element: <PageLoader><AdminProductsPage /></PageLoader> },
          { path: "categories", element: <PageLoader><AdminCategoriesPage /></PageLoader> },
          { path: "orders", element: <PageLoader><AdminOrdersPage /></PageLoader> },
          { path: "inventory", element: <PageLoader><AdminInventoryPage /></PageLoader> },
          { path: "finance", element: <PageLoader><AdminFinancePage /></PageLoader> },
          { path: "returns", element: <PageLoader><AdminReturnsPage /></PageLoader> },
          { path: "customers", element: <PageLoader><AdminCustomersPage /></PageLoader> },
          { path: "support", element: <PageLoader><AdminSupportPage /></PageLoader> },
          { path: "marketing", element: <PageLoader><AdminMarketingPage /></PageLoader> },
          { path: "staff", element: <PageLoader><AdminStaffPage /></PageLoader> },
          { path: "audit-logs", element: <PageLoader><AdminAuditLogsPage /></PageLoader> },
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);
