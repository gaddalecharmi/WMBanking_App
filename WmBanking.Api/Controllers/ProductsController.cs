using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/products")]
[Authorize]
public sealed class ProductsController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public ProductsController(ApplicationDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> GetProducts([FromQuery] string? category, CancellationToken ct)
    {
        var query = _db.BankingProducts.Where(p => p.IsActive);
        if (!string.IsNullOrWhiteSpace(category) && !category.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(p => p.Category == category);

        var list = await query.OrderBy(p => p.Category).ThenBy(p => p.Name).ToListAsync(ct);

        var result = list.Select(p => new
        {
            p.ProductId,
            p.Name,
            p.Category,
            p.Description,
            p.SimulatedRateLabel,
            p.AmountRangeLabel,
            p.TenureLabel,
            benefits = JsonSerializer.Deserialize<string[]>(p.BenefitsJson) ?? [],
            eligibility = JsonSerializer.Deserialize<string[]>(p.EligibilityJson) ?? [],
            requiredDocuments = JsonSerializer.Deserialize<string[]>(p.RequiredDocumentsJson) ?? [],
            variants = JsonSerializer.Deserialize<object[]>(p.VariantsJson) ?? [],
            p.MinMonthlyIncome,
            p.MinAge,
            p.MaxAge
        });

        return Ok(ApiResponse<object>.Ok(result));
    }

    [HttpGet("{productId}")]
    public async Task<IActionResult> GetProduct(string productId, CancellationToken ct)
    {
        var p = await _db.BankingProducts.FirstOrDefaultAsync(x => x.ProductId == productId && x.IsActive, ct);
        if (p is null) return NotFound(ApiResponse<object>.Fail("Product not found."));

        return Ok(ApiResponse<object>.Ok(new
        {
            p.ProductId,
            p.Name,
            p.Category,
            p.Description,
            p.SimulatedRateLabel,
            p.AmountRangeLabel,
            p.TenureLabel,
            benefits = JsonSerializer.Deserialize<string[]>(p.BenefitsJson) ?? [],
            eligibility = JsonSerializer.Deserialize<string[]>(p.EligibilityJson) ?? [],
            requiredDocuments = JsonSerializer.Deserialize<string[]>(p.RequiredDocumentsJson) ?? [],
            variants = JsonSerializer.Deserialize<object[]>(p.VariantsJson) ?? [],
            p.MinMonthlyIncome,
            p.MinAge,
            p.MaxAge,
            disclaimer = "All interest rates, fees, and eligibility results shown are simulated for demonstration purposes only."
        }));
    }

    public record EligibilityCheckRequest(
        int Age,
        string EmploymentType,
        decimal MonthlyIncome,
        decimal ExistingMonthlyEmi,
        decimal RequestedAmount
    );

    [HttpPost("{productId}/eligibility-check")]
    public async Task<IActionResult> CheckEligibility(string productId, [FromBody] EligibilityCheckRequest req, CancellationToken ct)
    {
        var p = await _db.BankingProducts.FirstOrDefaultAsync(x => x.ProductId == productId && x.IsActive, ct);
        if (p is null) return NotFound(ApiResponse<object>.Fail("Product not found."));

        var reasons = new List<string>();

        if (req.Age < p.MinAge || req.Age > p.MaxAge)
            reasons.Add($"Applicant age must be between {p.MinAge} and {p.MaxAge} years.");

        if (p.MinMonthlyIncome > 0 && req.MonthlyIncome < p.MinMonthlyIncome)
            reasons.Add($"Minimum simulated monthly income requirement is ₹{p.MinMonthlyIncome:N0}.");

        var disposableIncome = Math.Max(0, req.MonthlyIncome - req.ExistingMonthlyEmi);
        if (p.Category == "Loans" && req.MonthlyIncome > 0 && req.ExistingMonthlyEmi > req.MonthlyIncome * 0.5m)
            reasons.Add("Existing monthly EMIs exceed 50% of declared monthly income.");

        var maxEligible = p.Category switch
        {
            "Loans" => Math.Round(disposableIncome * 24m, 0),
            "Cards" => Math.Round(req.MonthlyIncome * 3m, 0),
            _ => req.RequestedAmount
        };

        var eligible = reasons.Count == 0 && (p.Category != "Loans" || req.RequestedAmount <= maxEligible);
        if (reasons.Count == 0 && p.Category == "Loans" && req.RequestedAmount > maxEligible)
            reasons.Add($"Requested amount exceeds simulated demo cap of ₹{maxEligible:N0} based on your net monthly income.");

        return Ok(ApiResponse<object>.Ok(new
        {
            eligible,
            estimatedMaxEligibleAmount = maxEligible,
            reasons,
            disclaimer = "Demo eligibility simulation only — final approval requires application & KYC review."
        }));
    }
}

