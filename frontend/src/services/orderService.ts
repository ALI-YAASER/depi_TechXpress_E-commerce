import { api } from "../lib/axios";
import type {
  AddressDto,
  AddressRequest,
  OrderSummaryDto,
  OrderDetailDto,
} from "../types/order";
import type { ShippingZoneDto } from "../types/cart";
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
  couponCode?: string;
  shippingZoneId?: number;
  note?: string;
}

export interface CreateGuestOrderPayload {
  guestEmail: string;
  recipientName: string;
  phoneNumber: string;
  governorate?: string;
  city: string;
  street: string;
  buildingNumber?: string;
  additionalDetails?: string;
  paymentMethod: string;
  couponCode?: string;
  shippingZoneId?: number;
  items: { productId: number; productVariantId?: number | null; quantity: number }[];
}

export interface CouponValidationResponse {
  valid: boolean;
  code: string;
  discountType: string;
  discountAmount: number;
  freeShipping: boolean;
  message?: string | null;
}

export const orderService = {
  // Shipping Zones & Coupons
  async getShippingZones(): Promise<ShippingZoneDto[]> {
    const res = await api.get<ShippingZoneDto[]>("/shipping-zones");
    return res.data;
  },

  async validateCoupon(code: string, subtotal: number, shippingCost: number): Promise<CouponValidationResponse> {
    const res = await api.post<CouponValidationResponse>("/coupons/validate", {
      code,
      subtotal,
      shippingCost,
    });
    return res.data;
  },

  // Addresses
  async getAddresses(): Promise<AddressDto[]> {
    const res = await api.get<AddressDto[]>("/addresses");
    return res.data;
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
  async createOrder(payload: CreateOrderPayload, idempotencyKey?: string): Promise<OrderDetailDto> {
    const res = await api.post<OrderDetailDto>("/orders", payload, {
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    });
    return res.data;
  },

  async createGuestOrder(payload: CreateGuestOrderPayload, idempotencyKey?: string): Promise<OrderDetailDto> {
    const res = await api.post<OrderDetailDto>("/orders/guest", payload, {
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    });
    return res.data;
  },

  async trackGuestOrder(orderNumber: string, token: string): Promise<OrderDetailDto> {
    const res = await api.get<OrderDetailDto>("/orders/track", {
      params: { orderNumber, token },
    });
    return res.data;
  },

  async cancelGuestOrder(orderNumber: string, token: string, note?: string): Promise<OrderDetailDto> {
    const res = await api.post<OrderDetailDto>("/orders/track/cancel", { note }, {
      params: { orderNumber, token },
    });
    return res.data;
  },

  async getMyOrders(params: { page?: number; pageSize?: number; status?: string } = {}): Promise<PagedResult<OrderSummaryDto>> {
    const res = await api.get<PagedResult<OrderSummaryDto>>("/orders/my", { params });
    return res.data;
  },

  async getOrderById(id: number): Promise<OrderDetailDto | null> {
    const res = await api.get<OrderDetailDto>(`/orders/${id}`);
    return res.data;
  },

  async cancelOrder(id: number, note?: string): Promise<OrderDetailDto> {
    const res = await api.post<OrderDetailDto>(`/orders/${id}/cancel`, { note });
    return res.data;
  },

  async submitPaymentProof(id: number, externalReference: string, proofNote?: string): Promise<OrderDetailDto> {
    const res = await api.post<OrderDetailDto>(`/orders/${id}/payment-proof`, {
      externalReference,
      proofNote,
    });
    return res.data;
  },

  async reorder(id: number): Promise<{ addedCount: number }> {
    const res = await api.post<{ addedCount: number }>(`/orders/${id}/reorder`);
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
      cancelUrl,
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
      orderId,
    });
    return res.data;
  },

  async verifyPaymentIntent(paymentIntentId: string): Promise<VerifyStripeSessionResponse> {
    const res = await api.post<VerifyStripeSessionResponse>("/payments/stripe/verify-payment-intent", {
      paymentIntentId,
    });
    return res.data;
  },

  async verifyStripeSession(sessionId: string): Promise<VerifyStripeSessionResponse> {
    const res = await api.post<VerifyStripeSessionResponse>("/payments/stripe/verify-session", {
      sessionId,
    });
    return res.data;
  },
};
