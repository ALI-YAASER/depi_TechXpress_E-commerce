export interface ProductImageDto {
  id: number;
  imageUrl: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductSpecDto {
  name: string;
  value: string;
}

export interface ProductVariantDto {
  id: number;
  sku: string;
  barcode?: string | null;
  name: string;
  color?: string | null;
  storage?: string | null;
  memory?: string | null;
  condition: string;
  warrantyMonths: number;
  price: number;
  discountPrice?: number | null;
  finalPrice: number;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  inStock: boolean;
  isDefault: boolean;
  isActive: boolean;
}

export interface RelatedProductDto {
  id: number;
  name: string;
  slug: string;
  sku: string;
  price: number;
  discountPrice?: number | null;
  finalPrice: number;
  inStock: boolean;
  primaryImageUrl?: string | null;
  relationType: string;
}

export interface ProductListItemDto {
  id: number;
  name: string;
  slug: string;
  sku: string;
  price: number;
  discountPrice?: number | null;
  finalPrice: number;
  stockQuantity: number;
  reservedQuantity?: number;
  availableQuantity?: number;
  inStock: boolean;
  isActive?: boolean;
  brandId: number;
  brandName: string;
  categoryId: number;
  categoryName: string;
  primaryImageUrl?: string | null;
  soldCount: number;
  warrantyMonths?: number;
  condition?: string;
  averageRating?: number;
  reviewCount?: number;
  isFeatured?: boolean;
  rating?: number;
  reviewsCount?: number;
  badge?: string;
  images?: ProductImageDto[];
}

export interface ProductDetailDto {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  sku: string;
  price: number;
  discountPrice?: number | null;
  finalPrice: number;
  stockQuantity: number;
  reservedQuantity?: number;
  availableQuantity?: number;
  inStock: boolean;
  isActive: boolean;
  brandId: number;
  brandName: string;
  categoryId: number;
  categoryName: string;
  images: ProductImageDto[];
  specifications: ProductSpecDto[];
  createdAt: string;
  updatedAt?: string | null;
  warrantyMonths?: number;
  condition?: string;
  lowStockThreshold?: number | null;
  averageRating?: number;
  reviewCount?: number;
  isFeatured?: boolean;
  variants?: ProductVariantDto[] | null;
  relatedProducts?: RelatedProductDto[] | null;
  rating?: number;
  reviewsCount?: number;
  badge?: string;
  soldCount?: number;
  primaryImageUrl?: string | null;
}

export interface ProductFacetsDto {
  minPrice: number;
  maxPrice: number;
  conditions: string[];
  specifications: Record<string, string[]>;
}

export interface ProductReviewDto {
  id: number;
  productId: number;
  productName: string;
  authorName: string;
  rating: number;
  title?: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  status: string;
  createdAt: string;
}

export interface CategoryDto {
  id: number;
  name: string;
  slug: string;
  parentCategoryId?: number | null;
  isActive: boolean;
  productCount: number;
  icon?: string;
  imageUrl?: string;
  description?: string;
}

export interface BrandDto {
  id: number;
  name: string;
  logoUrl?: string | null;
  isActive: boolean;
  productCount: number;
}

export interface ProductQuery {
  search?: string;
  categoryId?: number;
  brandId?: number;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  condition?: string;
  isFeatured?: boolean;
  spec?: string[];
  sortBy?: "price" | "newest" | "name" | "popularity" | "rating" | string;
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
  includeInactive?: boolean;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}
