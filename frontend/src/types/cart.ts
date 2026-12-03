export interface CartItem {
  id?: number;
  productId: number;
  productVariantId?: number | null;
  variantName?: string | null;
  name: string;
  slug?: string;
  sku?: string;
  imageUrl?: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  stockQuantity?: number;
  isAvailable?: boolean;
  selectedColor?: string;
}

export interface CartDto {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  hasIssues: boolean;
}

export interface ShippingZoneDto {
  id: number;
  code: string;
  nameEn: string;
  nameAr: string;
  cost: number;
  freeShippingThreshold?: number | null;
  estimatedDays: string;
  isActive: boolean;
}

export interface GovernorateShipping {
  id: string;
  zoneId?: number;
  name: string;
  nameAr: string;
  shipping: number;
  freeShippingThreshold?: number | null;
  days: string;
}

export const EGYPT_GOVERNORATES: GovernorateShipping[] = [
  { id: "cairo", name: "Cairo", nameAr: "القاهرة", shipping: 50, freeShippingThreshold: 5000, days: "24-48 Hours" },
  { id: "giza", name: "Giza", nameAr: "الجيزة", shipping: 50, freeShippingThreshold: 5000, days: "24-48 Hours" },
  { id: "alex", name: "Alexandria", nameAr: "الإسكندرية", shipping: 65, freeShippingThreshold: 5000, days: "48 Hours" },
  { id: "delta", name: "Delta Governorates", nameAr: "الدلتا", shipping: 75, freeShippingThreshold: 6000, days: "48-72 Hours" },
  { id: "canal", name: "Canal Cities", nameAr: "مدن القناة", shipping: 80, freeShippingThreshold: 6000, days: "48-72 Hours" },
  { id: "upper", name: "Upper Egypt", nameAr: "صعيد مصر", shipping: 90, freeShippingThreshold: 7000, days: "3-4 Days" },
  { id: "remote", name: "Red Sea & Border Cities", nameAr: "البحر الأحمر والمناطق الحدودية", shipping: 110, freeShippingThreshold: 8000, days: "4-5 Days" },
];
