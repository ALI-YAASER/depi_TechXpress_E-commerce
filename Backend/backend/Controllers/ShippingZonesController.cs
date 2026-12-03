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

public record ShippingZoneDto(
    int Id, string Code, string NameEn, string NameAr,
    decimal Cost, decimal? FreeShippingThreshold, string EstimatedDays, bool IsActive);

public class ShippingZoneUpsertRequest
{
    [Required, MaxLength(40)] public string Code { get; set; } = string.Empty;
    [Required, MaxLength(150)] public string NameEn { get; set; } = string.Empty;
    [Required, MaxLength(150)] public string NameAr { get; set; } = string.Empty;
    [Range(0, 50000)] public decimal Cost { get; set; }
    [Range(0, 1_000_000)] public decimal? FreeShippingThreshold { get; set; }
    [Required, MaxLength(80)] public string EstimatedDays { get; set; } = "2-4 business days";
    public bool IsActive { get; set; } = true;
}

[ApiController]
[Route("api/shipping-zones")]
public class ShippingZonesController : ControllerBase
{
    private readonly TechXpressDbContext _db;
    private readonly AuditLogService _audit;
    public ShippingZonesController(TechXpressDbContext db, AuditLogService audit)
    {
        _db = db;
        _audit = audit;
    }

    [HttpGet]
    public async Task<ActionResult<List<ShippingZoneDto>>> List([FromQuery] bool includeInactive = false)
    {
        var canAll = Permissions.UserHasPermission(User, Permissions.SettingsManage);
        var q = _db.ShippingZones.AsNoTracking();
        if (!(includeInactive && canAll)) q = q.Where(z => z.IsActive);

        var items = await q.OrderBy(z => z.Cost).ThenBy(z => z.NameEn)
            .Select(z => new ShippingZoneDto(z.Id, z.Code, z.NameEn, z.NameAr, z.Cost, z.FreeShippingThreshold, z.EstimatedDays, z.IsActive))
            .ToListAsync();
        return Ok(items);
    }

    [Authorize(Policy = Permissions.SettingsManage)]
    [HttpPost]
    public async Task<IActionResult> Create(ShippingZoneUpsertRequest req)
    {
        var code = req.Code.Trim().ToUpperInvariant();
        if (await _db.ShippingZones.AnyAsync(z => z.Code == code))
            return Conflict(ApiResponse.Fail("A shipping zone with this code already exists."));

        var zone = new ShippingZone
        {
            Code = code,
            NameEn = req.NameEn.Trim(),
            NameAr = req.NameAr.Trim(),
            Cost = req.Cost,
            FreeShippingThreshold = req.FreeShippingThreshold,
            EstimatedDays = req.EstimatedDays.Trim(),
            IsActive = req.IsActive
        };
        _db.ShippingZones.Add(zone);
        await _db.SaveChangesAsync();

        await _audit.LogAsync(User.FindFirstValue(ClaimTypes.NameIdentifier), User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            "ShippingZoneCreated", "ShippingZone", zone.Id.ToString(), null, zone, null, HttpContext.Connection.RemoteIpAddress?.ToString());

        return CreatedAtAction(nameof(List), new ShippingZoneDto(zone.Id, zone.Code, zone.NameEn, zone.NameAr, zone.Cost, zone.FreeShippingThreshold, zone.EstimatedDays, zone.IsActive));
    }

    [Authorize(Policy = Permissions.SettingsManage)]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ShippingZoneUpsertRequest req)
    {
        var zone = await _db.ShippingZones.FirstOrDefaultAsync(z => z.Id == id);
        if (zone is null) return NotFound(ApiResponse.Fail("Shipping zone not found."));

        var code = req.Code.Trim().ToUpperInvariant();
        if (await _db.ShippingZones.AnyAsync(z => z.Code == code && z.Id != id))
            return Conflict(ApiResponse.Fail("A shipping zone with this code already exists."));

        zone.Code = code;
        zone.NameEn = req.NameEn.Trim();
        zone.NameAr = req.NameAr.Trim();
        zone.Cost = req.Cost;
        zone.FreeShippingThreshold = req.FreeShippingThreshold;
        zone.EstimatedDays = req.EstimatedDays.Trim();
        zone.IsActive = req.IsActive;
        await _db.SaveChangesAsync();

        await _audit.LogAsync(User.FindFirstValue(ClaimTypes.NameIdentifier), User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            "ShippingZoneUpdated", "ShippingZone", id.ToString(), null, zone, null, HttpContext.Connection.RemoteIpAddress?.ToString());

        return Ok(new ShippingZoneDto(zone.Id, zone.Code, zone.NameEn, zone.NameAr, zone.Cost, zone.FreeShippingThreshold, zone.EstimatedDays, zone.IsActive));
    }

    [Authorize(Policy = Permissions.SettingsManage)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var zone = await _db.ShippingZones.FirstOrDefaultAsync(z => z.Id == id);
        if (zone is null) return NotFound(ApiResponse.Fail("Shipping zone not found."));
        _db.ShippingZones.Remove(zone);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
