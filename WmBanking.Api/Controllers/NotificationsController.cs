using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;

namespace WmBanking.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/notifications")]
public sealed class NotificationsController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<NotificationResponse>>>> GetMine(CancellationToken cancellationToken)
    {
        var notifications = await db.Notifications.AsNoTracking()
            .Where(notification => notification.UserId == UserId)
            .OrderByDescending(notification => notification.CreatedAt)
            .Select(notification => new NotificationResponse(
                notification.Id, notification.Title, notification.Message, notification.Type,
                notification.IsRead, notification.LinkUrl, notification.CreatedAt))
            .ToListAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<NotificationResponse>>.SuccessResponse(notifications));
    }

    [HttpPost("{id:guid}/read")]
    public async Task<ActionResult<ApiResponse<object>>> MarkRead(Guid id, CancellationToken cancellationToken)
    {
        var notification = await db.Notifications.FirstOrDefaultAsync(
            item => item.Id == id && item.UserId == UserId, cancellationToken);
        if (notification is null)
            return NotFound(ApiResponse<object>.ErrorResponse("Notification was not found."));
        notification.IsRead = true;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ApiResponse<object>.SuccessResponse(null!, "Notification marked as read."));
    }

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;
}
