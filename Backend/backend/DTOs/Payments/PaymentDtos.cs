using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.Payments;

public class CreateStripeSessionRequest
{
    [Range(1, int.MaxValue)]
    public int OrderId { get; set; }

    public string? SuccessUrl { get; set; }
    public string? CancelUrl { get; set; }
}

public record CreateStripeSessionResponse(string SessionId, string Url);

public class VerifyStripeSessionRequest
{
    [Required]
    public string SessionId { get; set; } = string.Empty;
}

public record VerifyStripeSessionResponse(
    int OrderId,
    string OrderNumber,
    string PaymentStatus,
    string OrderStatus);
