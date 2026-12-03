using System.Security.Claims;
using backend.Data;
using backend.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

public record NotificationDto(int Id, string Type, string Title, string Message, string? Link, bool IsRead, DateTime CreatedAt);
public record NotificationsFeedDto(int UnreadCount, List<NotificationDto> Items);

[ApiController]
[Authorize]
[Route("api/notifications")]
public class NotificationsController : ControllerBase
{
    private readonly TechXpressDbContext _db;
    public NotificationsController(TechXpressDbContext db) => _db = db;

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpGet]
    public async Task<ActionResult<NotificationsFeedDto>> List([FromQuery] int take = 25)
    {
        var limit = Math.Clamp(take, 1, 100);
        var unreadCount = await _db.Notifications.AsNoTracking()
            .CountAsync(n => n.UserId == UserId && !n.IsRead);

        var items = await _db.Notifications.AsNoTracking()
            .Where(n => n.UserId == UserId)
            .OrderByDescending(n => n.CreatedAt)
            .Take(limit)
            .Select(n => new NotificationDto(n.Id, n.Type, n.Title, n.Message, n.Link, n.IsRead, n.CreatedAt))
            .ToListAsync();

        return Ok(new NotificationsFeedDto(unreadCount, items));
    }

    [HttpPatch("{id:int}/read")]
    public async Task<IActionResult> MarkRead(int id)
    {
        var n = await _db.Notifications.FirstOrDefaultAsync(x => x.Id == id && x.UserId == UserId);
        if (n is null) return NotFound(ApiResponse.Fail("Notification not found."));
        if (!n.IsRead)
        {
            n.IsRead = true;
            await _db.SaveChangesAsync();
        }
        return NoContent();
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllRead()
    {
        await _db.Notifications.Where(n => n.UserId == UserId && !n.IsRead)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true));
        return NoContent();
    }
}
