using backend.DTOs.Ai;
using backend.Helpers;
using backend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace backend.Controllers;

[ApiController]
[Route("api/ai")]
[EnableRateLimiting("ai")]
public class AiController : ControllerBase
{
    private readonly GeminiService _gemini;

    public AiController(GeminiService gemini) => _gemini = gemini;

    [HttpPost("chat")]
    public async Task<ActionResult<AiChatResponse>> Chat([FromBody] AiChatRequest request, CancellationToken ct)
    {
        if (request.Messages is null || request.Messages.Count == 0)
            return BadRequest(ApiResponse.Fail("At least one message is required."));
        if (request.Messages.Count > 30)
            return BadRequest(ApiResponse.Fail("Conversation history limit exceeded."));

        var result = await _gemini.ChatAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("compare")]
    public async Task<ActionResult<AiCompareResponse>> Compare([FromBody] AiCompareRequest request, CancellationToken ct)
    {
        if (request.ProductIds is null || request.ProductIds.Distinct().Count() < 2)
            return BadRequest(ApiResponse.Fail("Please select at least 2 distinct products to compare."));

        try
        {
            var result = await _gemini.CompareAsync(request, ct);
            return Ok(result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ApiResponse.Fail(ex.Message));
        }
    }
}
