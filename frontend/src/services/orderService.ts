import { api } from "../lib/axios";
import type {
  AddressDto,
  AddressRequest,
  OrderSummaryDto,
  OrderDetailDto
} from "../types/order";
import type { PagedResult } from "../types/product";

export interface StripeSessionResponse {
  sessionId: string;
  url: string;
}

export interface StripeConfigResponse {
  publishableKey: string;
  isConfigured: boolean;
}

export interface CreatePaymentIntentResponse {
  clientSecret: string;
  paymentIntentId: string;
  publishableKey: string;
}
export interface VerifyStripeSessionResponse {
  orderId: number;
  orderNumber: string;
  paymentStatus: string;
  orderStatus: string;
}

export interface CreateOrderPayload {
  addressId: number;
  paymentMethod: string;
}

export const orderService = {
  // Addresses
  async getAddresses(): Promise<AddressDto[]> {
    try {
      const res = await api.get<AddressDto[]>("/addresses");
      return res.data;
    } catch {
      return [];
    }
  },

  async createAddress(payload: AddressRequest): Promise<AddressDto> {
    const res = await api.post<AddressDto>("/addresses", payload);
    return res.data;
  },

  async updateAddress(id: number, payload: AddressRequest): Promise<AddressDto> {
    const res = await api.put<AddressDto>(`/addresses/${id}`, payload);
    return res.data;
  },

  async deleteAddress(id: number): Promise<void> {
    await api.delete(`/addresses/${id}`);
  },

  // Orders
  async createOrder(payload: CreateOrderPayload): Promise<OrderDetailDto> {
    const res = await api.post<OrderDetailDto>("/orders", payload);
    return res.data;
  },

  async getMyOrders(params: { page?: number; pageSize?: number; status?: string } = {}): Promise<PagedResult<OrderSummaryDto>> {
    try {
      const res = await api.get<PagedResult<OrderSummaryDto>>("/orders/my", { params });
      return res.data;
    } catch {
      return { items: [], page: 1, pageSize: 10, totalCount: 0 };
    }
  },

  async getOrderById(id: number): Promise<OrderDetailDto | null> {
    try {
      const res = await api.get<OrderDetailDto>(`/orders/${id}`);
      return res.data;
    } catch {
      return null;
    }
  },

  async cancelOrder(id: number, note?: string): Promise<OrderDetailDto> {
    const res = await api.post<OrderDetailDto>(`/orders/${id}/cancel`, { note });
    return res.data;
  },

  // Stripe Payments
  async createStripeCheckoutSession(
    orderId: number,
    successUrl?: string,
    cancelUrl?: string
  ): Promise<StripeSessionResponse> {
    const res = await api.post<StripeSessionResponse>("/payments/stripe/create-checkout-session", {
      orderId,
      successUrl,
      cancelUrl
    });
    return res.data;
  },

  async getStripeConfig(): Promise<StripeConfigResponse> {
    try {
      const res = await api.get<StripeConfigResponse>("/payments/stripe/config");
      return res.data;
    } catch {
      return { publishableKey: "", isConfigured: false };
    }
  },

  async createPaymentIntent(orderId: number): Promise<CreatePaymentIntentResponse> {
    const res = await api.post<CreatePaymentIntentResponse>("/payments/stripe/create-payment-intent", {
      orderId
    });
    return res.data;
  },

  async verifyPaymentIntent(paymentIntentId: string): Promise<VerifyStripeSessionResponse> {
    const res = await api.post<VerifyStripeSessionResponse>("/payments/stripe/verify-payment-intent", {
      paymentIntentId
    });
    return res.data;
  },
  async verifyStripeSession(sessionId: string): Promise<VerifyStripeSessionResponse> {
    const res = await api.post<VerifyStripeSessionResponse>("/payments/stripe/verify-session", {
      sessionId
    });
    return res.data;
  }
};
