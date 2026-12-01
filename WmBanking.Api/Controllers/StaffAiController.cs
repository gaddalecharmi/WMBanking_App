using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Interfaces;
using WmBanking.Api.Services;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/staff/ai/tickets")]
[Authorize(Roles = "KycReviewer,KycAgent,SupportAgent,Admin")]
public sealed class StaffAiController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly IAISupportService _ai;
    private readonly SecurityService _security;

    public StaffAiController(ApplicationDbContext db, IAISupportService ai, SecurityService security)
    {
        _db = db;
        _ai = ai;
        _security = security;
    }

    public record AiAnalyzeRequest(string Tone = "Professional");

    [HttpPost("{ticketId:guid}/analyze")]
    public async Task<IActionResult> AnalyzeTicket(Guid ticketId, [FromBody] AiAnalyzeRequest? req, CancellationToken ct)
    {
        var agentId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var ticket = await _db.SupportTickets.FirstOrDefaultAsync(t => t.TicketId == ticketId, ct);
        if (ticket is null) return NotFound(ApiResponse<object>.Fail("Ticket not found."));

        var messages = await _db.TicketMessages
            .Where(m => m.TicketId == ticketId)
            .OrderBy(m => m.SentAt)
            .ToListAsync(ct);

        var relatedApp = ticket.RelatedApplicationId.HasValue
            ? await _db.ProductApplications.FirstOrDefaultAsync(a => a.ApplicationId == ticket.RelatedApplicationId.Value, ct)
            : null;

        var relatedDocs = await _db.KycDocuments
            .Where(d => d.CustomerId == ticket.CustomerId)
            .ToListAsync(ct);

        var result = await _ai.AnalyzeTicketAsync(
            ticket,
            messages,
            relatedApp,
            relatedDocs,
            req?.Tone ?? "Professional",
            agentId,
            ct);

        await _security.WriteAuditAsync(agentId, "AiCopilotAnalyzed", "SupportTicket", ticketId.ToString(), result.Sentiment);
        return Ok(ApiResponse<AiAnalysisResponseDto>.Ok(result, "AI analysis generated."));
    }

    [HttpGet("{ticketId:guid}/history")]
    public async Task<IActionResult> GetHistory(Guid ticketId, CancellationToken ct)
    {
        var history = await _db.TicketAIAnalyses
            .Where(a => a.TicketId == ticketId)
            .OrderByDescending(a => a.GeneratedAt)
            .Take(10)
            .ToListAsync(ct);

        var formatted = history.Select(h => new
        {
            h.AnalysisId,
            h.TicketId,
            summary = JsonSerializer.Deserialize<object>(h.SummaryJson),
            h.Sentiment,
            h.SentimentConfidence,
            h.SentimentReason,
            h.Urgency,
            h.Tone,
            h.SuggestedResponse,
            nextBestActions = JsonSerializer.Deserialize<object[]>(h.NextBestActionsJson),
            h.GeneratedAt
        });

        return Ok(ApiResponse<object>.Ok(formatted));
    }
}

