using System;
using System.Collections.Generic;

namespace backend.Models;

public class ReturnRequest
{
    public int Id { get; set; }
    public string RmaNumber { get; set; } = null!;
    public int OrderId { get; set; }
    public string? UserId { get; set; }
    public string? GuestEmail { get; set; }
    public string Type { get; set; } = "Return"; // Return | Replacement | Exchange | WarrantyClaim
    public string Status { get; set; } = "Requested"; // Requested | Approved | Rejected | ItemReceived | Inspected | Completed
    public string Reason { get; set; } = null!;
    public string? CustomerNotes { get; set; }
    public string? AdminNotes { get; set; }
    public bool RestockItems { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public virtual Order Order { get; set; } = null!;
    public virtual ICollection<ReturnItem> Items { get; set; } = new List<ReturnItem>();
}

public class ReturnItem
{
    public int Id { get; set; }
    public int ReturnRequestId { get; set; }
    public int OrderItemId { get; set; }
    public int Quantity { get; set; }
    public string? ConditionNotes { get; set; }

    public virtual ReturnRequest ReturnRequest { get; set; } = null!;
    public virtual OrderItem OrderItem { get; set; } = null!;
}
