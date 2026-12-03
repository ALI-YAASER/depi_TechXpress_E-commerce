using backend.Helpers;
using Xunit;

namespace backend.Tests;

public class OrderStatusesTests
{
    [Theory]
    [InlineData(OrderStatuses.Pending, OrderStatuses.AwaitingPayment, true)]
    [InlineData(OrderStatuses.Pending, OrderStatuses.Confirmed, true)]
    [InlineData(OrderStatuses.Pending, OrderStatuses.Processing, true)]
    [InlineData(OrderStatuses.Pending, OrderStatuses.Cancelled, true)]
    [InlineData(OrderStatuses.Pending, OrderStatuses.Shipped, false)]
    [InlineData(OrderStatuses.Pending, OrderStatuses.Delivered, false)]
    [InlineData(OrderStatuses.Processing, OrderStatuses.Packed, true)]
    [InlineData(OrderStatuses.Processing, OrderStatuses.Shipped, true)]
    [InlineData(OrderStatuses.Processing, OrderStatuses.Cancelled, true)]
    [InlineData(OrderStatuses.Processing, OrderStatuses.Delivered, false)]
    [InlineData(OrderStatuses.Packed, OrderStatuses.Shipped, true)]
    [InlineData(OrderStatuses.CancellationRequested, OrderStatuses.Cancelled, true)]
    [InlineData(OrderStatuses.Shipped, OrderStatuses.OutForDelivery, true)]
    [InlineData(OrderStatuses.Shipped, OrderStatuses.Delivered, true)]
    [InlineData(OrderStatuses.Shipped, OrderStatuses.Cancelled, false)]
    [InlineData(OrderStatuses.Delivered, OrderStatuses.Cancelled, false)]
    [InlineData(OrderStatuses.Delivered, OrderStatuses.ReturnRequested, true)]
    [InlineData(OrderStatuses.ReturnRequested, OrderStatuses.Returned, true)]
    [InlineData(OrderStatuses.Returned, OrderStatuses.RefundPending, true)]
    [InlineData(OrderStatuses.RefundPending, OrderStatuses.Refunded, true)]
    [InlineData(OrderStatuses.Cancelled, OrderStatuses.Processing, false)]
    [InlineData(OrderStatuses.Refunded, OrderStatuses.Delivered, false)]
    public void CanTransition_ValidatesAllowedStateTransitions(string from, string to, bool expected)
    {
        var result = OrderStatuses.CanTransition(from, to);
        Assert.Equal(expected, result);
    }

    [Theory]
    [InlineData("pending", OrderStatuses.Pending)]
    [InlineData("awaitingpayment", OrderStatuses.AwaitingPayment)]
    [InlineData("PROCESSING", OrderStatuses.Processing)]
    [InlineData("shipped", OrderStatuses.Shipped)]
    [InlineData("outfordelivery", OrderStatuses.OutForDelivery)]
    [InlineData(" Delivered ", OrderStatuses.Delivered)]
    [InlineData("cancelled", OrderStatuses.Cancelled)]
    [InlineData("returnrequested", OrderStatuses.ReturnRequested)]
    [InlineData("UnknownStatus", null)]
    [InlineData("", null)]
    [InlineData(null, null)]
    public void Normalize_ReturnsCanonicalNameOrNull(string? input, string? expected)
    {
        var result = OrderStatuses.Normalize(input);
        Assert.Equal(expected, result);
    }
}
