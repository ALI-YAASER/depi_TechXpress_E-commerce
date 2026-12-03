using System;

namespace backend.Models;

public class ProcessedWebhookEvent
{
    public string EventId { get; set; } = null!;
    public string Provider { get; set; } = null!;
    public string EventType { get; set; } = null!;
    public int? OrderId { get; set; }
    public DateTime ProcessedAt { get; set; }
}
