using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Models;

namespace WmBanking.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/callbacks")]
public sealed class CallbacksController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CallbackResponse>>>> GetMine(CancellationToken cancellationToken)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var requests = await db.CallbackRequests.AsNoTracking()
            .Where(callback => callback.UserId == userId)
            .OrderByDescending(callback => callback.CreatedAt)
            .ToListAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<CallbackResponse>>.SuccessResponse(requests.Select(ToResponse).ToList()));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<CallbackResponse>>> Create(
        CreateCallbackRequest request, CancellationToken cancellationToken)
    {
        if (!request.ConsentToCall)
            return BadRequest(ApiResponse<CallbackResponse>.ErrorResponse("Consent to receive a call is required."));
        var phoneNumber = request.PhoneNumber?.Trim() ?? string.Empty;
        if (!Regex.IsMatch(phoneNumber, "^[6-9][0-9]{9}$"))
            return BadRequest(ApiResponse<CallbackResponse>.ErrorResponse("Enter a valid 10-digit Indian mobile number."));
        if (string.IsNullOrWhiteSpace(request.Topic) || request.Topic.Length > 200)
            return BadRequest(ApiResponse<CallbackResponse>.ErrorResponse("Tell us what you need help with."));
        if (request.PreferredAt <= DateTimeOffset.UtcNow)
            return BadRequest(ApiResponse<CallbackResponse>.ErrorResponse("Choose a future callback time."));

        var callback = new CallbackRequest
        {
            UserId = User.FindFirstValue(ClaimTypes.NameIdentifier)!,
            PhoneNumber = phoneNumber,
            Topic = request.Topic.Trim(),
            PreferredAt = request.PreferredAt,
            ConsentToCall = request.ConsentToCall
        };
        db.CallbackRequests.Add(callback);
        db.Notifications.Add(new Notification
        {
            UserId = callback.UserId,
            Title = "Callback requested",
            Message = "We received your callback request and a representative will contact you.",
            Type = "Support"
        });
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ApiResponse<CallbackResponse>.SuccessResponse(ToResponse(callback), "Callback requested."));
    }

    [Authorize(Roles = "SupportAgent,Admin")]
    [HttpGet("queue")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CallbackResponse>>>> GetQueue(CancellationToken cancellationToken)
    {
        var requests = await db.CallbackRequests.AsNoTracking()
            .Where(callback => callback.Status == CallbackStatus.Requested || callback.Status == CallbackStatus.Scheduled)
            .OrderBy(callback => callback.PreferredAt)
            .ToListAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<CallbackResponse>>.SuccessResponse(requests.Select(ToResponse).ToList()));
    }

    [Authorize(Roles = "SupportAgent,Admin")]
    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<ApiResponse<CallbackResponse>>> UpdateStatus(
        Guid id, UpdateCallbackStatusRequest request, CancellationToken cancellationToken)
    {
        var callback = await db.CallbackRequests.FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (callback is null)
            return NotFound(ApiResponse<CallbackResponse>.ErrorResponse("Callback request was not found."));
        callback.Status = request.Status;
        callback.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ApiResponse<CallbackResponse>.SuccessResponse(ToResponse(callback), "Callback status updated."));
    }

    private static CallbackResponse ToResponse(CallbackRequest callback) => new(
        callback.Id, callback.PhoneNumber, callback.Topic, callback.PreferredAt,
        callback.ConsentToCall, callback.Status, callback.CreatedAt, callback.UpdatedAt);
}
