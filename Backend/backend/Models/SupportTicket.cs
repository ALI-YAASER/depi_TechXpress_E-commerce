using System;
using System.Collections.Generic;

namespace backend.Models;

public class SupportTicket
{
    public int Id { get; set; }
    public string TicketNumber { get; set; } = null!;
    public string? UserId { get; set; }
    public string? GuestEmail { get; set; }
    public int? OrderId { get; set; }
    public string Subject { get; set; } = null!;
    public string Category { get; set; } = "General"; // Order | Payment | Warranty | Technical | General
    public string Status { get; set; } = "Open"; // Open | InProgress | WaitingCustomer | Resolved | Closed
    public string Priority { get; set; } = "Normal"; // Low | Normal | High | Urgent
    public string? AssignedToUserId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public virtual ICollection<SupportMessage> Messages { get; set; } = new List<SupportMessage>();
}

public class SupportMessage
{
    public int Id { get; set; }
    public int TicketId { get; set; }
    public string? SenderUserId { get; set; }
    public string SenderName { get; set; } = null!;
    public bool IsStaff { get; set; }
    public string Body { get; set; } = null!;
    public DateTime CreatedAt { get; set; }

    public virtual SupportTicket Ticket { get; set; } = null!;
}
