using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Security.Cryptography;
using backend.Data;
using backend.Helpers;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

public class CreateSupportTicketRequest
{
    [EmailAddress, MaxLength(256)] public string? GuestEmail { get; set; }
    public int? OrderId { get; set; }
    [Required, MaxLength(200)] public string Subject { get; set; } = string.Empty;
    [Required] public string Category { get; set; } = "General"; // Order | Payment | Warranty | Technical | General
    [Required, MaxLength(2000)] public string Message { get; set; } = string.Empty;
}

public class AddTicketMessageRequest
{
    [Required, MaxLength(2000)] public string Body { get; set; } = string.Empty;
}

public class UpdateTicketRequest
{
    public string? Status { get; set; } // Open | InProgress | WaitingCustomer | Resolved | Closed
    public string? Priority { get; set; } // Low | Normal | High | Urgent
    public string? AssignedToUserId { get; set; }
}

public record SupportMessageDto(int Id, string SenderName, bool IsStaff, string Body, DateTime CreatedAt);
public record SupportTicketDto(
    int Id, string TicketNumber, string? UserId, string? GuestEmail, int? OrderId,
    string Subject, string Category, string Status, string Priority, string? AssignedToUserId,
    DateTime CreatedAt, DateTime? UpdatedAt, List<SupportMessageDto> Messages);

[ApiController]
[Route("api/support")]
public class SupportController : ControllerBase
{
    private readonly TechXpressDbContext _db;
    private readonly NotificationService _notifications;
    private readonly AuditLogService _audit;

    public SupportController(TechXpressDbContext db, NotificationService notifications, AuditLogService audit)
    {
        _db = db;
        _notifications = notifications;
        _audit = audit;
    }

    private string? CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);
    private bool IsSupportStaff => Permissions.UserHasPermission(User, Permissions.SupportManage);

    [AllowAnonymous]
    [HttpPost("tickets")]
    public async Task<IActionResult> CreateTicket(CreateSupportTicketRequest req)
    {
        var uid = CurrentUserId;
        if (uid is null && string.IsNullOrWhiteSpace(req.GuestEmail))
            return BadRequest(ApiResponse.Fail("Please sign in or provide a contact email."));

        string senderName = req.GuestEmail ?? "Guest";
        if (uid is not null)
        {
            senderName = await _db.Users.AsNoTracking().Where(u => u.Id == uid)
                .Select(u => u.FullName).FirstOrDefaultAsync() ?? "Customer";
        }

        var now = DateTime.UtcNow;
        var ticket = new SupportTicket
        {
            TicketNumber = $"TKT-{now:yyyyMMdd}-{RandomNumberGenerator.GetInt32(100000, 999999)}",
            UserId = uid,
            GuestEmail = req.GuestEmail?.Trim().ToLowerInvariant(),
            OrderId = req.OrderId,
            Subject = req.Subject.Trim(),
            Category = string.IsNullOrWhiteSpace(req.Category) ? "General" : req.Category.Trim(),
            Status = "Open",
            Priority = "Normal",
            CreatedAt = now
        };
        ticket.Messages.Add(new SupportMessage
        {
            SenderUserId = uid,
            SenderName = senderName,
            IsStaff = false,
            Body = req.Message.Trim(),
            CreatedAt = now
        });

        _db.SupportTickets.Add(ticket);
        await _db.SaveChangesAsync();

        var dto = await ProjectTickets(_db.SupportTickets.AsNoTracking().Where(t => t.Id == ticket.Id)).FirstAsync();
        return StatusCode(StatusCodes.Status201Created, dto);
    }

    [Authorize]
    [HttpGet("my")]
    public async Task<ActionResult<List<SupportTicketDto>>> MyTickets()
    {
        var items = await ProjectTickets(_db.SupportTickets.AsNoTracking().Where(t => t.UserId == CurrentUserId))
            .OrderByDescending(t => t.UpdatedAt ?? t.CreatedAt)
            .ToListAsync();
        return Ok(items);
    }

    [Authorize(Policy = Permissions.SupportManage)]
    [HttpGet("admin")]
    public async Task<ActionResult<PagedResult<SupportTicketDto>>> AdminList(
        [FromQuery] PaginationParams page, [FromQuery] string? status = null, [FromQuery] string? search = null)
    {
        var q = _db.SupportTickets.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(t => t.Status == status.Trim());
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            q = q.Where(t => t.TicketNumber.Contains(s) || t.Subject.Contains(s) || (t.GuestEmail != null && t.GuestEmail.Contains(s)));
        }

        var total = await q.CountAsync();
        var items = await ProjectTickets(q)
            .OrderByDescending(t => t.UpdatedAt ?? t.CreatedAt)
            .Skip((page.Page - 1) * page.PageSize).Take(page.PageSize)
            .ToListAsync();

        return Ok(new PagedResult<SupportTicketDto> { Items = items, Page = page.Page, PageSize = page.PageSize, TotalCount = total });
    }

    [Authorize]
    [HttpPost("tickets/{id:int}/messages")]
    public async Task<IActionResult> AddMessage(int id, AddTicketMessageRequest req)
    {
        var ticket = await _db.SupportTickets.Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id);
        if (ticket is null) return NotFound(ApiResponse.Fail("Ticket not found."));

        if (!IsSupportStaff && ticket.UserId != CurrentUserId)
            return Forbid();

        var senderName = await _db.Users.AsNoTracking().Where(u => u.Id == CurrentUserId)
            .Select(u => u.FullName).FirstOrDefaultAsync() ?? "Support";

        var now = DateTime.UtcNow;
        var isStaff = IsSupportStaff && ticket.UserId != CurrentUserId;

        _db.SupportMessages.Add(new SupportMessage
        {
            TicketId = ticket.Id,
            SenderUserId = CurrentUserId,
            SenderName = isStaff ? $"{senderName} (Support)" : senderName,
            IsStaff = isStaff,
            Body = req.Body.Trim(),
            CreatedAt = now
        });

        ticket.UpdatedAt = now;
        ticket.Status = isStaff ? "WaitingCustomer" : (ticket.Status == "WaitingCustomer" ? "InProgress" : ticket.Status);
        await _db.SaveChangesAsync();

        if (isStaff && ticket.UserId is not null)
        {
            await _notifications.NotifyUserAsync(ticket.UserId, "Support",
                $"Support Reply on {ticket.TicketNumber}",
                req.Body.Trim().Length > 120 ? req.Body.Trim()[..120] + "..." : req.Body.Trim(),
                "/support");
        }

        var dto = await ProjectTickets(_db.SupportTickets.AsNoTracking().Where(t => t.Id == id)).FirstAsync();
        return Ok(dto);
    }

    [Authorize(Policy = Permissions.SupportManage)]
    [HttpPatch("tickets/{id:int}")]
    public async Task<IActionResult> UpdateTicket(int id, UpdateTicketRequest req)
    {
        var ticket = await _db.SupportTickets.FirstOrDefaultAsync(t => t.Id == id);
        if (ticket is null) return NotFound(ApiResponse.Fail("Ticket not found."));

        if (!string.IsNullOrWhiteSpace(req.Status)) ticket.Status = req.Status.Trim();
        if (!string.IsNullOrWhiteSpace(req.Priority)) ticket.Priority = req.Priority.Trim();
        if (req.AssignedToUserId is not null) ticket.AssignedToUserId = string.IsNullOrWhiteSpace(req.AssignedToUserId) ? null : req.AssignedToUserId.Trim();
        ticket.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        await _audit.LogAsync(CurrentUserId, User.FindFirstValue(ClaimTypes.Email),
            string.Join(",", User.FindAll(ClaimTypes.Role).Select(r => r.Value)),
            "SupportTicketUpdated", "SupportTicket", id.ToString(), null,
            new { ticket.Status, ticket.Priority, ticket.AssignedToUserId }, null,
            HttpContext.Connection.RemoteIpAddress?.ToString());

        var dto = await ProjectTickets(_db.SupportTickets.AsNoTracking().Where(t => t.Id == id)).FirstAsync();
        return Ok(dto);
    }

    private static IQueryable<SupportTicketDto> ProjectTickets(IQueryable<SupportTicket> q) =>
        q.Select(t => new SupportTicketDto(
            t.Id, t.TicketNumber, t.UserId, t.GuestEmail, t.OrderId,
            t.Subject, t.Category, t.Status, t.Priority, t.AssignedToUserId,
            t.CreatedAt, t.UpdatedAt,
            t.Messages.OrderBy(m => m.CreatedAt)
                .Select(m => new SupportMessageDto(m.Id, m.SenderName, m.IsStaff, m.Body, m.CreatedAt)).ToList()));
}
