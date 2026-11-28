using System.Security.Claims;
using backend.DTOs.Payments;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/payments")]
public class PaymentsController : ControllerBase
{
    private readonly StripeService _stripe;
    public PaymentsController(StripeService stripe) => _stripe = stripe;

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [AllowAnonymous]
    [HttpGet("stripe/config")]
    public IActionResult GetStripeConfig() => Ok(_stripe.GetConfig());

    [Authorize]
    [HttpPost("stripe/create-payment-intent")]
    public async Task<IActionResult> CreatePaymentIntent(CreatePaymentIntentRequest req)
    {
        var r = await _stripe.CreatePaymentIntentAsync(UserId, req.OrderId);
        return r.Error is not null
            ? StatusCode(r.StatusCode, ApiResponse.Fail(r.Error))
            : Ok(r.Data);
    }

    [Authorize]
    [HttpPost("stripe/verify-payment-intent")]
    public async Task<IActionResult> VerifyPaymentIntent(VerifyPaymentIntentRequest req)
    {
        var r = await _stripe.VerifyPaymentIntentAsync(UserId, req.PaymentIntentId);
        return r.Error is not null
            ? StatusCode(r.StatusCode, ApiResponse.Fail(r.Error))
            : Ok(r.Data);
    }

    [Authorize]
    [HttpPost("stripe/create-checkout-session")]
    public async Task<IActionResult> CreateCheckoutSession(CreateStripeSessionRequest req)
    {
        var r = await _stripe.CreateCheckoutSessionAsync(UserId, req);
        return r.Error is not null
            ? StatusCode(r.StatusCode, ApiResponse.Fail(r.Error))
            : Ok(r.Data);
    }

    [Authorize]
    [HttpPost("stripe/verify-session")]
    public async Task<IActionResult> VerifySession(VerifyStripeSessionRequest req)
    {
        var r = await _stripe.VerifySessionAsync(UserId, req.SessionId);
        return r.Error is not null
            ? StatusCode(r.StatusCode, ApiResponse.Fail(r.Error))
            : Ok(r.Data);
    }

    [AllowAnonymous]
    [HttpPost("stripe/webhook")]
    public async Task<IActionResult> StripeWebhook()
    {
        using var reader = new StreamReader(Request.Body);
        var payload = await reader.ReadToEndAsync();
        var signature = Request.Headers["Stripe-Signature"].FirstOrDefault();

        var r = await _stripe.HandleWebhookAsync(payload, signature);
        return r.Error is not null
            ? StatusCode(r.StatusCode, ApiResponse.Fail(r.Error))
            : Ok(new { received = true });
    }
}
