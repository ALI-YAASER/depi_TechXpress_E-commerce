export interface AddressDto {
  id: number;
  recipientName: string;
  phoneNumber: string;
  city: string;
  street: string;
  buildingNumber?: string | null;
  additionalDetails?: string | null;
  isDefault: boolean;
  isLocked: boolean;
}

export interface AddressRequest {
  recipientName: string;
  phoneNumber: string;
  city: string;
  street: string;
  buildingNumber?: string;
  additionalDetails?: string;
  isDefault?: boolean;
}

export interface OrderItemDto {
  orderItemId?: number;
  productId?: number | null;
  productVariantId?: number | null;
  name: string;
  sku?: string | null;
  variantSnapshot?: string | null;
  imageUrl?: string | null;
  warrantyMonths?: number | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusHistoryDto {
  oldStatus?: string | null;
  newStatus: string;
  changedAt: string;
  note?: string | null;
  actorName?: string | null;
  actorRole?: string | null;
}

export interface ShipmentEventDto {
  id: number;
  status: string;
  location?: string | null;
  description: string;
  occurredAt: string;
}

export interface ShipmentDto {
  id: number;
  carrier: string;
  trackingNumber?: string | null;
  status: string;
  estimatedDeliveryAt?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  events: ShipmentEventDto[];
}

export interface RefundSummaryDto {
  id: number;
  amount: number;
  currency: string;
  provider: string;
  status: string;
  reason: string;
  createdAt: string;
  completedAt?: string | null;
}

export interface OrderSummaryDto {
  id: number;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod?: string | null;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
  customerName?: string | null;
  customerEmail?: string | null;
  taxAmount?: number;
  shippingCost?: number;
  discountAmount?: number;
  assignedStaffUserId?: string | null;
}

export interface OrderDetailDto {
  id: number;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod?: string | null;
  subtotal: number;
  shippingCost: number;
  discountAmount: number;
  taxAmount?: number;
  couponCode?: string | null;
  totalAmount: number;
  createdAt: string;
  updatedAt?: string | null;
  cancellationReason?: string | null;
  assignedStaffUserId?: string | null;
  internalNotes?: string | null;
  guestEmail?: string | null;
  guestAccessToken?: string | null;
  address?: {
    recipientName: string;
    phoneNumber: string;
    city: string;
    street: string;
    buildingNumber?: string | null;
    additionalDetails?: string | null;
    governorate?: string | null;
  } | null;
  items: OrderItemDto[];
  history: OrderStatusHistoryDto[];
  shipments?: ShipmentDto[] | null;
  refunds?: RefundSummaryDto[] | null;
  customerName?: string | null;
  customerEmail?: string | null;
}
