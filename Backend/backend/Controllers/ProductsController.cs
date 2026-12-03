using System.Security.Claims;
using backend.Data;
using backend.DTOs.Products;
using backend.Helpers;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

[ApiController]
[Route("api/products")]
public class ProductsController : ControllerBase
{
    private readonly TechXpressDbContext _db;
    private readonly AuditLogService _audit;
    private readonly InventoryService _inventory;

    public ProductsController(TechXpressDbContext db, AuditLogService audit, InventoryService inventory)
    {
        _db = db;
        _audit = audit;
        _inventory = inventory;
    }

    private bool CanViewInactive => Permissions.UserHasPermission(User, Permissions.ProductsView) ||
                                    Permissions.UserHasPermission(User, Permissions.ProductsManage);

    [HttpGet]
    public async Task<ActionResult<PagedResult<ProductListItemDto>>> List(
        [FromQuery] ProductQuery query, [FromQuery] bool includeInactive = false)
    {
        if (query.MinPrice < 0 || query.MaxPrice < 0 || query.MinPrice > query.MaxPrice)
            return BadRequest(ApiResponse.Fail("Invalid price range."));
        if (query.Spec is { Length: > 10 })
            return BadRequest(ApiResponse.Fail("At most 10 specification filters are allowed."));

        var q = _db.Products.AsNoTracking().AsQueryable();

        if (!(includeInactive && CanViewInactive)) q = q.Where(p => p.IsActive);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim();
            if (s.Length > 100) s = s[..100];
            q = q.Where(p => p.Name.Contains(s) || (p.Description != null && p.Description.Contains(s)) ||
                             p.Sku.Contains(s) || p.Brand.Name.Contains(s) ||
                             p.Variants.Any(v => v.IsActive && v.Sku.Contains(s)));
        }
        if (query.CategoryId is int cat) q = q.Where(p => p.CategoryId == cat);
        if (query.BrandId is int brand) q = q.Where(p => p.BrandId == brand);
        if (query.MinPrice is decimal minP) q = q.Where(p => (p.DiscountPrice ?? p.Price) >= minP);
        if (query.MaxPrice is decimal maxP) q = q.Where(p => (p.DiscountPrice ?? p.Price) <= maxP);
        if (query.InStock == true) q = q.Where(p => (p.StockQuantity - p.ReservedQuantity) > 0);
        if (!string.IsNullOrWhiteSpace(query.Condition))
        {
            var cond = query.Condition.Trim();
            q = q.Where(p => p.Condition == cond);
        }
        if (query.IsFeatured is bool feat) q = q.Where(p => p.IsFeatured == feat);

        if (query.Spec is { Length: > 0 })
        {
            foreach (var raw in query.Spec)
            {
                var idx = raw.IndexOf(':');
                if (idx <= 0 || idx == raw.Length - 1)
                    return BadRequest(ApiResponse.Fail($"Invalid spec filter '{raw}'. Use Name:Value."));
                var specName = raw[..idx].Trim();
                var specValue = raw[(idx + 1)..].Trim();
                q = q.Where(p => p.ProductSpecifications.Any(s => s.Name == specName && s.Value == specValue));
            }
        }

        var sortBy = query.SortBy?.Trim().ToLowerInvariant();
        var desc = query.SortDir?.ToLowerInvariant() switch
        {
            "desc" => true,
            "asc" => false,
            _ => sortBy is "price" or "name" ? false : true
        };

        IOrderedQueryable<Product> ordered;
        switch (sortBy)
        {
            case "price":
                ordered = desc ? q.OrderByDescending(p => p.DiscountPrice ?? p.Price)
                               : q.OrderBy(p => p.DiscountPrice ?? p.Price);
                break;
            case "name":
                ordered = desc ? q.OrderByDescending(p => p.Name) : q.OrderBy(p => p.Name);
                break;
            case "rating":
                ordered = desc ? q.OrderByDescending(p => p.AverageRating).ThenByDescending(p => p.ReviewCount)
                               : q.OrderBy(p => p.AverageRating);
                break;
            case "popularity":
                ordered = desc
                    ? q.OrderByDescending(p => p.OrderItems.Where(oi => oi.Order.Status != "Cancelled").Sum(oi => (int?)oi.Quantity) ?? 0)
                    : q.OrderBy(p => p.OrderItems.Where(oi => oi.Order.Status != "Cancelled").Sum(oi => (int?)oi.Quantity) ?? 0);
                break;
            default:
                ordered = desc ? q.OrderByDescending(p => p.IsFeatured).ThenByDescending(p => p.CreatedAt)
                               : q.OrderBy(p => p.CreatedAt);
                break;
        }
        ordered = ordered.ThenBy(p => p.Id);

        var total = await q.CountAsync();
        var items = await ordered
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .Select(p => new ProductListItemDto(
                p.Id, p.Name, p.Slug, p.Sku,
                p.Price, p.DiscountPrice, p.DiscountPrice ?? p.Price,
                p.StockQuantity, (p.StockQuantity - p.ReservedQuantity) > 0,
                p.BrandId, p.Brand.Name, p.CategoryId, p.Category.Name,
                p.ProductImages.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.SortOrder)
                    .Select(i => i.ImageUrl).FirstOrDefault(),
                p.OrderItems.Where(oi => oi.Order.Status != "Cancelled").Sum(oi => (int?)oi.Quantity) ?? 0,
                p.WarrantyMonths,
                p.Condition,
                p.AverageRating,
                p.ReviewCount,
                p.IsFeatured,
                p.ReservedQuantity,
                p.StockQuantity > p.ReservedQuantity ? p.StockQuantity - p.ReservedQuantity : 0,
                p.IsActive))
            .ToListAsync();

        return Ok(new PagedResult<ProductListItemDto>
        { Items = items, Page = query.Page, PageSize = query.PageSize, TotalCount = total });
    }

    [HttpGet("facets")]
    public async Task<ActionResult<ProductFacetsDto>> GetFacets([FromQuery] int? categoryId, [FromQuery] int? brandId, [FromQuery] string? search)
    {
        var q = _db.Products.AsNoTracking().Where(p => p.IsActive);
        if (categoryId is int cat) q = q.Where(p => p.CategoryId == cat);
        if (brandId is int brand) q = q.Where(p => p.BrandId == brand);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            q = q.Where(p => p.Name.Contains(s) || p.Sku.Contains(s) || p.Brand.Name.Contains(s));
        }

        var prices = await q.Select(p => p.DiscountPrice ?? p.Price).ToListAsync();
        var minPrice = prices.Count > 0 ? prices.Min() : 0m;
        var maxPrice = prices.Count > 0 ? prices.Max() : 0m;

        var conditions = await q.Select(p => p.Condition).Distinct().OrderBy(c => c).ToListAsync();

        var productIds = q.Select(p => p.Id);
        var specsRaw = await _db.ProductSpecifications.AsNoTracking()
            .Where(s => productIds.Contains(s.ProductId))
            .GroupBy(s => s.Name)
            .Select(g => new { Name = g.Key, Values = g.Select(x => x.Value).Distinct().Take(15).ToList(), Count = g.Count() })
            .OrderByDescending(x => x.Count)
            .Take(8)
            .ToListAsync();

        var specs = specsRaw.ToDictionary(x => x.Name, x => x.Values.OrderBy(v => v).ToList());
        return Ok(new ProductFacetsDto(minPrice, maxPrice, conditions, specs));
    }

    [HttpGet("compare")]
    public async Task<ActionResult<List<ProductDetailDto>>> Compare([FromQuery] string ids)
    {
        if (string.IsNullOrWhiteSpace(ids)) return BadRequest(ApiResponse.Fail("Provide comma-separated product ids."));
        var parsedIds = ids.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(s => int.TryParse(s, out var id) ? id : 0)
            .Where(id => id > 0)
            .Distinct()
            .Take(6)
            .ToList();

        if (parsedIds.Count == 0) return BadRequest(ApiResponse.Fail("No valid product IDs supplied."));

        var items = await ProjectDetail(_db.Products.AsNoTracking().Where(p => parsedIds.Contains(p.Id) && p.IsActive), false)
            .ToListAsync();

        var ordered = parsedIds.Select(id => items.FirstOrDefault(x => x.Id == id)).Where(x => x is not null).Cast<ProductDetailDto>().ToList();
        return Ok(ordered);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ProductDetailDto>> GetById(int id)
    {
        var dto = await ProjectDetail(_db.Products.AsNoTracking().Where(p => p.Id == id), CanViewInactive).FirstOrDefaultAsync();
        if (dto is not null && (dto.IsActive || CanViewInactive))
            dto = await AttachRelationsAsync(dto);
        return VisibleOrNotFound(dto);
    }

    [HttpGet("slug/{slug}")]
    public async Task<ActionResult<ProductDetailDto>> GetBySlug(string slug)
    {
        var dto = await ProjectDetail(_db.Products.AsNoTracking().Where(p => p.Slug == slug), CanViewInactive).FirstOrDefaultAsync();
        if (dto is not null && (dto.IsActive || CanViewInactive))
            dto = await AttachRelationsAsync(dto);
        return VisibleOrNotFound(dto);
    }

    [Authorize(Policy = Permissions.ProductsManage)]
    [HttpPost]
    public async Task<IActionResult> Create(ProductUpsertRequest req)
    {
        var error = await ValidateAsync(req, null);
        if (error is not null) return error;

        var slug = await ResolveSlugAsync(req.Slug, req.Name, null);
        if (slug is null) return Conflict(ApiResponse.Fail("A product with this slug already exists."));

        var product = new Product { CreatedAt = DateTime.UtcNow, Slug = slug };
        ApplyScalars(product, req);
        product.Sku = await ResolveSkuAsync(req.Sku, req.BrandId, req.Name, null);
        AddChildren(product, req);

        _db.Products.Add(product);
        await _db.SaveChangesAsync();

        if (req.Relations is { Count: > 0 })
        {
            await SyncRelationsAsync(product.Id, req.Relations);
            await _db.SaveChangesAsync();
        }

        if (product.StockQuantity > 0)
        {
            await _inventory.RecordManualAdjustmentAsync(
                product.Id, null, product.StockQuantity, product.StockQuantity, 0,
                User.FindFirstValue(ClaimTypes.NameIdentifier), "Initial stock on product creation");
        }

        await _audit.LogAsync(
            User.FindFirstValue(ClaimTypes.NameIdentifier),
            User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            "ProductCreated", "Product", product.Id.ToString(),
            null, new { product.Name, product.Sku, product.Price, product.StockQuantity, product.WarrantyMonths, product.Condition }, null,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        var dto = await ProjectDetail(_db.Products.AsNoTracking().Where(p => p.Id == product.Id), true).FirstAsync();
        dto = await AttachRelationsAsync(dto);
        return CreatedAtAction(nameof(GetById), new { id = product.Id }, dto);
    }

    [Authorize(Policy = Permissions.ProductsManage)]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ProductUpsertRequest req)
    {
        var product = await _db.Products
            .Include(p => p.ProductImages)
            .Include(p => p.ProductSpecifications)
            .Include(p => p.Variants)
            .FirstOrDefaultAsync(p => p.Id == id);
        if (product is null) return NotFound(ApiResponse.Fail("Product not found."));

        var error = await ValidateAsync(req, id);
        if (error is not null) return error;

        var prevStock = product.StockQuantity;
        var before = new { product.Name, product.Sku, product.Price, product.DiscountPrice, product.StockQuantity, product.IsActive, product.Condition, product.WarrantyMonths };

        if (!string.IsNullOrWhiteSpace(req.Slug))
        {
            var slug = await ResolveSlugAsync(req.Slug, req.Name, id);
            if (slug is null) return Conflict(ApiResponse.Fail("A product with this slug already exists."));
            product.Slug = slug;
        }

        ApplyScalars(product, req);
        product.UpdatedAt = DateTime.UtcNow;

        await using var tx = await _db.Database.BeginTransactionAsync();
        if (req.Images is not null) _db.ProductImages.RemoveRange(product.ProductImages);
        if (req.Specifications is not null) _db.ProductSpecifications.RemoveRange(product.ProductSpecifications);
        await _db.SaveChangesAsync();

        AddChildren(product, req);
        await SyncVariantsAsync(product, req.Variants);
        if (req.Relations is not null)
            await SyncRelationsAsync(product.Id, req.Relations);

        await _db.SaveChangesAsync();

        if (product.StockQuantity != prevStock)
        {
            await _inventory.RecordManualAdjustmentAsync(
                product.Id, null, product.StockQuantity - prevStock, product.StockQuantity, product.ReservedQuantity,
                User.FindFirstValue(ClaimTypes.NameIdentifier), "Stock updated via product editor");
        }

        await tx.CommitAsync();

        await _audit.LogAsync(
            User.FindFirstValue(ClaimTypes.NameIdentifier),
            User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            "ProductUpdated", "Product", id.ToString(),
            before,
            new { product.Name, product.Sku, product.Price, product.DiscountPrice, product.StockQuantity, product.IsActive, product.Condition, product.WarrantyMonths },
            null,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        var dto = await ProjectDetail(_db.Products.AsNoTracking().Where(p => p.Id == id), true).FirstAsync();
        dto = await AttachRelationsAsync(dto);
        return Ok(dto);
    }

    [Authorize(Policy = Permissions.ProductsManage)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var product = await _db.Products
            .Include(p => p.ProductImages).Include(p => p.ProductSpecifications).Include(p => p.CartItems).Include(p => p.Variants)
            .FirstOrDefaultAsync(p => p.Id == id);
        if (product is null) return NotFound(ApiResponse.Fail("Product not found."));

        var wasSold = await _db.OrderItems.AnyAsync(oi => oi.ProductId == id);
        if (wasSold)
        {
            product.IsActive = false;
            product.UpdatedAt = DateTime.UtcNow;
        }
        else
        {
            _db.CartItems.RemoveRange(product.CartItems);
            _db.ProductImages.RemoveRange(product.ProductImages);
            _db.ProductSpecifications.RemoveRange(product.ProductSpecifications);
            _db.ProductVariants.RemoveRange(product.Variants);
            var relations = await _db.ProductRelations.Where(r => r.ProductId == id || r.RelatedProductId == id).ToListAsync();
            _db.ProductRelations.RemoveRange(relations);
            _db.Products.Remove(product);
        }
        await _db.SaveChangesAsync();

        await _audit.LogAsync(
            User.FindFirstValue(ClaimTypes.NameIdentifier),
            User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            wasSold ? "ProductArchived" : "ProductDeleted", "Product", id.ToString(),
            new { product.Name, product.Sku }, null, null,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return NoContent();
    }

    [Authorize(Policy = Permissions.ProductsManage)]
    [HttpPost("{id:int}/images")]
    public async Task<IActionResult> AddImage(int id, ProductImageRequest req)
    {
        if (!await _db.Products.AnyAsync(p => p.Id == id)) return NotFound(ApiResponse.Fail("Product not found."));
        if (!IsValidImageUrl(req.ImageUrl)) return BadRequest(ApiResponse.Fail("ImageUrl must be an http(s) URL or start with '/'."));

        var existing = await _db.ProductImages.Where(i => i.ProductId == id).ToListAsync();
        var makePrimary = req.IsPrimary || existing.Count == 0;
        if (makePrimary) foreach (var i in existing) i.IsPrimary = false;

        var image = new ProductImage
        {
            ProductId = id,
            ImageUrl = req.ImageUrl.Trim(),
            IsPrimary = makePrimary,
            SortOrder = existing.Count == 0 ? 0 : existing.Max(i => i.SortOrder) + 1
        };
        _db.ProductImages.Add(image);
        await _db.SaveChangesAsync();
        return StatusCode(StatusCodes.Status201Created,
            new ProductImageDto(image.Id, image.ImageUrl, image.IsPrimary, image.SortOrder));
    }

    [Authorize(Policy = Permissions.ProductsManage)]
    [HttpDelete("{id:int}/images/{imageId:int}")]
    public async Task<IActionResult> DeleteImage(int id, int imageId)
    {
        var image = await _db.ProductImages.FirstOrDefaultAsync(i => i.Id == imageId && i.ProductId == id);
        if (image is null) return NotFound(ApiResponse.Fail("Image not found."));
        var wasPrimary = image.IsPrimary;
        _db.ProductImages.Remove(image);
        await _db.SaveChangesAsync();

        if (wasPrimary)
        {
            var next = await _db.ProductImages.Where(i => i.ProductId == id).OrderBy(i => i.SortOrder).FirstOrDefaultAsync();
            if (next is not null) { next.IsPrimary = true; await _db.SaveChangesAsync(); }
        }
        return NoContent();
    }

    // ---------------- helpers ----------------

    private ActionResult<ProductDetailDto> VisibleOrNotFound(ProductDetailDto? dto)
    {
        if (dto is null || (!dto.IsActive && !CanViewInactive))
            return NotFound(ApiResponse.Fail("Product not found."));
        return Ok(dto);
    }

    private static IQueryable<ProductDetailDto> ProjectDetail(IQueryable<Product> q, bool includeInactiveVariants) =>
        q.Select(p => new ProductDetailDto(
            p.Id, p.Name, p.Slug, p.Description, p.Sku,
            p.Price, p.DiscountPrice, p.DiscountPrice ?? p.Price,
            p.StockQuantity, (p.StockQuantity - p.ReservedQuantity) > 0, p.IsActive,
            p.BrandId, p.Brand.Name, p.CategoryId, p.Category.Name,
            p.ProductImages.OrderBy(i => i.SortOrder)
                .Select(i => new ProductImageDto(i.Id, i.ImageUrl, i.IsPrimary, i.SortOrder)).ToList(),
            p.ProductSpecifications.OrderBy(s => s.Name)
                .Select(s => new ProductSpecDto(s.Name, s.Value)).ToList(),
            p.CreatedAt, p.UpdatedAt,
            p.WarrantyMonths,
            p.Condition,
            p.LowStockThreshold,
            p.AverageRating,
            p.ReviewCount,
            p.IsFeatured,
            p.ReservedQuantity,
            p.StockQuantity > p.ReservedQuantity ? p.StockQuantity - p.ReservedQuantity : 0,
            p.Variants
                .Where(v => includeInactiveVariants || v.IsActive)
                .OrderByDescending(v => v.IsDefault)
                .ThenBy(v => v.Id)
                .Select(v => new ProductVariantDto(
                    v.Id, v.Sku, v.Barcode, v.Name, v.Color, v.Storage, v.Memory,
                    v.Condition, v.WarrantyMonths, v.Price, v.DiscountPrice, v.DiscountPrice ?? v.Price,
                    v.StockQuantity, v.ReservedQuantity,
                    v.StockQuantity > v.ReservedQuantity ? v.StockQuantity - v.ReservedQuantity : 0,
                    (v.StockQuantity - v.ReservedQuantity) > 0,
                    v.IsDefault, v.IsActive))
                .ToList(),
            null));

    private async Task<ProductDetailDto> AttachRelationsAsync(ProductDetailDto dto)
    {
        var relations = await _db.ProductRelations.AsNoTracking()
            .Where(r => r.ProductId == dto.Id && r.RelatedProduct.IsActive)
            .Select(r => new RelatedProductDto(
                r.RelatedProduct.Id,
                r.RelatedProduct.Name,
                r.RelatedProduct.Slug,
                r.RelatedProduct.Sku,
                r.RelatedProduct.Price,
                r.RelatedProduct.DiscountPrice,
                r.RelatedProduct.DiscountPrice ?? r.RelatedProduct.Price,
                (r.RelatedProduct.StockQuantity - r.RelatedProduct.ReservedQuantity) > 0,
                r.RelatedProduct.ProductImages.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.SortOrder)
                    .Select(i => i.ImageUrl).FirstOrDefault(),
                r.RelationType))
            .ToListAsync();

        return dto with { RelatedProducts = relations };
    }

    private static bool IsValidImageUrl(string url)
    {
        url = url.Trim();
        if (url.StartsWith('/')) return true;
        return Uri.TryCreate(url, UriKind.Absolute, out var u) &&
               (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps);
    }

    private async Task<IActionResult?> ValidateAsync(ProductUpsertRequest r, int? existingId)
    {
        if (r.DiscountPrice is decimal d && (d <= 0 || d >= r.Price))
            return BadRequest(ApiResponse.Fail("DiscountPrice must be greater than 0 and less than Price."));
        if (!await _db.Brands.AnyAsync(b => b.Id == r.BrandId))
            return BadRequest(ApiResponse.Fail("Brand does not exist."));
        if (!await _db.Categories.AnyAsync(c => c.Id == r.CategoryId))
            return BadRequest(ApiResponse.Fail("Category does not exist."));

        if (!string.IsNullOrWhiteSpace(r.Sku))
        {
            var sku = r.Sku.Trim();
            var ignore = existingId ?? 0;
            if (await _db.Products.AnyAsync(p => p.Sku == sku && p.Id != ignore))
                return Conflict(ApiResponse.Fail("A product with this SKU already exists."));
        }

        if (r.Specifications is not null)
        {
            var names = r.Specifications.Select(s => s.Name.Trim().ToLowerInvariant()).ToList();
            if (names.Any(string.IsNullOrEmpty) || r.Specifications.Any(s => string.IsNullOrWhiteSpace(s.Value)))
                return BadRequest(ApiResponse.Fail("Specification name and value cannot be empty."));
            if (names.Distinct().Count() != names.Count)
                return BadRequest(ApiResponse.Fail("Duplicate specification names are not allowed."));
        }
        if (r.Images is not null && r.Images.Any(i => !IsValidImageUrl(i.ImageUrl)))
            return BadRequest(ApiResponse.Fail("Every ImageUrl must be an http(s) URL or start with '/'."));

        if (r.Variants is not null)
        {
            foreach (var v in r.Variants)
            {
                if (v.DiscountPrice is decimal vd && (vd <= 0 || vd >= v.Price))
                    return BadRequest(ApiResponse.Fail($"Variant '{v.Name}' DiscountPrice must be > 0 and < Price."));
            }
            var reqSkus = r.Variants.Where(v => !string.IsNullOrWhiteSpace(v.Sku))
                .Select(v => v.Sku!.Trim().ToUpperInvariant()).ToList();
            if (reqSkus.Distinct().Count() != reqSkus.Count)
                return BadRequest(ApiResponse.Fail("Duplicate variant SKUs in request."));
        }

        return null;
    }

    private async Task<string?> ResolveSlugAsync(string? requested, string name, int? ignoreId)
    {
        var ignore = ignoreId ?? 0;
        var explicitSlug = !string.IsNullOrWhiteSpace(requested);
        var baseSlug = SlugHelper.Slugify(explicitSlug ? requested! : name, 270);
        if (baseSlug.Length == 0) baseSlug = "product";

        if (explicitSlug)
            return await _db.Products.AnyAsync(p => p.Slug == baseSlug && p.Id != ignore) ? null : baseSlug;

        var slug = baseSlug;
        var n = 2;
        while (await _db.Products.AnyAsync(p => p.Slug == slug && p.Id != ignore)) slug = $"{baseSlug}-{n++}";
        return slug;
    }

    private async Task<string> ResolveSkuAsync(string? requested, int brandId, string name, int? ignoreId)
    {
        var ignore = ignoreId ?? 0;
        if (!string.IsNullOrWhiteSpace(requested))
            return requested.Trim().ToUpperInvariant();

        var brandName = await _db.Brands.Where(b => b.Id == brandId).Select(b => b.Name).FirstOrDefaultAsync() ?? "TXP";
        var brandCode = new string(brandName.Where(char.IsLetterOrDigit).Take(4).ToArray()).ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(brandCode)) brandCode = "TXP";

        var nameClean = new string(name.Where(char.IsLetterOrDigit).Take(4).ToArray()).ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(nameClean)) nameClean = "PROD";

        string candidate;
        do
        {
            var randomNum = System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 999999);
            candidate = $"{brandCode}-{nameClean}-{randomNum}";
        } while (await _db.Products.AnyAsync(p => p.Sku == candidate && p.Id != ignore));

        return candidate;
    }

    private static void ApplyScalars(Product p, ProductUpsertRequest r)
    {
        p.Name = r.Name.Trim();
        p.Description = r.Description?.Trim();
        if (!string.IsNullOrWhiteSpace(r.Sku)) p.Sku = r.Sku.Trim().ToUpperInvariant();
        p.Price = r.Price;
        p.DiscountPrice = r.DiscountPrice;
        p.StockQuantity = r.StockQuantity;
        p.CategoryId = r.CategoryId;
        p.BrandId = r.BrandId;
        p.WarrantyMonths = r.WarrantyMonths;
        p.Condition = string.IsNullOrWhiteSpace(r.Condition) ? "New" : r.Condition.Trim();
        p.LowStockThreshold = r.LowStockThreshold;
        p.IsFeatured = r.IsFeatured;
        p.IsActive = r.IsActive;
    }

    private static void AddChildren(Product p, ProductUpsertRequest r)
    {
        if (r.Specifications is not null)
            foreach (var s in r.Specifications)
                p.ProductSpecifications.Add(new ProductSpecification { Name = s.Name.Trim(), Value = s.Value.Trim() });

        if (r.Images is not null)
        {
            var primaryIndex = r.Images.FindIndex(i => i.IsPrimary);
            if (primaryIndex < 0 && r.Images.Count > 0) primaryIndex = 0;
            for (var i = 0; i < r.Images.Count; i++)
                p.ProductImages.Add(new ProductImage
                {
                    ImageUrl = r.Images[i].ImageUrl.Trim(),
                    IsPrimary = i == primaryIndex,
                    SortOrder = r.Images[i].SortOrder
                });
        }

        if (p.Id == 0 && r.Variants is { Count: > 0 })
        {
            var defaultIdx = r.Variants.FindIndex(v => v.IsDefault);
            if (defaultIdx < 0) defaultIdx = 0;
            for (var i = 0; i < r.Variants.Count; i++)
            {
                var vr = r.Variants[i];
                var vSku = !string.IsNullOrWhiteSpace(vr.Sku)
                    ? vr.Sku.Trim().ToUpperInvariant()
                    : $"{p.Sku}-V{i + 1}";
                p.Variants.Add(new ProductVariant
                {
                    Sku = vSku,
                    Barcode = vr.Barcode?.Trim(),
                    Name = vr.Name.Trim(),
                    Color = vr.Color?.Trim(),
                    Storage = vr.Storage?.Trim(),
                    Memory = vr.Memory?.Trim(),
                    Condition = string.IsNullOrWhiteSpace(vr.Condition) ? "New" : vr.Condition.Trim(),
                    WarrantyMonths = vr.WarrantyMonths,
                    Price = vr.Price,
                    DiscountPrice = vr.DiscountPrice,
                    StockQuantity = vr.StockQuantity,
                    IsDefault = i == defaultIdx,
                    IsActive = vr.IsActive,
                    CreatedAt = DateTime.UtcNow
                });
            }
        }
    }

    private async Task SyncVariantsAsync(Product p, List<ProductVariantRequest>? requests)
    {
        if (requests is null) return;
        var reqIds = requests.Where(r => r.Id.HasValue).Select(r => r.Id!.Value).ToHashSet();

        foreach (var existing in p.Variants.ToList())
        {
            if (!reqIds.Contains(existing.Id))
            {
                var referenced = await _db.OrderItems.AnyAsync(oi => oi.ProductVariantId == existing.Id);
                if (referenced) existing.IsActive = false;
                else _db.ProductVariants.Remove(existing);
            }
        }

        var defaultIdx = requests.FindIndex(v => v.IsDefault);
        if (defaultIdx < 0 && requests.Count > 0) defaultIdx = 0;

        for (var i = 0; i < requests.Count; i++)
        {
            var vr = requests[i];
            var target = vr.Id.HasValue ? p.Variants.FirstOrDefault(x => x.Id == vr.Id.Value) : null;
            var vSku = !string.IsNullOrWhiteSpace(vr.Sku)
                ? vr.Sku.Trim().ToUpperInvariant()
                : target?.Sku ?? $"{p.Sku}-V{i + 1}-{System.Security.Cryptography.RandomNumberGenerator.GetInt32(100, 999)}";

            if (target is null)
            {
                p.Variants.Add(new ProductVariant
                {
                    ProductId = p.Id,
                    Sku = vSku,
                    Barcode = vr.Barcode?.Trim(),
                    Name = vr.Name.Trim(),
                    Color = vr.Color?.Trim(),
                    Storage = vr.Storage?.Trim(),
                    Memory = vr.Memory?.Trim(),
                    Condition = string.IsNullOrWhiteSpace(vr.Condition) ? "New" : vr.Condition.Trim(),
                    WarrantyMonths = vr.WarrantyMonths,
                    Price = vr.Price,
                    DiscountPrice = vr.DiscountPrice,
                    StockQuantity = vr.StockQuantity,
                    IsDefault = i == defaultIdx,
                    IsActive = vr.IsActive,
                    CreatedAt = DateTime.UtcNow
                });
            }
            else
            {
                target.Sku = vSku;
                target.Barcode = vr.Barcode?.Trim();
                target.Name = vr.Name.Trim();
                target.Color = vr.Color?.Trim();
                target.Storage = vr.Storage?.Trim();
                target.Memory = vr.Memory?.Trim();
                target.Condition = string.IsNullOrWhiteSpace(vr.Condition) ? "New" : vr.Condition.Trim();
                target.WarrantyMonths = vr.WarrantyMonths;
                target.Price = vr.Price;
                target.DiscountPrice = vr.DiscountPrice;
                target.StockQuantity = vr.StockQuantity;
                target.IsDefault = i == defaultIdx;
                target.IsActive = vr.IsActive;
            }
        }
    }

    private async Task SyncRelationsAsync(int productId, List<ProductRelationRequest> relations)
    {
        var existing = await _db.ProductRelations.Where(r => r.ProductId == productId).ToListAsync();
        _db.ProductRelations.RemoveRange(existing);

        var targetIds = relations.Where(r => r.RelatedProductId != productId).Select(r => r.RelatedProductId).Distinct().ToList();
        var validList = await _db.Products.Where(p => targetIds.Contains(p.Id)).Select(p => p.Id).ToListAsync();
        var validIds = validList.ToHashSet();

        foreach (var r in relations.Where(r => validIds.Contains(r.RelatedProductId)).DistinctBy(r => new { r.RelatedProductId, r.RelationType }))
        {
            _db.ProductRelations.Add(new ProductRelation
            {
                ProductId = productId,
                RelatedProductId = r.RelatedProductId,
                RelationType = string.IsNullOrWhiteSpace(r.RelationType) ? "Accessory" : r.RelationType.Trim()
            });
        }
    }
}
