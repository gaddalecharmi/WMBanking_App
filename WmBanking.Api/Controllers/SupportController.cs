using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Models;

namespace WmBanking.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/support/tickets")]
public sealed class SupportController(ApplicationDbContext db, UserManager<ApplicationUser> userManager) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<TicketResponse>>>> GetMine(CancellationToken cancellationToken)
    {
        var tickets = await db.SupportTickets.AsNoTracking()
            .Include(ticket => ticket.Messages)
            .Where(ticket => ticket.UserId == UserId)
            .OrderByDescending(ticket => ticket.UpdatedAt)
            .ToListAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<TicketResponse>>.SuccessResponse(tickets.Select(ToResponse).ToList()));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<TicketResponse>>> Create(
        CreateTicketRequest request, CancellationToken cancellationToken)
    {
        if (request.ApplicationId.HasValue && !await db.BankingApplications.AnyAsync(
                application => application.Id == request.ApplicationId && application.UserId == UserId, cancellationToken))
            return BadRequest(ApiResponse<TicketResponse>.ErrorResponse("The application does not belong to this account."));

        var ticket = new SupportTicket
        {
            UserId = UserId,
            TicketNumber = $"TKT-{DateTime.UtcNow:yyyyMMdd}-{Random.Shared.Next(10000, 99999)}",
            Category = request.Category.Trim(),
            Subject = request.Subject.Trim(),
            Description = request.Description.Trim(),
            Priority = request.Priority,
            ApplicationId = request.ApplicationId
        };
        ticket.Messages.Add(new TicketMessage
        {
            TicketId = ticket.Id, SenderId = UserId, SenderName = User.Identity?.Name ?? "Customer",
            SenderRole = "Customer", Content = ticket.Description
        });
        db.SupportTickets.Add(ticket);
        await db.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(GetMine), null,
            ApiResponse<TicketResponse>.SuccessResponse(ToResponse(ticket), "Support ticket created."));
    }

    [HttpGet("agent")]
    [Authorize(Roles = "SupportAgent,Admin")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<TicketResponse>>>> GetAgentQueue(
        CancellationToken cancellationToken)
    {
        var tickets = await db.SupportTickets.AsNoTracking()
            .Include(ticket => ticket.Messages)
            .OrderByDescending(ticket => ticket.UpdatedAt)
            .ToListAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<TicketResponse>>.SuccessResponse(tickets.Select(ToResponse).ToList()));
    }

    [HttpPost("{id:guid}/messages")]
    public async Task<ActionResult<ApiResponse<TicketMessageResponse>>> AddMessage(
        Guid id, AddTicketMessageRequest request, CancellationToken cancellationToken)
    {
        var ticket = await db.SupportTickets.FirstOrDefaultAsync(
            item => item.Id == id && item.UserId == UserId, cancellationToken);
        if (ticket is null)
            return NotFound(ApiResponse<TicketMessageResponse>.ErrorResponse("Support ticket was not found."));
        if (ticket.Status is TicketStatus.Closed or TicketStatus.Resolved)
            return Conflict(ApiResponse<TicketMessageResponse>.ErrorResponse("This ticket is no longer accepting messages."));

        var user = await userManager.GetUserAsync(User);
        var message = new TicketMessage
        {
            TicketId = id, SenderId = UserId, SenderName = user?.FullName ?? "Customer",
            SenderRole = user?.Role ?? "Customer", Content = request.Content.Trim()
        };
        ticket.UpdatedAt = DateTimeOffset.UtcNow;
        ticket.Status = TicketStatus.Open;
        db.TicketMessages.Add(message);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ApiResponse<TicketMessageResponse>.SuccessResponse(ToResponse(message), "Message added."));
    }

    [HttpPost("{id:guid}/status")]
    [Authorize(Roles = "SupportAgent,Admin")]
    public async Task<ActionResult<ApiResponse<TicketResponse>>> UpdateStatus(
        Guid id, UpdateTicketStatusRequest request, CancellationToken cancellationToken)
    {
        var ticket = await db.SupportTickets.Include(item => item.Messages)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (ticket is null)
            return NotFound(ApiResponse<TicketResponse>.ErrorResponse("Support ticket was not found."));
        ticket.Status = request.Status;
        ticket.UpdatedAt = DateTimeOffset.UtcNow;
        db.Notifications.Add(new Notification
        {
            UserId = ticket.UserId,
            Title = "Support ticket updated",
            Message = $"Your ticket {ticket.TicketNumber} is now {ticket.Status}.",
            Type = "SupportReply",
            LinkUrl = "/customer/support"
        });
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ApiResponse<TicketResponse>.SuccessResponse(ToResponse(ticket), "Ticket status updated."));
    }

    [HttpPost("{id:guid}/ai-assistance")]
    [Authorize(Roles = "SupportAgent,Admin")]
    public async Task<ActionResult<ApiResponse<AiAssistanceResponse>>> GetAiAssistance(
        Guid id, CancellationToken cancellationToken)
    {
        var ticket = await db.SupportTickets.AsNoTracking().FirstOrDefaultAsync(
            item => item.Id == id, cancellationToken);
        if (ticket is null)
            return NotFound(ApiResponse<AiAssistanceResponse>.ErrorResponse("Support ticket was not found."));

        var urgency = ticket.Priority is TicketPriority.Critical or TicketPriority.High ? "High" : "Medium";
        var sentiment = ticket.Description.Contains("urgent", StringComparison.OrdinalIgnoreCase) ? "Negative" : "Neutral";
        var result = new AiAssistanceResponse(
            Guid.NewGuid(), ticket.Id, $"Customer needs help with: {ticket.Subject}.",
            sentiment, urgency, "Urgency is based on ticket priority and wording.",
            "Thank you for contacting OneJourney. We are reviewing your request and will update you shortly.",
            ["Review the customer's account and application context.", "Respond with the next concrete step.", "Set a follow-up reminder if more information is required."],
            DateTimeOffset.UtcNow);
        return Ok(ApiResponse<AiAssistanceResponse>.SuccessResponse(result, "AI assistance generated."));
    }

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;
    private static TicketResponse ToResponse(SupportTicket ticket) => new(
        ticket.Id, ticket.TicketNumber, ticket.Category, ticket.Subject, ticket.Description, ticket.Status, ticket.Priority,
        ticket.ApplicationId, ticket.CreatedAt, ticket.UpdatedAt, ticket.Messages.OrderBy(message => message.SentAt)
            .Select(ToResponse).ToList());
    private static TicketMessageResponse ToResponse(TicketMessage message) => new(
        message.Id, message.TicketId, message.SenderId, message.SenderName, message.SenderRole,
        message.Content, message.SentAt);
}
