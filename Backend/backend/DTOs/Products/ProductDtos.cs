using System.ComponentModel.DataAnnotations;
using backend.Helpers;

namespace backend.DTOs.Products;

public class ProductQuery : PaginationParams
{
    public string? Search { get; set; }
    public int? CategoryId { get; set; }
    public int? BrandId { get; set; }
    public decimal? MinPrice { get; set; }
    public decimal? MaxPrice { get; set; }
    public bool? InStock { get; set; }
    public string? Condition { get; set; }
    public bool? IsFeatured { get; set; }
    public string[]? Spec { get; set; }
    public string? SortBy { get; set; }
    public string? SortDir { get; set; }
}

public record ProductImageDto(int Id, string ImageUrl, bool IsPrimary, int SortOrder);
public record ProductSpecDto(string Name, string Value);

public record ProductVariantDto(
    int Id,
    string Sku,
    string? Barcode,
    string Name,
    string? Color,
    string? Storage,
    string? Memory,
    string Condition,
    int WarrantyMonths,
    decimal Price,
    decimal? DiscountPrice,
    decimal FinalPrice,
    int StockQuantity,
    int ReservedQuantity,
    int AvailableQuantity,
    bool InStock,
    bool IsDefault,
    bool IsActive);

public record RelatedProductDto(
    int Id,
    string Name,
    string Slug,
    string Sku,
    decimal Price,
    decimal? DiscountPrice,
    decimal FinalPrice,
    bool InStock,
    string? PrimaryImageUrl,
    string RelationType);

public record ProductListItemDto(
    int Id, string Name, string Slug, string Sku,
    decimal Price, decimal? DiscountPrice, decimal FinalPrice,
    int StockQuantity, bool InStock,
    int BrandId, string BrandName, int CategoryId, string CategoryName,
    string? PrimaryImageUrl, int SoldCount,
    int WarrantyMonths = 12,
    string Condition = "New",
    decimal AverageRating = 0m,
    int ReviewCount = 0,
    bool IsFeatured = false,
    int ReservedQuantity = 0,
    int AvailableQuantity = 0,
    bool IsActive = true);

public record ProductDetailDto(
    int Id, string Name, string Slug, string? Description, string Sku,
    decimal Price, decimal? DiscountPrice, decimal FinalPrice,
    int StockQuantity, bool InStock, bool IsActive,
    int BrandId, string BrandName, int CategoryId, string CategoryName,
    List<ProductImageDto> Images, List<ProductSpecDto> Specifications,
    DateTime CreatedAt, DateTime? UpdatedAt,
    int WarrantyMonths = 12,
    string Condition = "New",
    int? LowStockThreshold = null,
    decimal AverageRating = 0m,
    int ReviewCount = 0,
    bool IsFeatured = false,
    int ReservedQuantity = 0,
    int AvailableQuantity = 0,
    List<ProductVariantDto>? Variants = null,
    List<RelatedProductDto>? RelatedProducts = null);

public class ProductImageRequest
{
    [Required, MaxLength(1000)] public string ImageUrl { get; set; } = string.Empty;
    public bool IsPrimary { get; set; }
    public int SortOrder { get; set; }
}

public class ProductSpecRequest
{
    [Required, MaxLength(150)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(500)] public string Value { get; set; } = string.Empty;
}

public class ProductVariantRequest
{
    public int? Id { get; set; }
    [MaxLength(100)] public string? Sku { get; set; }
    [MaxLength(100)] public string? Barcode { get; set; }
    [Required, MaxLength(150)] public string Name { get; set; } = string.Empty;
    [MaxLength(60)] public string? Color { get; set; }
    [MaxLength(60)] public string? Storage { get; set; }
    [MaxLength(60)] public string? Memory { get; set; }
    [MaxLength(30)] public string Condition { get; set; } = "New";
    [Range(0, 120)] public int WarrantyMonths { get; set; } = 12;
    [Range(0.01, 10_000_000)] public decimal Price { get; set; }
    public decimal? DiscountPrice { get; set; }
    [Range(0, 1_000_000)] public int StockQuantity { get; set; }
    public bool IsDefault { get; set; }
    public bool IsActive { get; set; } = true;
}

public class ProductRelationRequest
{
    [Range(1, int.MaxValue)] public int RelatedProductId { get; set; }
    [MaxLength(30)] public string RelationType { get; set; } = "Accessory";
}

public class ProductUpsertRequest
{
    [Required, MaxLength(250)] public string Name { get; set; } = string.Empty;
    [MaxLength(280)] public string? Slug { get; set; }
    public string? Description { get; set; }
    [MaxLength(100)] public string? Sku { get; set; }
    [Range(0.01, 10_000_000)] public decimal Price { get; set; }
    public decimal? DiscountPrice { get; set; }
    [Range(0, 1_000_000)] public int StockQuantity { get; set; }
    [Range(1, int.MaxValue)] public int CategoryId { get; set; }
    [Range(1, int.MaxValue)] public int BrandId { get; set; }
    [Range(0, 120)] public int WarrantyMonths { get; set; } = 12;
    [MaxLength(30)] public string Condition { get; set; } = "New";
    [Range(0, 10_000)] public int? LowStockThreshold { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsActive { get; set; } = true;
    public List<ProductImageRequest>? Images { get; set; }
    public List<ProductSpecRequest>? Specifications { get; set; }
    public List<ProductVariantRequest>? Variants { get; set; }
    public List<ProductRelationRequest>? Relations { get; set; }
}

public record ProductFacetsDto(
    decimal MinPrice,
    decimal MaxPrice,
    List<string> Conditions,
    Dictionary<string, List<string>> Specifications);

public record CategoryDto(int Id, string Name, string Slug, int? ParentCategoryId, bool IsActive, int ProductCount);
public class CategoryUpsertRequest
{
    [Required, MaxLength(150)] public string Name { get; set; } = string.Empty;
    [MaxLength(180)] public string? Slug { get; set; }
    public int? ParentCategoryId { get; set; }
    public bool IsActive { get; set; } = true;
}

public record BrandDto(int Id, string Name, string? LogoUrl, bool IsActive, int ProductCount);
public class BrandUpsertRequest
{
    [Required, MaxLength(150)] public string Name { get; set; } = string.Empty;
    [MaxLength(1000)] public string? LogoUrl { get; set; }
    public bool IsActive { get; set; } = true;
}
