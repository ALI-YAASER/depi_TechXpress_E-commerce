import { api } from "../lib/axios";
import type {
  ProductListItemDto,
  ProductDetailDto,
  CategoryDto,
  BrandDto,
  ProductQuery,
  PagedResult,
  ProductFacetsDto,
  ProductReviewDto,
} from "../types/product";

export interface ProductVariantPayload {
  id?: number;
  sku?: string;
  barcode?: string;
  name: string;
  color?: string;
  storage?: string;
  memory?: string;
  condition: string;
  warrantyMonths: number;
  price: number;
  discountPrice?: number | null;
  stockQuantity: number;
  isDefault: boolean;
  isActive: boolean;
}

export interface ProductUpsertPayload {
  name: string;
  slug?: string;
  description?: string;
  sku?: string;
  price: number;
  discountPrice?: number | null;
  stockQuantity: number;
  categoryId: number;
  brandId: number;
  warrantyMonths?: number;
  condition?: string;
  lowStockThreshold?: number | null;
  isFeatured?: boolean;
  isActive?: boolean;
  images?: { imageUrl: string; isPrimary: boolean; sortOrder: number }[];
  specifications?: { name: string; value: string }[];
  variants?: ProductVariantPayload[];
  relations?: { relatedProductId: number; relationType: string }[];
}

export const productService = {
  async getProducts(query: ProductQuery = {}): Promise<PagedResult<ProductListItemDto>> {
    const res = await api.get<PagedResult<ProductListItemDto>>("/products", {
      params: query,
      paramsSerializer: { indexes: null },
    });
    return res.data;
  },

  async getFacets(params: { categoryId?: number; brandId?: number; search?: string } = {}): Promise<ProductFacetsDto> {
    const res = await api.get<ProductFacetsDto>("/products/facets", { params });
    return res.data;
  },

  async compareProducts(ids: number[]): Promise<ProductDetailDto[]> {
    if (ids.length === 0) return [];
    const res = await api.get<ProductDetailDto[]>("/products/compare", {
      params: { ids: ids.join(",") },
    });
    return res.data;
  },

  async getProductById(id: number): Promise<ProductDetailDto | null> {
    const res = await api.get<ProductDetailDto>(`/products/${id}`);
    return res.data;
  },

  async getProductBySlug(slug: string): Promise<ProductDetailDto | null> {
    const res = await api.get<ProductDetailDto>(`/products/slug/${encodeURIComponent(slug)}`);
    return res.data;
  },

  async getCategories(includeInactive = false): Promise<CategoryDto[]> {
    const res = await api.get<CategoryDto[]>("/categories", {
      params: { includeInactive },
    });
    return res.data;
  },

  async getBrands(includeInactive = false): Promise<BrandDto[]> {
    const res = await api.get<BrandDto[]>("/brands", {
      params: { includeInactive },
    });
    return res.data;
  },

  async createProduct(payload: ProductUpsertPayload): Promise<ProductDetailDto> {
    const res = await api.post<ProductDetailDto>("/products", payload);
    return res.data;
  },

  async updateProduct(id: number, payload: ProductUpsertPayload): Promise<ProductDetailDto> {
    const res = await api.put<ProductDetailDto>(`/products/${id}`, payload);
    return res.data;
  },

  async deleteProduct(id: number): Promise<void> {
    await api.delete(`/products/${id}`);
  },

  async getReviews(productId: number, page = 1, pageSize = 10): Promise<{
    items: ProductReviewDto[];
    page: number;
    pageSize: number;
    totalCount: number;
    distribution: Record<number, number>;
  }> {
    const res = await api.get(`/reviews/product/${productId}`, { params: { page, pageSize } });
    return res.data;
  },

  async submitReview(payload: { productId: number; rating: number; title?: string; comment: string }): Promise<ProductReviewDto> {
    const res = await api.post<ProductReviewDto>("/reviews", payload);
    return res.data;
  },

  async getBanners(): Promise<Array<{
    id: number;
    titleEn: string;
    titleAr: string;
    subtitleEn?: string | null;
    subtitleAr?: string | null;
    imageUrl?: string | null;
    linkUrl?: string | null;
    placement: string;
  }>> {
    const res = await api.get("/content/banners");
    return res.data;
  },

  async getPublicSettings(): Promise<Record<string, string>> {
    const res = await api.get<Record<string, string>>("/content/settings");
    return res.data;
  },
};
