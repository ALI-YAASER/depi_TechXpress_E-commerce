using System;

namespace backend.Models;

public class Notification
{
    public int Id { get; set; }
    public string UserId { get; set; } = null!;
    public string Type { get; set; } = "Order"; // Order | Payment | Shipping | Return | Support
    public string Title { get; set; } = null!;
    public string Message { get; set; } = null!;
    public string? Link { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }

    public virtual ApplicationUser User { get; set; } = null!;
}
