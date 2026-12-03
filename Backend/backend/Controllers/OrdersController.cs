using System.Security.Claims;
using backend.DTOs.Orders;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace backend.Controllers;

[ApiController]
[Authorize]
[Route("api/orders")]
public class OrdersController : ControllerBase
{
    private readonly OrderService _orders;
    private readonly CartService _cart;

    public OrdersController(OrderService orders, CartService cart)
    {
        _orders = orders;
        _cart = cart;
    }

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpPost]
    [EnableRateLimiting("checkout")]
    public async Task<IActionResult> Create(CreateOrderRequest req)
    {
        var idempotencyKey = Request.Headers["Idempotency-Key"].FirstOrDefault();
        var r = await _orders.CreateAsync(UserId, req, idempotencyKey);
        if (r.Error is not null) return StatusCode(r.StatusCode, ApiResponse.Fail(r.Error));
        return CreatedAtAction(nameof(GetById), new { id = r.Order!.Id }, r.Order);
    }

    [AllowAnonymous]
    [HttpPost("guest")]
    [EnableRateLimiting("checkout")]
    public async Task<IActionResult> CreateGuest(CreateGuestOrderRequest req)
    {
        var idempotencyKey = Request.Headers["Idempotency-Key"].FirstOrDefault();
        var r = await _orders.CreateGuestAsync(req, idempotencyKey);
        return r.Error is not null ? StatusCode(r.StatusCode, ApiResponse.Fail(r.Error)) : StatusCode(r.StatusCode, r.Order);
    }

    [AllowAnonymous]
    [HttpGet("track")]
    public async Task<IActionResult> TrackGuest([FromQuery] string orderNumber, [FromQuery] string token)
    {
        var dto = await _orders.TrackGuestOrderAsync(orderNumber, token);
        return dto is null ? NotFound(ApiResponse.Fail("Order not found or invalid tracking token.")) : Ok(dto);
    }

    [AllowAnonymous]
    [HttpPost("track/cancel")]
    public async Task<IActionResult> CancelGuest([FromQuery] string orderNumber, [FromQuery] string token, CancelOrderRequest? req)
    {
        var r = await _orders.CancelGuestOrderAsync(orderNumber, token, req?.Note);
        return r.Error is not null ? StatusCode(r.StatusCode, ApiResponse.Fail(r.Error)) : Ok(r.Order);
    }

    [HttpGet("my")]
    public async Task<IActionResult> My([FromQuery] MyOrdersQuery query)
    {
        var result = await _orders.ListMineAsync(UserId, query);
        return result is null ? BadRequest(ApiResponse.Fail("Unknown order status.")) : Ok(result);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var dto = await _orders.GetForUserAsync(UserId, id);
        return dto is null ? NotFound(ApiResponse.Fail("Order not found.")) : Ok(dto);
    }

    [HttpPost("{id:int}/cancel")]
    public async Task<IActionResult> Cancel(int id, CancelOrderRequest? req)
    {
        var r = await _orders.CancelAsync(UserId, id, req?.Note);
        return r.Error is not null ? StatusCode(r.StatusCode, ApiResponse.Fail(r.Error)) : Ok(r.Order);
    }

    [HttpPost("{id:int}/payment-proof")]
    public async Task<IActionResult> SubmitPaymentProof(int id, SubmitPaymentProofRequest req)
    {
        var r = await _orders.SubmitPaymentProofAsync(UserId, id, req);
        return r.Error is not null ? StatusCode(r.StatusCode, ApiResponse.Fail(r.Error)) : Ok(r.Order);
    }

    [HttpPost("{id:int}/reorder")]
    public async Task<IActionResult> Reorder(int id)
    {
        var added = await _orders.ReorderIntoCartAsync(UserId, id, _cart);
        if (added < 0) return NotFound(ApiResponse.Fail("Order not found."));
        return Ok(new { addedCount = added, cart = await _cart.GetCartAsync(UserId) });
    }
}
