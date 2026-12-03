using System.Security.Claims;
using backend.Data;
using backend.DTOs.Admin;
using backend.DTOs.Orders;
using backend.Helpers;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

[ApiController]
[Authorize]
[Route("api/admin")]
public class AdminGovernanceController : ControllerBase
{
    private readonly TechXpressDbContext _db;
    private readonly UserManager<ApplicationUser> _users;
    private readonly AuthService _auth;
    private readonly AuditLogService _audit;

    public AdminGovernanceController(
        TechXpressDbContext db,
        UserManager<ApplicationUser> users,
        AuthService auth,
        AuditLogService audit)
    {
        _db = db;
        _users = users;
        _auth = auth;
        _audit = audit;
    }

    private string ActorId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;
    private string? ActorEmail => User.FindFirstValue(ClaimTypes.Email);
    private string ActorRoles => string.Join(",", User.FindAll(ClaimTypes.Role).Select(c => c.Value));

    // ------------------------------------------------------------ Roles & Staff

    [Authorize(Policy = Permissions.StaffManage)]
    [HttpGet("roles")]
    public ActionResult<List<RoleInfoDto>> ListRoles() =>
        Roles.StaffRoles
            .Select(r => new RoleInfoDto(r, Permissions.GetPermissionsForRoles(new[] { r })))
            .ToList();

    [Authorize(Policy = Permissions.StaffManage)]
    [HttpGet("staff")]
    public async Task<ActionResult<List<StaffMemberDto>>> ListStaff()
    {
        var staffRoleIds = await _db.Roles.AsNoTracking()
            .Where(r => Roles.StaffRoles.Contains(r.Name!))
            .Select(r => new { r.Id, r.Name })
            .ToListAsync();

        var roleIdSet = staffRoleIds.Select(r => r.Id).ToHashSet();
        var userRoleRows = await _db.UserRoles.AsNoTracking()
            .Where(ur => roleIdSet.Contains(ur.RoleId))
            .ToListAsync();

        var staffUserIds = userRoleRows.Select(ur => ur.UserId).Distinct().ToList();
        var users = await _db.Users.AsNoTracking()
            .Where(u => staffUserIds.Contains(u.Id))
            .OrderBy(u => u.FullName)
            .ToListAsync();

        var roleMap = staffRoleIds.ToDictionary(r => r.Id, r => r.Name!);

        return users.Select(u => new StaffMemberDto(
            u.Id,
            u.FullName,
            u.Email!,
            u.PhoneNumber,
            u.IsActive,
            userRoleRows.Where(ur => ur.UserId == u.Id).Select(ur => roleMap[ur.RoleId]).ToList(),
            u.CreatedAt,
            u.LastLoginAt)).ToList();
    }

    [Authorize(Policy = Permissions.StaffManage)]
    [HttpPost("staff")]
    public async Task<IActionResult> CreateStaff(CreateStaffRequest req)
    {
        var normalizedRoles = new List<string>();
        foreach (var rawRole in req.Roles)
        {
            var r = Roles.Normalize(rawRole);
            if (r is null || !Roles.IsStaff(r))
                return BadRequest(ApiResponse.Fail($"Invalid staff role '{rawRole}'."));
            if ((r == Roles.SuperAdmin || r == Roles.Admin) && !(User.IsInRole(Roles.SuperAdmin) || User.IsInRole(Roles.Admin)))
                return Forbid();
            normalizedRoles.Add(r);
        }

        var user = new ApplicationUser
        {
            UserName = req.Email.Trim(),
            Email = req.Email.Trim(),
            FullName = req.FullName.Trim(),
            EmailConfirmed = true,
            IsActive = true
        };

        var created = await _users.CreateAsync(user, req.Password);
        if (!created.Succeeded)
            return BadRequest(ApiResponse.Fail("Failed to create staff account.",
                new Dictionary<string, string[]> { ["errors"] = created.Errors.Select(e => e.Description).ToArray() }));

        await _users.AddToRolesAsync(user, normalizedRoles.Distinct());

        await _audit.LogAsync(
            ActorId, ActorEmail, ActorRoles,
            "StaffCreated", "User", user.Id,
            null,
            new { user.Email, user.FullName, Roles = normalizedRoles },
            req.Reason,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return StatusCode(StatusCodes.Status201Created, new StaffMemberDto(
            user.Id, user.FullName, user.Email!, user.PhoneNumber, user.IsActive,
            normalizedRoles.Distinct().ToList(), user.CreatedAt, user.LastLoginAt));
    }

    [Authorize(Policy = Permissions.StaffManage)]
    [HttpPatch("staff/{id}/roles")]
    public async Task<IActionResult> UpdateStaffRoles(string id, UpdateStaffRolesRequest req)
    {
        var user = await _users.FindByIdAsync(id);
        if (user is null) return NotFound(ApiResponse.Fail("Staff member not found."));

        var normalizedRoles = new List<string>();
        foreach (var rawRole in req.Roles)
        {
            var r = Roles.Normalize(rawRole);
            if (r is null || !Roles.IsStaff(r))
                return BadRequest(ApiResponse.Fail($"Invalid staff role '{rawRole}'."));
            if ((r == Roles.SuperAdmin || r == Roles.Admin) && !(User.IsInRole(Roles.SuperAdmin) || User.IsInRole(Roles.Admin)))
                return Forbid();
            normalizedRoles.Add(r);
        }

        var currentRoles = await _users.GetRolesAsync(user);
        if (id == ActorId && !normalizedRoles.Any(r => r == Roles.SuperAdmin || r == Roles.Admin))
            return BadRequest(ApiResponse.Fail("You cannot remove your own SuperAdmin/Admin role."));

        await _users.RemoveFromRolesAsync(user, currentRoles);
        await _users.AddToRolesAsync(user, normalizedRoles.Distinct());

        await _audit.LogAsync(
            ActorId, ActorEmail, ActorRoles,
            "StaffRolesUpdated", "User", user.Id,
            new { Roles = currentRoles },
            new { Roles = normalizedRoles.Distinct().ToList() },
            req.Reason,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return Ok(new StaffMemberDto(
            user.Id, user.FullName, user.Email!, user.PhoneNumber, user.IsActive,
            normalizedRoles.Distinct().ToList(), user.CreatedAt, user.LastLoginAt));
    }

    [Authorize(Policy = Permissions.StaffManage)]
    [HttpPatch("staff/{id}/status")]
    public async Task<IActionResult> UpdateStaffStatus(string id, UserStatusUpdateRequest req)
    {
        if (id == ActorId && !req.IsActive)
            return BadRequest(ApiResponse.Fail("You cannot suspend your own account."));

        var user = await _users.FindByIdAsync(id);
        if (user is null) return NotFound(ApiResponse.Fail("User not found."));

        var prev = new { user.IsActive, user.SuspendedReason };
        user.IsActive = req.IsActive;
        user.SuspendedReason = req.IsActive ? null : req.Reason?.Trim();
        await _users.UpdateAsync(user);
        if (!req.IsActive) await _auth.RevokeRefreshTokenAsync(user.Id, null);

        await _audit.LogAsync(
            ActorId, ActorEmail, ActorRoles,
            req.IsActive ? "StaffActivated" : "StaffSuspended", "User", user.Id,
            prev,
            new { user.IsActive, user.SuspendedReason },
            req.Reason,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return Ok(new { user.Id, user.IsActive, user.SuspendedReason });
    }

    // ------------------------------------------------------------ Customers

    [Authorize(Policy = Permissions.CustomersView)]
    [HttpGet("customers")]
    public async Task<ActionResult<PagedResult<CustomerSummaryDto>>> ListCustomers([FromQuery] AdminCustomerQuery query)
    {
        var customerRoleId = await _db.Roles.AsNoTracking()
            .Where(r => r.Name == Roles.Customer).Select(r => r.Id).FirstOrDefaultAsync();
        if (customerRoleId is null)
            return Ok(new PagedResult<CustomerSummaryDto> { Page = query.Page, PageSize = query.PageSize });

        var customerIdsQuery = _db.UserRoles.AsNoTracking()
            .Where(ur => ur.RoleId == customerRoleId)
            .Select(ur => ur.UserId);

        var q = _db.Users.AsNoTracking().Where(u => customerIdsQuery.Contains(u.Id));
        if (query.IsActive is bool active) q = q.Where(u => u.IsActive == active);
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim();
            q = q.Where(u => u.FullName.Contains(s) || u.Email!.Contains(s) || (u.PhoneNumber != null && u.PhoneNumber.Contains(s)));
        }

        var total = await q.CountAsync();
        var users = await q.OrderByDescending(u => u.CreatedAt)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .ToListAsync();

        var uids = users.Select(u => u.Id).ToList();
        var orderStats = await _db.Orders.AsNoTracking()
            .Where(o => o.UserId != null && uids.Contains(o.UserId))
            .GroupBy(o => o.UserId!)
            .Select(g => new
            {
                UserId = g.Key,
                Count = g.Count(),
                Spent = g.Where(o => o.PaymentStatus == PaymentStatuses.Paid && o.Status != OrderStatuses.Cancelled)
                    .Sum(o => (decimal?)o.TotalAmount) ?? 0m
            })
            .ToDictionaryAsync(x => x.UserId);

        var items = users.Select(u =>
        {
            orderStats.TryGetValue(u.Id, out var st);
            return new CustomerSummaryDto(
                u.Id, u.FullName, u.Email!, u.PhoneNumber, u.IsActive, u.SuspendedReason,
                u.CreatedAt, u.LastLoginAt, st?.Count ?? 0, st?.Spent ?? 0m);
        }).ToList();

        return Ok(new PagedResult<CustomerSummaryDto>
        {
            Items = items,
            Page = query.Page,
            PageSize = query.PageSize,
            TotalCount = total
        });
    }

    [Authorize(Policy = Permissions.CustomersView)]
    [HttpGet("customers/{id}")]
    public async Task<IActionResult> GetCustomer(string id)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id);
        if (user is null) return NotFound(ApiResponse.Fail("Customer not found."));

        var recentOrders = await _db.Orders.AsNoTracking()
            .Where(o => o.UserId == id)
            .OrderByDescending(o => o.CreatedAt)
            .Take(20)
            .Select(o => new OrderSummaryDto(
                o.Id, o.OrderNumber, o.Status, o.PaymentStatus,
                o.Payments.OrderBy(p => p.Id).Select(p => p.Provider).FirstOrDefault(),
                o.TotalAmount, o.OrderItems.Sum(i => i.Quantity), o.CreatedAt,
                user.FullName, user.Email,
                o.TaxAmount, o.ShippingCost, o.DiscountAmount, o.AssignedStaffUserId))
            .ToListAsync();

        var totalOrders = await _db.Orders.AsNoTracking().CountAsync(o => o.UserId == id);
        var totalSpent = await _db.Orders.AsNoTracking()
            .Where(o => o.UserId == id && o.PaymentStatus == PaymentStatuses.Paid && o.Status != OrderStatuses.Cancelled)
            .SumAsync(o => (decimal?)o.TotalAmount) ?? 0m;

        return Ok(new CustomerDetailDto(
            user.Id, user.FullName, user.Email!, user.PhoneNumber, user.IsActive, user.SuspendedReason,
            user.CreatedAt, user.LastLoginAt, totalOrders, totalSpent, recentOrders));
    }

    [Authorize(Policy = Permissions.CustomersManage)]
    [HttpPatch("customers/{id}/status")]
    public async Task<IActionResult> UpdateCustomerStatus(string id, UserStatusUpdateRequest req)
    {
        var user = await _users.FindByIdAsync(id);
        if (user is null) return NotFound(ApiResponse.Fail("Customer not found."));

        var prev = new { user.IsActive, user.SuspendedReason };
        user.IsActive = req.IsActive;
        user.SuspendedReason = req.IsActive ? null : req.Reason?.Trim();
        await _users.UpdateAsync(user);
        if (!req.IsActive) await _auth.RevokeRefreshTokenAsync(user.Id, null);

        await _audit.LogAsync(
            ActorId, ActorEmail, ActorRoles,
            req.IsActive ? "CustomerActivated" : "CustomerSuspended", "User", user.Id,
            prev,
            new { user.IsActive, user.SuspendedReason },
            req.Reason,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        return Ok(new { user.Id, user.IsActive, user.SuspendedReason });
    }

    // ------------------------------------------------------------ Audit Logs

    [Authorize(Policy = Permissions.AuditView)]
    [HttpGet("audit-logs")]
    public async Task<ActionResult<PagedResult<AuditLogDto>>> ListAuditLogs([FromQuery] AuditLogQuery query)
    {
        var q = _db.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.EntityType))
            q = q.Where(a => a.EntityType == query.EntityType.Trim());
        if (!string.IsNullOrWhiteSpace(query.Action))
            q = q.Where(a => a.Action.Contains(query.Action.Trim()));
        if (!string.IsNullOrWhiteSpace(query.ActorEmail))
            q = q.Where(a => a.ActorEmail != null && a.ActorEmail.Contains(query.ActorEmail.Trim()));
        if (query.From is DateTime from)
            q = q.Where(a => a.CreatedAt >= from.Date);
        if (query.To is DateTime to)
            q = q.Where(a => a.CreatedAt < to.Date.AddDays(1));

        var total = await q.CountAsync();
        var items = await q.OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .Select(a => new AuditLogDto(
                a.Id, a.ActorUserId, a.ActorEmail, a.ActorRole,
                a.Action, a.EntityType, a.EntityId,
                a.BeforeJson, a.AfterJson, a.Reason, a.IpAddress, a.CreatedAt))
            .ToListAsync();

        return Ok(new PagedResult<AuditLogDto>
        {
            Items = items,
            Page = query.Page,
            PageSize = query.PageSize,
            TotalCount = total
        });
    }
}
