using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/accounts")]
[Authorize]
public sealed class AccountsController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public AccountsController(ApplicationDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> GetMyAccounts(CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return Ok(ApiResponse<object>.Ok(Array.Empty<object>()));

        var accounts = await _db.BankAccounts
            .Where(a => a.CustomerId == customer.CustomerId)
            .OrderBy(a => a.AccountType)
            .Select(a => new
            {
                a.AccountId,
                a.AccountReference,
                a.MaskedAccountNumber,
                a.DebitCardLast4,
                a.AccountType,
                a.Branch,
                a.AccountStatus,
                a.Balance,
                a.ActivatedAt,
                a.CreatedAt
            }).ToListAsync(ct);

        return Ok(ApiResponse<object>.Ok(accounts));
    }

    [HttpGet("{accountId:guid}")]
    public async Task<IActionResult> GetAccount(Guid accountId, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return NotFound();

        var account = await _db.BankAccounts
            .Where(a => a.AccountId == accountId && a.CustomerId == customer.CustomerId)
            .Select(a => new
            {
                a.AccountId,
                a.AccountReference,
                a.MaskedAccountNumber,
                a.AccountType,
                a.Branch,
                a.AccountStatus,
                a.Balance,
                a.ActivatedAt,
                a.CreatedAt
            }).FirstOrDefaultAsync(ct);

        return account is null ? NotFound(ApiResponse<object>.Fail("Account not found.")) : Ok(ApiResponse<object>.Ok(account));
    }

    [HttpGet("{accountId:guid}/transactions")]
    public async Task<IActionResult> GetTransactions(Guid accountId, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return NotFound();

        var ownsAccount = await _db.BankAccounts.AnyAsync(a => a.AccountId == accountId && a.CustomerId == customer.CustomerId, ct);
        if (!ownsAccount) return Forbid();

        var txns = await _db.MockTransactions
            .Where(t => t.AccountId == accountId)
            .OrderByDescending(t => t.TransactionDate)
            .Select(t => new
            {
                t.TransactionId,
                t.Description,
                t.TransactionType,
                t.Amount,
                t.BalanceAfter,
                t.ReferenceNumber,
                t.TransactionDate
            }).ToListAsync(ct);

        return Ok(ApiResponse<object>.Ok(txns));
    }
}

