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
            requiredDocuments = GetStandardRequiredDocuments(p.ProductId, p.RequiredDocumentsJson),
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
            requiredDocuments = GetStandardRequiredDocuments(p.ProductId, p.RequiredDocumentsJson),
            variants = JsonSerializer.Deserialize<object[]>(p.VariantsJson) ?? [],
            p.MinMonthlyIncome,
            p.MinAge,
            p.MaxAge
        }));
    }

    private static string[] GetStandardRequiredDocuments(string productId, string fallbackJson)
    {
        return productId switch
        {
            "credit-card" or "personal-loan" => ["PAN Card", "Aadhaar Card", "SSC Certificate", "Salary Slips / Income Proof"],
            "fixed-deposit" or "recurring-deposit" => ["PAN Card", "Aadhaar Card", "SSC Certificate"],
            _ => JsonSerializer.Deserialize<string[]>(fallbackJson) ?? ["PAN Card", "Aadhaar Card", "SSC Certificate"]
        };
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
            reasons.Add("Existing monthly EMIs exceed 50% of declared monthly income (FOIR limit).");

        var maxEligible = p.Category switch
        {
            "Loans" => Math.Min(2500000m, Math.Round(disposableIncome * 24m, 0)),
            "Cards" => Math.Min(500000m, Math.Round(disposableIncome * 3m, 0)),
            _ => req.RequestedAmount
        };

        var eligible = reasons.Count == 0 && (p.Category is not ("Loans" or "Cards") || req.RequestedAmount <= maxEligible);
        if (reasons.Count == 0 && p.Category == "Loans" && req.RequestedAmount > maxEligible)
            reasons.Add($"Requested loan exceeds your salary-based limit of ₹{maxEligible:N0} (24x net disposable income).");
        if (reasons.Count == 0 && p.Category == "Cards" && req.RequestedAmount > maxEligible)
            reasons.Add($"Requested credit limit exceeds your salary-based cap of ₹{maxEligible:N0} (3x net monthly income).");

        return Ok(ApiResponse<object>.Ok(new
        {
            eligible,
            estimatedMaxEligibleAmount = maxEligible,
            reasons
        }));
    }
}

