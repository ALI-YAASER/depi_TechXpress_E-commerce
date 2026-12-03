// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { authService } from "../services/authService";
import { RequireAdmin } from "../components/auth/ProtectedRoute";
import { orderService } from "../services/orderService";
import GuestOrderTrackingPage from "../features/orders/GuestOrderTrackingPage";
import LoginPage from "../features/auth/LoginPage";
import { LanguageProvider } from "../context/LanguageContext";

const mockShopState = vi.hoisted(() => ({
  isAuthenticated: false,
  isAdmin: false,
  user: null as any,
  refreshUser: vi.fn(),
}));

vi.mock("../context/ShopContext", () => ({
  useShop: () => mockShopState,
}));

describe("RBAC Permissions & Auth Guards", () => {
  beforeEach(() => {
    mockShopState.isAuthenticated = false;
    mockShopState.isAdmin = false;
    mockShopState.user = null;
  });

  it("enforces fine-grained permissions in authService.hasPermission", () => {
    const customer = { id: "1", fullName: "Cust", email: "c@x.com", roles: ["Customer"], permissions: [] };
    const finance = { id: "2", fullName: "Fin", email: "f@x.com", roles: ["FinanceManager"], permissions: ["finance.view", "finance.refund"] };
    const superAdmin = { id: "3", fullName: "SA", email: "sa@x.com", roles: ["SuperAdmin"], permissions: [] };

    expect(authService.hasPermission(customer, "finance.refund")).toBe(false);
    expect(authService.hasPermission(finance, "finance.refund")).toBe(true);
    expect(authService.hasPermission(finance, "staff.manage")).toBe(false);
    expect(authService.hasPermission(superAdmin, "staff.manage")).toBe(true);
  });

  it("redirects unauthenticated user away from RequireAdmin to /login", () => {
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/login" element={<div>Login Screen</div>} />
          <Route element={<RequireAdmin />}>
            <Route path="/admin" element={<div>Admin Panel</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText("Login Screen")).toBeInTheDocument();
  });

  it("blocks signed-in non-staff customer from /admin", () => {
    mockShopState.isAuthenticated = true;
    mockShopState.isAdmin = false;
    mockShopState.user = { id: "1", fullName: "Cust", email: "c@x.com", roles: ["Customer"] };

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/" element={<div>Storefront Home</div>} />
          <Route element={<RequireAdmin />}>
            <Route path="/admin" element={<div>Admin Panel</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText("Storefront Home")).toBeInTheDocument();
  });

  it("renders LoginPage cleanly without any hardcoded demo passwords", () => {
    const { container } = render(
      <LanguageProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </LanguageProvider>
    );
    expect(container.textContent).not.toContain("Admin123!");
    expect(container.textContent).not.toContain("admin@techxpress.com");
    expect(screen.getByText(/Forgot Password\?/i)).toBeInTheDocument();
  });

  it("allows guests to look up orders on GuestOrderTrackingPage", async () => {
    const spy = vi.spyOn(orderService, "trackGuestOrder").mockResolvedValue({
      id: 42,
      orderNumber: "TX-20261203-112233",
      status: "Processing",
      paymentStatus: "Pending",
      paymentMethod: "CashOnDelivery",
      subtotal: 2000,
      shippingCost: 50,
      discountAmount: 0,
      totalAmount: 2050,
      createdAt: new Date().toISOString(),
      items: [{ productId: 1, name: "SSD 1TB", unitPrice: 2000, quantity: 1, lineTotal: 2000 }],
      history: [{ newStatus: "Processing", changedAt: new Date().toISOString(), note: "Guest order placed" }],
    });

    render(
      <MemoryRouter>
        <GuestOrderTrackingPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText(/Order Number/i), { target: { value: "TX-20261203-112233" } });
    fireEvent.change(screen.getByPlaceholderText(/Guest Tracking Token/i), { target: { value: "TOK123" } });
    fireEvent.click(screen.getByRole("button", { name: /Track/i }));

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith("TX-20261203-112233", "TOK123");
      expect(screen.getByText(/Order #TX-20261203-112233/i)).toBeInTheDocument();
      expect(screen.getByText(/SSD 1TB/i)).toBeInTheDocument();
    });

    spy.mockRestore();
  });
});
