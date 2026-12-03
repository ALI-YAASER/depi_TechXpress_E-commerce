using backend.Data;
using backend.Helpers;
using backend.Models;

namespace backend.Services;

public class NotificationService
{
    private readonly TechXpressDbContext _db;
    private readonly ILogger<NotificationService> _logger;

    public NotificationService(TechXpressDbContext db, ILogger<NotificationService> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task NotifyUserAsync(string? userId, string type, string title, string message, string? link = null)
    {
        if (string.IsNullOrWhiteSpace(userId)) return;

        var n = new Notification
        {
            UserId = userId,
            Type = type,
            Title = title.Length > 200 ? title[..200] : title,
            Message = message.Length > 1000 ? message[..1000] : message,
            Link = link,
            IsRead = false,
            CreatedAt = DateTime.UtcNow
        };
        _db.Notifications.Add(n);
        await _db.SaveChangesAsync();
        _logger.LogInformation("Notification [{Type}] queued for user {UserId}: {Title}", type, userId, title);
    }

    public Task NotifyOrderStatusAsync(Order order, string newStatus, string? note = null)
    {
        if (string.IsNullOrWhiteSpace(order.UserId)) return Task.CompletedTask;

        var (type, title, msg) = newStatus switch
        {
            OrderStatuses.Confirmed => ("Order", $"Order #{order.OrderNumber} Confirmed", "Your order has been confirmed and is entering preparation."),
            OrderStatuses.Processing => ("Order", $"Order #{order.OrderNumber} Processing", "Your order is being prepared by our fulfillment team."),
            OrderStatuses.Packed => ("Shipping", $"Order #{order.OrderNumber} Packed", "Your items are packed and awaiting courier pickup."),
            OrderStatuses.Shipped => ("Shipping", $"Order #{order.OrderNumber} Shipped", "Your order has been handed over to the carrier."),
            OrderStatuses.OutForDelivery => ("Shipping", $"Order #{order.OrderNumber} Out for Delivery", "The courier is on the way with your order today."),
            OrderStatuses.Delivered => ("Shipping", $"Order #{order.OrderNumber} Delivered", "Your order has been delivered. Enjoy your purchase!"),
            OrderStatuses.CancellationRequested => ("Order", $"Cancellation Requested (#{order.OrderNumber})", "Your cancellation request has been received and is under review."),
            OrderStatuses.Cancelled => ("Order", $"Order #{order.OrderNumber} Cancelled", string.IsNullOrWhiteSpace(note) ? "Your order has been cancelled." : $"Order cancelled: {note}"),
            OrderStatuses.ReturnRequested => ("Return", $"Return Requested (#{order.OrderNumber})", "We received your return / warranty request and will review it shortly."),
            OrderStatuses.Returned => ("Return", $"Return Received (#{order.OrderNumber})", "Returned items have been received at our facility."),
            OrderStatuses.RefundPending => ("Payment", $"Refund Pending (#{order.OrderNumber})", "Your refund is being processed."),
            OrderStatuses.Refunded => ("Payment", $"Order #{order.OrderNumber} Refunded", "Your refund has been completed."),
            OrderStatuses.Failed => ("Order", $"Order #{order.OrderNumber} Failed", string.IsNullOrWhiteSpace(note) ? "There was an issue with your order." : note),
            _ => ("Order", $"Order #{order.OrderNumber} Updated", $"Status updated to {newStatus}.")
        };

        return NotifyUserAsync(order.UserId, type, title, msg, $"/orders/{order.Id}");
    }
}
