using System;
using System.Collections.Generic;

namespace backend.Models;

public class Shipment
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public string Carrier { get; set; } = "TechXpress Express";
    public string? TrackingNumber { get; set; }
    public string Status { get; set; } = "Pending"; // Pending | LabelCreated | InTransit | OutForDelivery | Delivered | FailedAttempt | Returned
    public DateTime? EstimatedDeliveryAt { get; set; }
    public DateTime? ShippedAt { get; set; }
    public DateTime? DeliveredAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public virtual Order Order { get; set; } = null!;
    public virtual ICollection<ShipmentEvent> Events { get; set; } = new List<ShipmentEvent>();
}

public class ShipmentEvent
{
    public int Id { get; set; }
    public int ShipmentId { get; set; }
    public string Status { get; set; } = null!;
    public string? Location { get; set; }
    public string Description { get; set; } = null!;
    public DateTime OccurredAt { get; set; }

    public virtual Shipment Shipment { get; set; } = null!;
}
