using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using backend.Data;
using backend.Helpers;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

public record BannerDto(
    int Id, string TitleEn, string TitleAr, string? SubtitleEn, string? SubtitleAr,
    string? ImageUrl, string? LinkUrl, string Placement, int SortOrder, bool IsActive,
    DateTime? StartsAt, DateTime? EndsAt);

public class BannerUpsertRequest
{
    [Required, MaxLength(200)] public string TitleEn { get; set; } = string.Empty;
    [Required, MaxLength(200)] public string TitleAr { get; set; } = string.Empty;
    [MaxLength(400)] public string? SubtitleEn { get; set; }
    [MaxLength(400)] public string? SubtitleAr { get; set; }
    [MaxLength(1000)] public string? ImageUrl { get; set; }
    [MaxLength(500)] public string? LinkUrl { get; set; }
    [Required, MaxLength(50)] public string Placement { get; set; } = "HomeHero";
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime? StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }
}

public class UpdateSettingRequest
{
    [Required, MaxLength(1000)] public string Value { get; set; } = string.Empty;
    [MaxLength(300)] public string? Description { get; set; }
}

[ApiController]
[Route("api/content")]
public class ContentController : ControllerBase
{
    private static readonly string[] PublicSettingKeys = { "TaxRatePercent", "ReturnWindowDays", "SupportWhatsApp" };

    private readonly TechXpressDbContext _db;
    private readonly AuditLogService _audit;

    public ContentController(TechXpressDbContext db, AuditLogService audit)
    {
        _db = db;
        _audit = audit;
    }

    [AllowAnonymous]
    [HttpGet("banners")]
    public async Task<ActionResult<List<BannerDto>>> GetBanners([FromQuery] bool includeInactive = false)
    {
        var canAll = Permissions.UserHasPermission(User, Permissions.ContentManage) ||
                     Permissions.UserHasPermission(User, Permissions.MarketingManage);
        var now = DateTime.UtcNow;

        var q = _db.Banners.AsNoTracking().AsQueryable();
        if (!(includeInactive && canAll))
        {
            q = q.Where(b => b.IsActive &&
                             (b.StartsAt == null || b.StartsAt <= now) &&
                             (b.EndsAt == null || b.EndsAt >= now));
        }

        var items = await q.OrderBy(b => b.SortOrder).ThenBy(b => b.Id)
            .Select(b => new BannerDto(b.Id, b.TitleEn, b.TitleAr, b.SubtitleEn, b.SubtitleAr, b.ImageUrl, b.LinkUrl,
                b.Placement, b.SortOrder, b.IsActive, b.StartsAt, b.EndsAt))
            .ToListAsync();
        return Ok(items);
    }

    [Authorize(Policy = Permissions.ContentManage)]
    [HttpPost("banners")]
    public async Task<IActionResult> CreateBanner(BannerUpsertRequest req)
    {
        var b = new Banner
        {
            TitleEn = req.TitleEn.Trim(),
            TitleAr = req.TitleAr.Trim(),
            SubtitleEn = req.SubtitleEn?.Trim(),
            SubtitleAr = req.SubtitleAr?.Trim(),
            ImageUrl = req.ImageUrl?.Trim(),
            LinkUrl = req.LinkUrl?.Trim(),
            Placement = req.Placement.Trim(),
            SortOrder = req.SortOrder,
            IsActive = req.IsActive,
            StartsAt = req.StartsAt,
            EndsAt = req.EndsAt
        };
        _db.Banners.Add(b);
        await _db.SaveChangesAsync();
        return StatusCode(StatusCodes.Status201Created,
            new BannerDto(b.Id, b.TitleEn, b.TitleAr, b.SubtitleEn, b.SubtitleAr, b.ImageUrl, b.LinkUrl, b.Placement, b.SortOrder, b.IsActive, b.StartsAt, b.EndsAt));
    }

    [Authorize(Policy = Permissions.ContentManage)]
    [HttpPut("banners/{id:int}")]
    public async Task<IActionResult> UpdateBanner(int id, BannerUpsertRequest req)
    {
        var b = await _db.Banners.FirstOrDefaultAsync(x => x.Id == id);
        if (b is null) return NotFound(ApiResponse.Fail("Banner not found."));

        b.TitleEn = req.TitleEn.Trim();
        b.TitleAr = req.TitleAr.Trim();
        b.SubtitleEn = req.SubtitleEn?.Trim();
        b.SubtitleAr = req.SubtitleAr?.Trim();
        b.ImageUrl = req.ImageUrl?.Trim();
        b.LinkUrl = req.LinkUrl?.Trim();
        b.Placement = req.Placement.Trim();
        b.SortOrder = req.SortOrder;
        b.IsActive = req.IsActive;
        b.StartsAt = req.StartsAt;
        b.EndsAt = req.EndsAt;
        await _db.SaveChangesAsync();

        return Ok(new BannerDto(b.Id, b.TitleEn, b.TitleAr, b.SubtitleEn, b.SubtitleAr, b.ImageUrl, b.LinkUrl, b.Placement, b.SortOrder, b.IsActive, b.StartsAt, b.EndsAt));
    }

    [Authorize(Policy = Permissions.ContentManage)]
    [HttpDelete("banners/{id:int}")]
    public async Task<IActionResult> DeleteBanner(int id)
    {
        var b = await _db.Banners.FirstOrDefaultAsync(x => x.Id == id);
        if (b is null) return NotFound(ApiResponse.Fail("Banner not found."));
        _db.Banners.Remove(b);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [AllowAnonymous]
    [HttpGet("settings")]
    public async Task<IActionResult> GetPublicSettings()
    {
        var list = await _db.SystemSettings.AsNoTracking()
            .Where(s => PublicSettingKeys.Contains(s.Key))
            .ToDictionaryAsync(s => s.Key, s => s.Value);
        return Ok(list);
    }

    [Authorize(Policy = Permissions.SettingsManage)]
    [HttpGet("settings/all")]
    public async Task<IActionResult> GetAllSettings()
    {
        var list = await _db.SystemSettings.AsNoTracking().OrderBy(s => s.Key).ToListAsync();
        return Ok(list);
    }

    [Authorize(Policy = Permissions.SettingsManage)]
    [HttpPut("settings/{key}")]
    public async Task<IActionResult> UpsertSetting(string key, UpdateSettingRequest req)
    {
        var cleanKey = key.Trim();
        var existing = await _db.SystemSettings.FirstOrDefaultAsync(s => s.Key == cleanKey);
        var prev = existing?.Value;
        var now = DateTime.UtcNow;

        if (existing is null)
        {
            existing = new SystemSetting
            {
                Key = cleanKey,
                Value = req.Value.Trim(),
                Description = req.Description?.Trim(),
                UpdatedAt = now
            };
            _db.SystemSettings.Add(existing);
        }
        else
        {
            existing.Value = req.Value.Trim();
            if (req.Description is not null) existing.Description = req.Description.Trim();
            existing.UpdatedAt = now;
        }
        await _db.SaveChangesAsync();

        await _audit.LogAsync(User.FindFirstValue(ClaimTypes.NameIdentifier), User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            "SettingUpdated", "SystemSetting", cleanKey,
            new { Value = prev }, new { existing.Value }, null,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return Ok(existing);
    }
}
