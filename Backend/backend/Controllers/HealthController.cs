using backend.Data;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
    private readonly TechXpressDbContext _db;

    public HealthController(TechXpressDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var dbHealthy = false;
        try
        {
            dbHealthy = await _db.Database.CanConnectAsync(ct);
        }
        catch
        {
            dbHealthy = false;
        }

        var payload = new
        {
            Status = dbHealthy ? "Healthy" : "Unhealthy",
            Database = dbHealthy ? "Connected" : "Unreachable",
            Timestamp = DateTime.UtcNow,
            Environment = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") ?? "Production",
            Service = "TechXpress Web API",
            Version = "1.0.0"
        };

        return dbHealthy ? Ok(payload) : StatusCode(StatusCodes.Status503ServiceUnavailable, payload);
    }
}
