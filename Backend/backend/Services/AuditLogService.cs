using System.Text.Json;
using backend.Data;
using backend.Models;

namespace backend.Services;

public class AuditLogService
{
    private readonly TechXpressDbContext _db;

    public AuditLogService(TechXpressDbContext db) => _db = db;

    public async Task LogAsync(
        string? actorUserId,
        string? actorEmail,
        string? actorRole,
        string action,
        string entityType,
        string? entityId,
        object? before = null,
        object? after = null,
        string? reason = null,
        string? ipAddress = null)
    {
        var entry = new AuditLog
        {
            ActorUserId = actorUserId,
            ActorEmail = actorEmail,
            ActorRole = actorRole,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            BeforeJson = before is null ? null : JsonSerializer.Serialize(before),
            AfterJson = after is null ? null : JsonSerializer.Serialize(after),
            Reason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim(),
            IpAddress = ipAddress,
            CreatedAt = DateTime.UtcNow
        };
        _db.AuditLogs.Add(entry);
        await _db.SaveChangesAsync();
    }
}
