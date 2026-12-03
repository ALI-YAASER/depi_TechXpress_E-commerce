import { api } from "../lib/axios";
import type { ProductListItemDto } from "../types/product";

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsFeed {
  unreadCount: number;
  items: NotificationItem[];
}

export interface ReturnRequestItem {
  id: number;
  orderItemId: number;
  productName: string;
  sku?: string | null;
  quantity: number;
  conditionNotes?: string | null;
}

export interface ReturnRequestDto {
  id: number;
  rmaNumber: string;
  orderId: number;
  orderNumber: string;
  customerEmail?: string | null;
  type: string;
  status: string;
  reason: string;
  customerNotes?: string | null;
  adminNotes?: string | null;
  restockItems: boolean;
  createdAt: string;
  updatedAt?: string | null;
  items: ReturnRequestItem[];
}

export interface SupportMessageDto {
  id: number;
  senderName: string;
  isStaff: boolean;
  body: string;
  createdAt: string;
}

export interface SupportTicketDto {
  id: number;
  ticketNumber: string;
  userId?: string | null;
  guestEmail?: string | null;
  orderId?: number | null;
  subject: string;
  category: string;
  status: string;
  priority: string;
  assignedToUserId?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  messages: SupportMessageDto[];
}

export const enterpriseService = {
  // Wishlist
  async getWishlist(): Promise<ProductListItemDto[]> {
    const res = await api.get<ProductListItemDto[]>("/wishlist");
    return res.data;
  },

  async addToWishlist(productId: number): Promise<void> {
    await api.post(`/wishlist/${productId}`);
  },

  async removeFromWishlist(productId: number): Promise<void> {
    await api.delete(`/wishlist/${productId}`);
  },

  async mergeWishlist(productIds: number[]): Promise<ProductListItemDto[]> {
    const res = await api.post<ProductListItemDto[]>("/wishlist/merge", { productIds });
    return res.data;
  },

  // Notifications
  async getNotifications(take = 25): Promise<NotificationsFeed> {
    const res = await api.get<NotificationsFeed>("/notifications", { params: { take } });
    return res.data;
  },

  async markNotificationRead(id: number): Promise<void> {
    await api.patch(`/notifications/${id}/read`);
  },

  async markAllNotificationsRead(): Promise<void> {
    await api.post("/notifications/read-all");
  },

  // Returns & Warranty
  async createReturnRequest(payload: {
    orderId: number;
    type: "Return" | "Replacement" | "Exchange" | "WarrantyClaim";
    reason: string;
    customerNotes?: string;
    items: { orderItemId: number; quantity: number; conditionNotes?: string }[];
  }): Promise<ReturnRequestDto> {
    const res = await api.post<ReturnRequestDto>("/returns", payload);
    return res.data;
  },

  async getMyReturns(): Promise<ReturnRequestDto[]> {
    const res = await api.get<ReturnRequestDto[]>("/returns/my");
    return res.data;
  },

  async cancelReturnByOrder(orderId: number): Promise<{ message: string; orderStatus: string }> {
    const res = await api.post<{ message: string; orderStatus: string }>(`/returns/order/${orderId}/cancel`);
    return res.data;
  },

  // Support Tickets
  async createSupportTicket(payload: {
    guestEmail?: string;
    orderId?: number;
    subject: string;
    category: string;
    message: string;
  }): Promise<SupportTicketDto> {
    const res = await api.post<SupportTicketDto>("/support/tickets", payload);
    return res.data;
  },

  async getMyTickets(): Promise<SupportTicketDto[]> {
    const res = await api.get<SupportTicketDto[]>("/support/my");
    return res.data;
  },

  async addTicketMessage(ticketId: number, body: string): Promise<SupportTicketDto> {
    const res = await api.post<SupportTicketDto>(`/support/tickets/${ticketId}/messages`, { body });
    return res.data;
  },
};
