using Microsoft.AspNetCore.Mvc;

namespace WmBanking.Api.Controllers;

/// <summary>
/// Provides a health check endpoint for the API.
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
    /// <summary>
    /// Returns the current health status of the API.
    /// </summary>
    /// <returns>An object containing the health status and UTC timestamp.</returns>
    [HttpGet]
    public IActionResult Get() =>
        Ok(new { status = "healthy", timestamp = DateTime.UtcNow });
}
