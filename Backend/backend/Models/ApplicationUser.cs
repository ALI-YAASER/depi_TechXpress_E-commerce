using Microsoft.AspNetCore.Identity;
using System;

namespace backend.Models;

public class ApplicationUser : IdentityUser
{
    public string FullName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public bool IsActive { get; set; } = true;
    public string? SuspendedReason { get; set; }
    public DateTime? LastLoginAt { get; set; }
}
