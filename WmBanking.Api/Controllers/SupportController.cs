using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Interfaces;
using WmBanking.Api.Models;
using WmBanking.Api.Services;

namespace WmBanking.Api.Controllers;

[ApiController]
[Authorize]
public sealed class SupportController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SecurityService _security;
    private readonly IAISupportService _ai;

    public SupportController(
        ApplicationDbContext db,
        UserManager<ApplicationUser> userManager,
        SecurityService security,
        IAISupportService ai)
    {
        _db = db;
        _userManager = userManager;
        _security = security;
        _ai = ai;
    }

    public record CreateTicketRequest(
        string Subject,
        string Category,
        string Description,
        string Priority = "Medium",
        Guid? RelatedApplicationId = null
    );

    [HttpPost("api/support/tickets")]
    public async Task<IActionResult> CreateTicket([FromBody] CreateTicketRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Subject) || string.IsNullOrWhiteSpace(req.Description))
            return BadRequest(ApiResponse<object>.Fail("Subject and description are required."));

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var user = await _userManager.FindByIdAsync(userId);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (user is null || customer is null) return BadRequest(ApiResponse<object>.Fail("Customer profile not found."));

        var count = await _db.SupportTickets.CountAsync(ct);
        var ticketNum = $"OB-SUP-{DateTime.UtcNow.Year}-{(641 + count):D5}";

        var ticket = new SupportTicket
        {
            TicketNumber = ticketNum,
            CustomerId = customer.CustomerId,
            UserId = userId,
            Subject = req.Subject.Trim(),
            Category = string.IsNullOrWhiteSpace(req.Category) ? "General" : req.Category.Trim(),
            Description = req.Description.Trim(),
            Priority = req.Priority is "Low" or "Medium" or "High" or "Critical" ? req.Priority : "Medium",
            Status = "Open",
            RelatedApplicationId = req.RelatedApplicationId,
        };

        _db.SupportTickets.Add(ticket);
        var customerMsg = new TicketMessage
        {
            TicketId = ticket.TicketId,
            SenderUserId = userId,
            SenderName = user.FullName,
            SenderRole = "Customer",
            Message = ticket.Description,
            IsInternalNote = false,
        };
        _db.TicketMessages.Add(customerMsg);
        await _db.SaveChangesAsync(ct);

        // Run Multi-Agent AI Copilot automatically so the customer receives an instant intelligent reply
        await RunAutoAiReplyAsync(ticket, customer.CustomerId, ct);

        await _security.WriteAuditAsync(userId, "SupportTicketCreated", "SupportTicket", ticket.TicketId.ToString());

        return Ok(ApiResponse<object>.Ok(new
        {
            ticket.TicketId,
            ticket.TicketNumber,
            ticket.Subject,
            ticket.Category,
            ticket.Priority,
            ticket.Status,
            ticket.CreatedAt
        }, "Support ticket created and AI Assistant replied."));
    }

    [HttpGet("api/support/tickets/my")]
    public async Task<IActionResult> GetMyTickets(CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var list = await _db.SupportTickets
            .AsNoTracking()
            .Where(t => t.UserId == userId)
            .OrderByDescending(t => t.UpdatedAt)
            .Select(t => new
            {
                t.TicketId,
                t.TicketNumber,
                t.Subject,
                t.Category,
                t.Priority,
                t.Status,
                t.RelatedApplicationId,
                t.CreatedAt,
                t.UpdatedAt
            }).ToListAsync(ct);

        return Ok(ApiResponse<object>.Ok(list));
    }

    [HttpGet("api/support/tickets/{ticketId:guid}")]
    public async Task<IActionResult> GetCustomerTicketDetail(Guid ticketId, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var ticket = await _db.SupportTickets.AsNoTracking().FirstOrDefaultAsync(t => t.TicketId == ticketId && t.UserId == userId, ct);
        if (ticket is null) return NotFound(ApiResponse<object>.Fail("Ticket not found."));

        // Customers must NEVER see internal staff notes
        var messages = await _db.TicketMessages
            .AsNoTracking()
            .Where(m => m.TicketId == ticketId && !m.IsInternalNote)
            .OrderBy(m => m.SentAt)
            .Select(m => new
            {
                m.MessageId,
                m.SenderName,
                m.SenderRole,
                m.Message,
                m.SentAt
            }).ToListAsync(ct);

        return Ok(ApiResponse<object>.Ok(new
        {
            ticket.TicketId,
            ticket.TicketNumber,
            ticket.Subject,
            ticket.Category,
            ticket.Description,
            ticket.Priority,
            ticket.Status,
            ticket.CreatedAt,
            ticket.UpdatedAt,
            messages
        }));
    }

    public record TicketReplyRequest(string Message);

    [HttpPost("api/support/tickets/{ticketId:guid}/messages")]
    public async Task<IActionResult> CustomerReply(Guid ticketId, [FromBody] TicketReplyRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Message))
            return BadRequest(ApiResponse<object>.Fail("Message cannot be empty."));

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var userName = User.FindFirstValue(ClaimTypes.Name) ?? "Customer";
        var ticket = await _db.SupportTickets.FirstOrDefaultAsync(t => t.TicketId == ticketId && t.UserId == userId, ct);
        if (ticket is null) return NotFound();

        _db.TicketMessages.Add(new TicketMessage
        {
            TicketId = ticketId,
            SenderUserId = userId,
            SenderName = userName,
            SenderRole = "Customer",
            Message = req.Message.Trim(),
            IsInternalNote = false,
        });

        if (ticket.Status == "WaitingForCustomer") ticket.Status = "InProgress";
        ticket.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);

        // Auto-reply via Multi-Agent AI Orchestrator
        await RunAutoAiReplyAsync(ticket, ticket.CustomerId, ct);

        return Ok(ApiResponse<object>.Ok(new { sent = true }, "Reply sent."));
    }

    private async Task RunAutoAiReplyAsync(SupportTicket ticket, Guid customerId, CancellationToken ct)
    {
        var messages = await _db.TicketMessages
            .Where(m => m.TicketId == ticket.TicketId)
            .OrderBy(m => m.SentAt)
            .ToListAsync(ct);

        var relatedApp = ticket.RelatedApplicationId.HasValue
            ? await _db.ProductApplications.FirstOrDefaultAsync(a => a.ApplicationId == ticket.RelatedApplicationId.Value, ct)
            : await _db.ProductApplications.Where(a => a.CustomerId == customerId).OrderByDescending(a => a.LastUpdatedAt).FirstOrDefaultAsync(ct);

        var relatedDocs = await _db.KycDocuments.Where(d => d.CustomerId == customerId).ToListAsync(ct);

        var aiResult = await _ai.AnalyzeTicketAsync(ticket, messages, relatedApp, relatedDocs, "Professional", "SYSTEM-MULTI-AGENT", ct);

        _db.TicketMessages.Add(new TicketMessage
        {
            TicketId = ticket.TicketId,
            SenderUserId = "SYSTEM-AI",
            SenderName = "OneBank AI Assistant",
            SenderRole = "AI Assistant",
            Message = aiResult.SuggestedResponse,
            IsInternalNote = false,
            SentAt = DateTime.UtcNow,
        });

        ticket.Status = aiResult.Urgency == "High" ? "Escalated" : "WaitingForCustomer";
        ticket.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    // =====================================================
    // STAFF SUPPORT ENDPOINTS (SupportAgent & Admin)
    // =====================================================

    [HttpGet("api/staff/tickets")]
    [Authorize(Roles = "KycReviewer,KycAgent,SupportAgent,Admin")]
    public async Task<IActionResult> GetAllTickets([FromQuery] string? status, [FromQuery] string? priority, CancellationToken ct)
    {
        var query = from t in _db.SupportTickets.AsNoTracking()
                    join c in _db.Customers.AsNoTracking() on t.CustomerId equals c.CustomerId
                    select new { t, customerName = $"{c.FirstName} {c.LastName}" };

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(x => x.t.Status == status);

        if (!string.IsNullOrWhiteSpace(priority) && !priority.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(x => x.t.Priority == priority);

        var items = await query
            .OrderBy(x => x.t.Priority == "Critical" ? 0 : x.t.Priority == "High" ? 1 : x.t.Priority == "Medium" ? 2 : 3)
            .ThenByDescending(x => x.t.UpdatedAt)
            .Select(x => new
            {
                x.t.TicketId,
                x.t.TicketNumber,
                x.t.Subject,
                x.t.Category,
                x.t.Priority,
                x.t.Status,
                x.customerName,
                x.t.RelatedApplicationId,
                x.t.AssignedAgentId,
                x.t.CreatedAt,
                x.t.UpdatedAt,
                aiSentiment = _db.TicketAIAnalyses
                    .Where(a => a.TicketId == x.t.TicketId)
                    .OrderByDescending(a => a.GeneratedAt)
                    .Select(a => a.Sentiment)
                    .FirstOrDefault(),
                aiUrgency = _db.TicketAIAnalyses
                    .Where(a => a.TicketId == x.t.TicketId)
                    .OrderByDescending(a => a.GeneratedAt)
                    .Select(a => a.Urgency)
                    .FirstOrDefault()
            }).ToListAsync(ct);

        return Ok(ApiResponse<object>.Ok(items));
    }

    [HttpGet("api/staff/tickets/{ticketId:guid}")]
    [Authorize(Roles = "KycReviewer,KycAgent,SupportAgent,Admin")]
    public async Task<IActionResult> GetStaffTicketDetail(Guid ticketId, CancellationToken ct)
    {
        var ticket = await _db.SupportTickets.AsNoTracking().FirstOrDefaultAsync(t => t.TicketId == ticketId, ct);
        if (ticket is null) return NotFound();

        var customer = await _db.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.CustomerId == ticket.CustomerId, ct);
        var messages = await _db.TicketMessages
            .AsNoTracking()
            .Where(m => m.TicketId == ticketId)
            .OrderBy(m => m.SentAt)
            .ToListAsync(ct);

        var relatedApp = ticket.RelatedApplicationId.HasValue
            ? await _db.ProductApplications
                .AsNoTracking()
                .Where(a => a.ApplicationId == ticket.RelatedApplicationId.Value)
                .Select(a => new { a.ApplicationId, a.ApplicationReference, a.ProductName, a.Status, a.RequestedAmount })
                .FirstOrDefaultAsync(ct)
            : null;

        return Ok(ApiResponse<object>.Ok(new
        {
            ticket,
            customerName = customer is not null ? $"{customer.FirstName} {customer.LastName}" : "Customer",
            relatedApp,
            messages
        }));
    }

    [HttpPost("api/staff/tickets/{ticketId:guid}/messages")]
    [Authorize(Roles = "KycReviewer,KycAgent,SupportAgent,Admin")]
    public async Task<IActionResult> StaffReply(Guid ticketId, [FromBody] TicketReplyRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Message))
            return BadRequest(ApiResponse<object>.Fail("Reply cannot be empty."));

        var agentId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var agentName = User.FindFirstValue(ClaimTypes.Name) ?? "Support Agent";
        var ticket = await _db.SupportTickets.FirstOrDefaultAsync(t => t.TicketId == ticketId, ct);
        if (ticket is null) return NotFound();

        _db.TicketMessages.Add(new TicketMessage
        {
            TicketId = ticketId,
            SenderUserId = agentId,
            SenderName = agentName,
            SenderRole = User.FindFirstValue(ClaimTypes.Role) ?? "SupportAgent",
            Message = req.Message.Trim(),
            IsInternalNote = false,
        });

        ticket.AssignedAgentId ??= agentId;
        ticket.Status = "WaitingForCustomer";
        ticket.UpdatedAt = DateTime.UtcNow;

        _db.Notifications.Add(new Notification
        {
            CustomerId = ticket.CustomerId,
            UserId = ticket.UserId,
            Title = $"Support Reply: {ticket.TicketNumber}",
            Message = $"An agent replied to your ticket \"{ticket.Subject}\".",
            NotificationType = "SupportReply"
        });

        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(agentId, "SupportAgentReplied", "SupportTicket", ticketId.ToString());
        return Ok(ApiResponse<object>.Ok(new { sent = true }, "Response sent to customer."));
    }

    [HttpPost("api/staff/tickets/{ticketId:guid}/internal-notes")]
    [Authorize(Roles = "KycReviewer,KycAgent,SupportAgent,Admin")]
    public async Task<IActionResult> AddInternalNote(Guid ticketId, [FromBody] TicketReplyRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Message))
            return BadRequest(ApiResponse<object>.Fail("Note cannot be empty."));

        var agentId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var agentName = User.FindFirstValue(ClaimTypes.Name) ?? "Support Agent";
        var ticket = await _db.SupportTickets.FirstOrDefaultAsync(t => t.TicketId == ticketId, ct);
        if (ticket is null) return NotFound();

        _db.TicketMessages.Add(new TicketMessage
        {
            TicketId = ticketId,
            SenderUserId = agentId,
            SenderName = agentName,
            SenderRole = "InternalNote",
            Message = req.Message.Trim(),
            IsInternalNote = true,
        });

        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(agentId, "SupportInternalNoteAdded", "SupportTicket", ticketId.ToString());
        return Ok(ApiResponse<object>.Ok(new { saved = true }, "Internal note added."));
    }

    public record UpdateTicketStatusRequest(string Status);

    [HttpPatch("api/staff/tickets/{ticketId:guid}/status")]
    [Authorize(Roles = "KycReviewer,KycAgent,SupportAgent,Admin")]
    public async Task<IActionResult> UpdateTicketStatus(Guid ticketId, [FromBody] UpdateTicketStatusRequest req, CancellationToken ct)
    {
        var agentId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var ticket = await _db.SupportTickets.FirstOrDefaultAsync(t => t.TicketId == ticketId, ct);
        if (ticket is null) return NotFound();

        var prev = ticket.Status;
        ticket.Status = req.Status;
        ticket.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(agentId, "TicketStatusChanged", "SupportTicket", ticketId.ToString(), $"{prev} -> {req.Status}");
        return Ok(ApiResponse<object>.Ok(new { ticket.Status }, "Ticket status updated."));
    }
}

