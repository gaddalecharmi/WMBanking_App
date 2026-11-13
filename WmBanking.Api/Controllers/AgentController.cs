using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Models;

namespace WmBanking.Api.Controllers;

[Authorize(Roles = "SupportAgent,Admin")]
[ApiController]
[Route("api/agent")]
public sealed class AgentController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet("applications")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ApplicationResponse>>>> GetApplications(
        CancellationToken cancellationToken)
    {
        var applications = await db.BankingApplications.AsNoTracking()
            .OrderByDescending(application => application.UpdatedAt)
            .ToListAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<ApplicationResponse>>.SuccessResponse(
            applications.Select(ToResponse).ToList()));
    }

    [HttpPost("applications/{id:guid}/decision")]
    public async Task<ActionResult<ApiResponse<ApplicationResponse>>> Decide(
        Guid id, DecideApplicationRequest request, CancellationToken cancellationToken)
    {
        var application = await db.BankingApplications.FirstOrDefaultAsync(
            item => item.Id == id, cancellationToken);
        if (application is null)
            return NotFound(ApiResponse<ApplicationResponse>.ErrorResponse("Application was not found."));
        if (request.Status is ApplicationStatus.Draft or ApplicationStatus.Submitted)
            return BadRequest(ApiResponse<ApplicationResponse>.ErrorResponse(
                "An agent decision must be UnderReview, ActionRequired, Approved, or Rejected."));

        application.Status = request.Status;
        application.DecisionReason = request.Reason?.Trim();
        application.UpdatedAt = DateTimeOffset.UtcNow;
        db.Notifications.Add(new Notification
        {
            UserId = application.UserId,
            Title = $"Application {request.Status}",
            Message = string.IsNullOrWhiteSpace(request.Reason)
                ? $"Your application {application.ReferenceNumber} is now {request.Status}."
                : request.Reason.Trim(),
            Type = request.Status is ApplicationStatus.Approved or ApplicationStatus.Rejected
                ? "ApplicationUpdate" : "ActionRequired",
            LinkUrl = $"/customer/applications/{application.Id}"
        });
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ApiResponse<ApplicationResponse>.SuccessResponse(ToResponse(application),
            "Application decision saved."));
    }

    private static ApplicationResponse ToResponse(BankingApplication application) => new(
        application.Id, application.ReferenceNumber, application.ProductId, application.Status,
        Deserialize<Dictionary<string, string>>(application.PersonalDetailsJson),
        Deserialize<Dictionary<string, string>>(application.ProductSpecificDetailsJson),
        Deserialize<Dictionary<string, bool>>(application.DeclarationsJson),
        application.ReviewerNotes, application.DecisionReason, application.CreatedAt, application.UpdatedAt);

    private static T Deserialize<T>(string value) where T : new() =>
        System.Text.Json.JsonSerializer.Deserialize<T>(value) ?? new T();
}
