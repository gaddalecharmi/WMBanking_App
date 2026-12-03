using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Interfaces;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/chat")]
public sealed class ChatController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly IAISupportService _ai;

    public ChatController(ApplicationDbContext db, IAISupportService ai)
    {
        _db = db;
        _ai = ai;
    }

    public record FloatingChatRequest(string Message, List<ChatTurnDto>? History);

    [HttpPost]
    [AllowAnonymous]
    public async Task<IActionResult> Chat([FromBody] FloatingChatRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Message))
            return BadRequest(ApiResponse<object>.Fail("Please enter a message."));

        var customerContext = "Guest visitor (not logged in).";
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.IsNullOrWhiteSpace(userId))
        {
            var customer = await _db.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
            if (customer is not null)
            {
                var accounts = await _db.BankAccounts.AsNoTracking()
                    .Where(a => a.CustomerId == customer.CustomerId)
                    .Select(a => $"{a.AccountType} ({a.AccountReference}, {a.AccountStatus})")
                    .ToListAsync(ct);

                var latestApp = await _db.ProductApplications.AsNoTracking()
                    .Where(a => a.CustomerId == customer.CustomerId)
                    .OrderByDescending(a => a.LastUpdatedAt)
                    .Select(a => $"{a.ProductName} ({a.ApplicationReference}): {a.Status}")
                    .FirstOrDefaultAsync(ct);

                var docs = await _db.KycDocuments.AsNoTracking()
                    .Where(d => d.CustomerId == customer.CustomerId)
                    .Select(d => $"{d.DocumentType}: {d.VerificationStatus}")
                    .ToListAsync(ct);

                customerContext =
                    $"Customer: {customer.FirstName} {customer.LastName}. " +
                    $"Accounts: {(accounts.Count > 0 ? string.Join(", ", accounts) : "None")}. " +
                    $"Latest Application: {latestApp ?? "None"}. " +
                    $"KYC Docs: {(docs.Count > 0 ? string.Join(", ", docs) : "None")}.";
            }
        }

        var reply = await _ai.QuickChatAsync(req.Message, req.History ?? [], customerContext, ct);
        return Ok(ApiResponse<object>.Ok(new { reply }));
    }
}
