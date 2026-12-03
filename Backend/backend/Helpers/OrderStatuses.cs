namespace backend.Helpers;

public static class OrderStatuses
{
    public const string Pending = "Pending";
    public const string AwaitingPayment = "AwaitingPayment";
    public const string Confirmed = "Confirmed";
    public const string Processing = "Processing";
    public const string Packed = "Packed";
    public const string Shipped = "Shipped";
    public const string OutForDelivery = "OutForDelivery";
    public const string Delivered = "Delivered";
    public const string CancellationRequested = "CancellationRequested";
    public const string Cancelled = "Cancelled";
    public const string ReturnRequested = "ReturnRequested";
    public const string Returned = "Returned";
    public const string RefundPending = "RefundPending";
    public const string Refunded = "Refunded";
    public const string Failed = "Failed";

    public static readonly string[] All =
    {
        Pending, AwaitingPayment, Confirmed, Processing, Packed,
        Shipped, OutForDelivery, Delivered,
        CancellationRequested, Cancelled,
        ReturnRequested, Returned, RefundPending, Refunded, Failed
    };

    private static readonly Dictionary<string, string[]> Allowed = new()
    {
        [Pending] = new[] { AwaitingPayment, Confirmed, Processing, Cancelled, Failed },
        [AwaitingPayment] = new[] { Confirmed, Processing, Cancelled, Failed },
        [Confirmed] = new[] { Processing, Packed, CancellationRequested, Cancelled },
        [Processing] = new[] { Packed, Shipped, CancellationRequested, Cancelled },
        [Packed] = new[] { Shipped, CancellationRequested, Cancelled },
        [CancellationRequested] = new[] { Cancelled, Confirmed, Processing, Packed },
        [Shipped] = new[] { OutForDelivery, Delivered },
        [OutForDelivery] = new[] { Delivered },
        [Delivered] = new[] { ReturnRequested },
        [ReturnRequested] = new[] { Returned, Delivered },
        [Returned] = new[] { RefundPending, Refunded },
        [RefundPending] = new[] { Refunded },
        [Cancelled] = Array.Empty<string>(),
        [Refunded] = Array.Empty<string>(),
        [Failed] = Array.Empty<string>()
    };

    public static bool CanTransition(string from, string to) =>
        Allowed.TryGetValue(from, out var next) && next.Contains(to);

    public static IReadOnlyList<string> GetAllowedNext(string from) =>
        Allowed.TryGetValue(from, out var next) ? next : Array.Empty<string>();

    public static bool IsPreShipment(string status) =>
        status is Pending or AwaitingPayment or Confirmed or Processing or Packed or CancellationRequested;

    public static string? Normalize(string? value) =>
        All.FirstOrDefault(s => string.Equals(s, value?.Trim(), StringComparison.OrdinalIgnoreCase));
}

public static class PaymentStatuses
{
    public const string Pending = "Pending";
    public const string Authorized = "Authorized";
    public const string Paid = "Paid";
    public const string Failed = "Failed";
    public const string Cancelled = "Cancelled";
    public const string PartiallyRefunded = "PartiallyRefunded";
    public const string Refunded = "Refunded";
}

public static class PaymentProviders
{
    public const string CashOnDelivery = "CashOnDelivery";
    public const string InstaPay = "InstaPay";
    public const string SmartWallet = "SmartWallet";
    public const string Stripe = "Stripe";

    public static readonly string[] All = { CashOnDelivery, InstaPay, SmartWallet, Stripe };

    public static string? Normalize(string? value) =>
        All.FirstOrDefault(p => string.Equals(p, value?.Trim(), StringComparison.OrdinalIgnoreCase));
}
