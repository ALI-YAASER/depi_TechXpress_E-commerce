import { api } from "../lib/axios";
import type { RoleInfoDto, StaffMemberDto, CustomerSummaryDto, AuditLogDto } from "../types/auth";
import type { PagedResult, ProductReviewDto } from "../types/product";
import type { OrderSummaryDto, OrderDetailDto, ShipmentDto } from "../types/order";
import type { ShippingZoneDto } from "../types/cart";
import type { ReturnRequestDto, SupportTicketDto } from "./enterpriseService";

export interface DashboardStatsDto {
  totalRevenue: number;
  paidOrders: number;
  averageOrderValue: number;
  totalOrders: number;
  cancelledOrders: number;
  totalCustomers: number;
  totalProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalRefunded?: number;
  pendingTasks?: {
    pendingOrdersCount: number;
    cancellationRequestsCount: number;
    openReturnsCount: number;
    pendingPaymentProofsCount: number;
    openSupportTicketsCount: number;
    lowStockCount: number;
  } | null;
  ordersByStatus: { status: string; count: number }[];
}

export interface SalesPointDto {
  period: string;
  revenue: number;
  orders: number;
}

export interface BestSellerDto {
  productId: number;
  name: string;
  unitsSold: number;
  revenue: number;
}

export interface LowStockProductDto {
  productId: number;
  name: string;
  sku: string;
  stockQuantity: number;
  reservedQuantity?: number;
  availableQuantity?: number;
}

export interface InventoryItemDto {
  productId: number;
  name: string;
  sku: string;
  stockQuantity: number;
  reservedQuantity?: number;
  availableQuantity?: number;
  lowStockThreshold?: number | null;
  isActive: boolean;
  categoryName: string;
  brandName: string;
  isLowStock: boolean;
}

export interface InventoryMovementDto {
  id: number;
  productId: number;
  productName: string;
  productSku: string;
  productVariantId?: number | null;
  variantName?: string | null;
  deltaOnHand: number;
  deltaReserved: number;
  balanceOnHand: number;
  balanceReserved: number;
  movementType: string;
  referenceType?: string | null;
  referenceId?: string | null;
  reason?: string | null;
  actorUserId?: string | null;
  createdAt: string;
}

export interface FinancePaymentDto {
  id: number;
  orderId: number;
  orderNumber: string;
  customerName?: string | null;
  customerEmail?: string | null;
  provider: string;
  providerPaymentId?: string | null;
  amount: number;
  currency: string;
  status: string;
  externalReference?: string | null;
  proofNote?: string | null;
  failureReason?: string | null;
  createdAt: string;
  paidAt?: string | null;
  verifiedAt?: string | null;
}

export interface FinanceRefundDto {
  id: number;
  orderId: number;
  orderNumber: string;
  amount: number;
  currency: string;
  provider: string;
  providerRefundId?: string | null;
  status: string;
  reason: string;
  processedByUserId?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface CouponDto {
  id: number;
  code: string;
  description?: string | null;
  discountType: string;
  value: number;
  minOrderAmount?: number | null;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  perUserLimit?: number | null;
  usedCount: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface BannerDto {
  id: number;
  titleEn: string;
  titleAr: string;
  subtitleEn?: string | null;
  subtitleAr?: string | null;
  imageUrl?: string | null;
  linkUrl?: string | null;
  placement: string;
  sortOrder: number;
  isActive: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface SystemSettingDto {
  key: string;
  value: string;
  description?: string | null;
  updatedAt: string;
}

export const adminService = {
  // Dashboard
  async getStats(from?: string, to?: string): Promise<DashboardStatsDto> {
    const res = await api.get<DashboardStatsDto>("/admin/dashboard/stats", { params: { from, to } });
    return res.data;
  },
  async getSales(from?: string, to?: string, groupBy: "day" | "month" = "day"): Promise<SalesPointDto[]> {
    const res = await api.get<SalesPointDto[]>("/admin/dashboard/sales", { params: { from, to, groupBy } });
    return res.data;
  },
  async getBestSellers(take = 5, from?: string, to?: string): Promise<BestSellerDto[]> {
    const res = await api.get<BestSellerDto[]>("/admin/dashboard/best-sellers", { params: { take, from, to } });
    return res.data;
  },
  async getLowStock(take = 10): Promise<LowStockProductDto[]> {
    const res = await api.get<LowStockProductDto[]>("/admin/dashboard/low-stock", { params: { take } });
    return res.data;
  },

  // Inventory
  async getInventory(params: { search?: string; lowStockOnly?: boolean; includeInactive?: boolean; page?: number; pageSize?: number } = {}): Promise<PagedResult<InventoryItemDto>> {
    const res = await api.get<PagedResult<InventoryItemDto>>("/admin/inventory", { params });
    return res.data;
  },
  async updateStock(productId: number, payload: { productVariantId?: number; stockQuantity?: number; delta?: number; reason?: string }): Promise<InventoryItemDto> {
    const res = await api.patch<InventoryItemDto>(`/admin/inventory/${productId}`, payload);
    return res.data;
  },
  async getInventoryMovements(params: { productId?: number; movementType?: string; page?: number; pageSize?: number } = {}): Promise<PagedResult<InventoryMovementDto>> {
    const res = await api.get<PagedResult<InventoryMovementDto>>("/admin/inventory/movements", { params });
    return res.data;
  },

  // Orders & Shipments
  async getOrders(params: { status?: string; paymentStatus?: string; search?: string; from?: string; to?: string; page?: number; pageSize?: number } = {}): Promise<PagedResult<OrderSummaryDto>> {
    const res = await api.get<PagedResult<OrderSummaryDto>>("/admin/orders", { params });
    return res.data;
  },
  async getOrder(id: number): Promise<OrderDetailDto> {
    const res = await api.get<OrderDetailDto>(`/admin/orders/${id}`);
    return res.data;
  },
  async changeOrderStatus(id: number, status: string, note?: string): Promise<OrderDetailDto> {
    const res = await api.patch<OrderDetailDto>(`/admin/orders/${id}/status`, { status, note });
    return res.data;
  },
  async assignOrder(id: number, staffUserId?: string | null, internalNotes?: string): Promise<OrderDetailDto> {
    const res = await api.patch<OrderDetailDto>(`/admin/orders/${id}/assign`, { staffUserId, internalNotes });
    return res.data;
  },
  async updateOrderNotes(id: number, internalNotes?: string): Promise<OrderDetailDto> {
    const res = await api.patch<OrderDetailDto>(`/admin/orders/${id}/notes`, { internalNotes });
    return res.data;
  },
  async createShipment(payload: { orderId: number; carrier: string; trackingNumber?: string; estimatedDeliveryAt?: string; markOrderShipped?: boolean }): Promise<ShipmentDto> {
    const res = await api.post<ShipmentDto>("/shipments", payload);
    return res.data;
  },
  async addShipmentEvent(shipmentId: number, payload: { status: string; location?: string; description: string }): Promise<ShipmentDto> {
    const res = await api.post<ShipmentDto>(`/shipments/${shipmentId}/events`, payload);
    return res.data;
  },

  // Staff, Roles, Customers, Audit
  async getRoles(): Promise<RoleInfoDto[]> {
    const res = await api.get<RoleInfoDto[]>("/admin/roles");
    return res.data;
  },
  async getStaff(): Promise<StaffMemberDto[]> {
    const res = await api.get<StaffMemberDto[]>("/admin/staff");
    return res.data;
  },
  async createStaff(payload: { fullName: string; email: string; password: string; roles: string[]; reason?: string }): Promise<StaffMemberDto> {
    const res = await api.post<StaffMemberDto>("/admin/staff", payload);
    return res.data;
  },
  async updateStaffRoles(id: string, roles: string[], reason?: string): Promise<StaffMemberDto> {
    const res = await api.put<StaffMemberDto>(`/admin/staff/${id}/roles`, { roles, reason });
    return res.data;
  },
  async updateStaffStatus(id: string, isActive: boolean, reason?: string): Promise<void> {
    await api.patch(`/admin/staff/${id}/status`, { isActive, reason });
  },
  async getCustomers(params: { search?: string; isActive?: boolean; page?: number; pageSize?: number } = {}): Promise<PagedResult<CustomerSummaryDto>> {
    const res = await api.get<PagedResult<CustomerSummaryDto>>("/admin/customers", { params });
    return res.data;
  },
  async getCustomerDetail(id: string): Promise<CustomerSummaryDto & { recentOrders: OrderSummaryDto[] }> {
    const res = await api.get(`/admin/customers/${id}`);
    return res.data;
  },
  async updateCustomerStatus(id: string, isActive: boolean, reason?: string): Promise<void> {
    await api.patch(`/admin/customers/${id}/status`, { isActive, reason });
  },
  async getAuditLogs(params: { entityType?: string; action?: string; actorEmail?: string; from?: string; to?: string; page?: number; pageSize?: number } = {}): Promise<PagedResult<AuditLogDto>> {
    const res = await api.get<PagedResult<AuditLogDto>>("/admin/audit-logs", { params });
    return res.data;
  },

  // Finance
  async getPayments(params: { provider?: string; status?: string; search?: string; page?: number; pageSize?: number } = {}): Promise<PagedResult<FinancePaymentDto>> {
    const res = await api.get<PagedResult<FinancePaymentDto>>("/admin/finance/payments", { params });
    return res.data;
  },
  async verifyPayment(paymentId: number, approve: boolean, note?: string): Promise<void> {
    await api.post(`/admin/finance/payments/${paymentId}/verify`, { approve, note });
  },
  async getRefunds(params: { page?: number; pageSize?: number } = {}): Promise<PagedResult<FinanceRefundDto>> {
    const res = await api.get<PagedResult<FinanceRefundDto>>("/admin/finance/refunds", { params });
    return res.data;
  },
  async issueRefund(orderId: number, amount: number, reason: string, returnRequestId?: number): Promise<void> {
    await api.post(`/admin/finance/orders/${orderId}/refund`, { amount, reason, returnRequestId });
  },

  // Returns
  async getReturns(params: { status?: string; page?: number; pageSize?: number } = {}): Promise<PagedResult<ReturnRequestDto>> {
    const res = await api.get<PagedResult<ReturnRequestDto>>("/returns", { params });
    return res.data;
  },
  async updateReturnStatus(id: number, payload: { status: string; restockItems?: boolean; adminNotes?: string }): Promise<ReturnRequestDto> {
    const res = await api.patch<ReturnRequestDto>(`/returns/${id}/status`, payload);
    return res.data;
  },

  // Marketing & Content & Settings
  async getCoupons(): Promise<CouponDto[]> {
    const res = await api.get<CouponDto[]>("/coupons");
    return res.data;
  },
  async createCoupon(payload: Partial<CouponDto>): Promise<CouponDto> {
    const res = await api.post<CouponDto>("/coupons", payload);
    return res.data;
  },
  async updateCoupon(id: number, payload: Partial<CouponDto>): Promise<CouponDto> {
    const res = await api.put<CouponDto>(`/coupons/${id}`, payload);
    return res.data;
  },
  async deleteCoupon(id: number): Promise<void> {
    await api.delete(`/coupons/${id}`);
  },
  async getShippingZones(includeInactive = true): Promise<ShippingZoneDto[]> {
    const res = await api.get<ShippingZoneDto[]>("/shipping-zones", { params: { includeInactive } });
    return res.data;
  },
  async saveShippingZone(id: number | null, payload: Omit<ShippingZoneDto, "id">): Promise<ShippingZoneDto> {
    if (id) {
      const res = await api.put<ShippingZoneDto>(`/shipping-zones/${id}`, payload);
      return res.data;
    }
    const res = await api.post<ShippingZoneDto>("/shipping-zones", payload);
    return res.data;
  },
  async deleteShippingZone(id: number): Promise<void> {
    await api.delete(`/shipping-zones/${id}`);
  },
  async getBanners(includeInactive = true): Promise<BannerDto[]> {
    const res = await api.get<BannerDto[]>("/content/banners", { params: { includeInactive } });
    return res.data;
  },
  async saveBanner(id: number | null, payload: Omit<BannerDto, "id">): Promise<BannerDto> {
    if (id) {
      const res = await api.put<BannerDto>(`/content/banners/${id}`, payload);
      return res.data;
    }
    const res = await api.post<BannerDto>("/content/banners", payload);
    return res.data;
  },
  async deleteBanner(id: number): Promise<void> {
    await api.delete(`/content/banners/${id}`);
  },
  async getAdminReviews(params: { status?: string; page?: number; pageSize?: number } = {}): Promise<PagedResult<ProductReviewDto>> {
    const res = await api.get<PagedResult<ProductReviewDto>>("/reviews/admin", { params });
    return res.data;
  },
  async moderateReview(id: number, status: "Approved" | "Rejected" | "Pending"): Promise<void> {
    await api.patch(`/reviews/${id}/moderate`, { status });
  },
  async getAllSettings(): Promise<SystemSettingDto[]> {
    const res = await api.get<SystemSettingDto[]>("/content/settings/all");
    return res.data;
  },
  async upsertSetting(key: string, value: string, description?: string): Promise<SystemSettingDto> {
    const res = await api.put<SystemSettingDto>(`/content/settings/${encodeURIComponent(key)}`, { value, description });
    return res.data;
  },

  // Support
  async getSupportTickets(params: { status?: string; search?: string; page?: number; pageSize?: number } = {}): Promise<PagedResult<SupportTicketDto>> {
    const res = await api.get<PagedResult<SupportTicketDto>>("/support/admin", { params });
    return res.data;
  },
  async replySupportTicket(id: number, body: string): Promise<SupportTicketDto> {
    const res = await api.post<SupportTicketDto>(`/support/tickets/${id}/messages`, { body });
    return res.data;
  },
  async updateSupportTicket(id: number, payload: { status?: string; priority?: string; assignedToUserId?: string | null }): Promise<SupportTicketDto> {
    const res = await api.patch<SupportTicketDto>(`/support/tickets/${id}`, payload);
    return res.data;
  },
};
