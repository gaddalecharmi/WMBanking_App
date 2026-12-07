using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Models;
using WmBanking.Api.Services;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/applications")]
[Authorize]
public sealed class ProductApplicationsController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly SecurityService _security;

    public ProductApplicationsController(ApplicationDbContext db, SecurityService security)
    {
        _db = db;
        _security = security;
    }

    public record CreateOrUpdateApplicationRequest(
        string ProductId,
        decimal RequestedAmount,
        int? TenureMonths,
        string? VariantName,
        object? Details,
        object? KycForm,
        bool SubmitNow = false
    );

    [HttpPost]
    public async Task<IActionResult> CreateApplication([FromBody] CreateOrUpdateApplicationRequest req, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return BadRequest(ApiResponse<object>.Fail("Customer profile not found."));

        var product = await _db.BankingProducts.FirstOrDefaultAsync(p => p.ProductId == req.ProductId && p.IsActive, ct);
        if (product is null) return BadRequest(ApiResponse<object>.Fail("Selected product does not exist."));

        if (req.RequestedAmount <= 0)
            return BadRequest(ApiResponse<object>.Fail("Requested amount must be greater than zero."));

        if (req.SubmitNow && req.Details is JsonElement detailsEl && detailsEl.ValueKind == JsonValueKind.Object)
        {
            var monthlyIncome = detailsEl.TryGetProperty("monthlyIncome", out var incEl) && incEl.TryGetDecimal(out var inc) ? inc : 0m;
            var existingEmi = detailsEl.TryGetProperty("existingEmi", out var emiEl) && emiEl.TryGetDecimal(out var emi) ? emi : 0m;
            var netIncome = Math.Max(0m, monthlyIncome - existingEmi);

            if (product.ProductId == "credit-card")
            {
                var tierMin = req.VariantName switch
                {
                    "OneBank Travel" => 50000m,
                    "OneBank Rewards" => 35000m,
                    _ => 20000m
                };
                if (monthlyIncome < tierMin)
                    return BadRequest(ApiResponse<object>.Fail($"{req.VariantName ?? "Credit Card"} requires a minimum monthly salary of ₹{tierMin:N0}."));

                var maxCardLimit = Math.Min(500000m, Math.Round(netIncome * 3m, 0));
                if (req.RequestedAmount > maxCardLimit)
                    return BadRequest(ApiResponse<object>.Fail($"Requested credit limit ₹{req.RequestedAmount:N0} exceeds your salary-based limit of ₹{maxCardLimit:N0} (3x net monthly income)."));
            }
            else if (product.Category == "Loans")
            {
                if (monthlyIncome < product.MinMonthlyIncome)
                    return BadRequest(ApiResponse<object>.Fail($"Minimum monthly income for {product.Name} is ₹{product.MinMonthlyIncome:N0}."));

                if (existingEmi > monthlyIncome * 0.5m)
                    return BadRequest(ApiResponse<object>.Fail("Existing EMIs exceed 50% of your monthly income (FOIR limit)."));

                var maxLoan = Math.Min(2500000m, Math.Round(netIncome * 24m, 0));
                if (req.RequestedAmount > maxLoan)
                    return BadRequest(ApiResponse<object>.Fail($"Requested loan amount ₹{req.RequestedAmount:N0} exceeds your salary-based limit of ₹{maxLoan:N0}."));
            }
            else if (product.ProductId == "fixed-deposit" && req.RequestedAmount < 10000m)
            {
                return BadRequest(ApiResponse<object>.Fail("Minimum Fixed Deposit amount is ₹10,000."));
            }
            else if (product.ProductId == "recurring-deposit" && req.RequestedAmount < 1000m)
            {
                return BadRequest(ApiResponse<object>.Fail("Minimum Recurring Deposit installment is ₹1,000/month."));
            }
        }

        var prefix = req.ProductId switch
        {
            "personal-loan" => "OB-PL",
            "credit-card" => "OB-CC",
            "fixed-deposit" => "OB-FD",
            "recurring-deposit" => "OB-RD",
            _ => "OB-AP"
        };

        var reference = $"{prefix}-{DateTime.UtcNow.Year}-{System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 999999)}";
        var now = DateTime.UtcNow;

        var app = new ProductApplication
        {
            ApplicationReference = reference,
            CustomerId = customer.CustomerId,
            ProductId = product.ProductId,
            ProductName = product.Name,
            Status = req.SubmitNow ? "Submitted" : "Draft",
            RequestedAmount = req.RequestedAmount,
            TenureMonths = req.TenureMonths,
            VariantName = req.VariantName,
            DetailsJson = req.Details is null ? "{}" : JsonSerializer.Serialize(req.Details),
            KycFormJson = req.KycForm is null ? null : JsonSerializer.Serialize(req.KycForm),
            SubmittedAt = req.SubmitNow ? now : null,
            LastUpdatedAt = now,
        };

        _db.ProductApplications.Add(app);
        _db.ApplicationStatusHistories.Add(new ApplicationStatusHistory
        {
            ApplicationId = app.ApplicationId,
            PreviousStatus = null,
            NewStatus = app.Status,
            ChangedByUserId = userId,
            ChangedByName = $"{customer.FirstName} {customer.LastName}",
            Reason = req.SubmitNow ? "Customer submitted application" : "Saved as draft",
            CustomerMessage = req.SubmitNow ? "Your application has been submitted for review." : "Draft saved. Complete and submit whenever ready.",
            ChangedAt = now,
        });

        if (req.SubmitNow)
        {
            _db.Notifications.Add(new Notification
            {
                CustomerId = customer.CustomerId,
                UserId = userId,
                Title = "Application Submitted",
                Message = $"Your {product.Name} application ({reference}) has been submitted.",
                NotificationType = "ApplicationUpdate",
            });
        }

        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(userId, req.SubmitNow ? "ProductApplicationSubmitted" : "ProductApplicationDrafted", "ProductApplication", app.ApplicationId.ToString());

        return Ok(ApiResponse<object>.Ok(new
        {
            app.ApplicationId,
            app.ApplicationReference,
            app.ProductId,
            app.ProductName,
            app.Status,
            app.RequestedAmount,
            app.TenureMonths,
            app.VariantName,
            app.SubmittedAt,
            app.LastUpdatedAt
        }, req.SubmitNow ? "Application submitted successfully!" : "Application draft saved."));
    }

    [HttpGet("my")]
    public async Task<IActionResult> GetMyApplications([FromQuery] string? status, [FromQuery] string? search, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return Ok(ApiResponse<object>.Ok(Array.Empty<object>()));

        var query = _db.ProductApplications.AsNoTracking().Where(a => a.CustomerId == customer.CustomerId);

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(a => a.Status == status);

        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(a => a.ApplicationReference.Contains(search) || a.ProductName.Contains(search));

        var apps = await query
            .OrderByDescending(a => a.LastUpdatedAt)
            .Select(a => new
            {
                a.ApplicationId,
                a.ApplicationReference,
                a.ProductId,
                a.ProductName,
                a.Status,
                a.RequestedAmount,
                a.TenureMonths,
                a.VariantName,
                a.StaffMessage,
                a.RejectionReason,
                a.SubmittedAt,
                a.LastUpdatedAt
            }).ToListAsync(ct);

        return Ok(ApiResponse<object>.Ok(apps));
    }

    [HttpGet("{applicationId:guid}")]
    public async Task<IActionResult> GetApplication(Guid applicationId, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return NotFound();

        var app = await _db.ProductApplications
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId && a.CustomerId == customer.CustomerId, ct);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        var rawDocs = await _db.KycDocuments
            .AsNoTracking()
            .Where(d => d.ProductApplicationId == applicationId || d.CustomerId == customer.CustomerId)
            .OrderByDescending(d => d.UploadedAt)
            .Select(d => new
            {
                d.DocumentId,
                d.DocumentType,
                d.FileName,
                d.FileSize,
                d.VerificationStatus,
                d.RejectionReason,
                d.UploadedAt
            }).ToListAsync(ct);

        var docs = rawDocs
            .GroupBy(d => d.DocumentType, StringComparer.OrdinalIgnoreCase)
            .Select(g => g
                .OrderBy(d => d.VerificationStatus == "Verified" ? 0
                    : d.VerificationStatus is "UnderReview" or "AiVerified" ? 1
                    : d.VerificationStatus == "Uploaded" ? 2 : 3)
                .ThenByDescending(d => d.UploadedAt)
                .First())
            .OrderByDescending(d => d.UploadedAt)
            .ToList();

        var history = await _db.ApplicationStatusHistories
            .Where(h => h.ApplicationId == applicationId)
            .OrderBy(h => h.ChangedAt)
            .Select(h => new
            {
                h.HistoryId,
                h.PreviousStatus,
                h.NewStatus,
                h.ChangedByName,
                h.Reason,
                h.CustomerMessage,
                h.ChangedAt
            }).ToListAsync(ct);

        return Ok(ApiResponse<object>.Ok(new
        {
            app.ApplicationId,
            app.ApplicationReference,
            app.ProductId,
            app.ProductName,
            app.Status,
            friendlyStatus = MapFriendlyStatus(app.Status),
            app.RequestedAmount,
            app.TenureMonths,
            app.VariantName,
            details = JsonSerializer.Deserialize<object>(app.DetailsJson),
            app.StaffMessage,
            app.RejectionReason,
            app.SubmittedAt,
            app.LastUpdatedAt,
            fulfillment = app.Status == "Approved" ? BuildPostApprovalFulfillment(app) : null,
            documents = docs,
            timeline = history
        }));
    }

    [HttpPut("{applicationId:guid}")]
    public async Task<IActionResult> UpdateDraft(Guid applicationId, [FromBody] CreateOrUpdateApplicationRequest req, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return NotFound();

        var app = await _db.ProductApplications
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId && a.CustomerId == customer.CustomerId, ct);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));
        if (app.Status != "Draft") return BadRequest(ApiResponse<object>.Fail("Only Draft applications can be edited."));

        app.RequestedAmount = req.RequestedAmount;
        app.TenureMonths = req.TenureMonths;
        app.VariantName = req.VariantName;
        app.DetailsJson = req.Details is null ? app.DetailsJson : JsonSerializer.Serialize(req.Details);
        app.LastUpdatedAt = DateTime.UtcNow;

        if (req.SubmitNow)
        {
            app.Status = "Submitted";
            app.SubmittedAt = DateTime.UtcNow;
            _db.ApplicationStatusHistories.Add(new ApplicationStatusHistory
            {
                ApplicationId = app.ApplicationId,
                PreviousStatus = "Draft",
                NewStatus = "Submitted",
                ChangedByUserId = userId,
                ChangedByName = $"{customer.FirstName} {customer.LastName}",
                Reason = "Draft submitted by customer",
                CustomerMessage = "Your application has been submitted for review.",
            });
            _db.Notifications.Add(new Notification
            {
                CustomerId = customer.CustomerId,
                UserId = userId,
                Title = "Application Submitted",
                Message = $"Your application {app.ApplicationReference} has been submitted.",
                NotificationType = "ApplicationUpdate"
            });
        }

        await _db.SaveChangesAsync(ct);
        return Ok(ApiResponse<object>.Ok(new { app.ApplicationId, app.ApplicationReference, app.Status }, "Application updated."));
    }

    [HttpPost("{applicationId:guid}/submit")]
    public async Task<IActionResult> SubmitDraft(Guid applicationId, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return NotFound();

        var app = await _db.ProductApplications
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId && a.CustomerId == customer.CustomerId, ct);
        if (app is null) return NotFound();
        if (app.Status != "Draft" && app.Status != "DocumentsRequired")
            return BadRequest(ApiResponse<object>.Fail("Application cannot be submitted in its current state."));

        var prev = app.Status;
        app.Status = "Submitted";
        app.SubmittedAt ??= DateTime.UtcNow;
        app.LastUpdatedAt = DateTime.UtcNow;

        _db.ApplicationStatusHistories.Add(new ApplicationStatusHistory
        {
            ApplicationId = app.ApplicationId,
            PreviousStatus = prev,
            NewStatus = "Submitted",
            ChangedByUserId = userId,
            ChangedByName = $"{customer.FirstName} {customer.LastName}",
            Reason = "Submitted by customer",
            CustomerMessage = "Your application is queued for review.",
        });

        await _db.SaveChangesAsync(ct);
        return Ok(ApiResponse<object>.Ok(new { app.ApplicationReference, app.Status }, "Application submitted!"));
    }

    private static object BuildPostApprovalFulfillment(ProductApplication app)
    {
        var suffix = (Math.Abs(app.ApplicationId.GetHashCode()) % 9000 + 1000).ToString();
        var months = app.TenureMonths ?? 12;

        return app.ProductId switch
        {
            "credit-card" => new
            {
                title = $"{app.VariantName ?? "OneBank"} Credit Card Issued",
                referenceLabel = "Virtual Card Number",
                referenceValue = $"XXXX XXXX XXXX {suffix}",
                metrics = new[]
                {
                    new { label = "Approved Credit Limit", value = $"₹{app.RequestedAmount:N0}" },
                    new { label = "Billing Cycle", value = "15th of every month" },
                    new { label = "Dispatch Status", value = "Virtual Active • Physical in 3-5 days" },
                },
                nextSteps = new[]
                {
                    "Your virtual card is active immediately for online & UPI RuPay/card transactions.",
                    "Physical welcome kit & card will be delivered to your verified address in 3-5 business days.",
                    "Set your 4-digit Card PIN and international/online spend limits upon delivery."
                }
            },
            "personal-loan" => new
            {
                title = "Personal Loan Sanctioned & Disbursed",
                referenceLabel = "Loan Account Number",
                referenceValue = $"OBK-LN-{suffix}",
                metrics = new[]
                {
                    new { label = "Sanctioned & Disbursed", value = $"₹{app.RequestedAmount:N0}" },
                    new { label = "Interest Rate & Tenure", value = $"10.75% p.a. • {months} Months" },
                    new { label = "Estimated Monthly EMI", value = $"₹{CalculateEmi(app.RequestedAmount, 10.75m, months):N0} / mo" },
                },
                nextSteps = new[]
                {
                    "Loan amount has been credited to your linked OneBank Savings account (view in My Accounts).",
                    "Monthly EMI auto-debit begins on the 5th of next month.",
                    "Download your Sanction Letter or track transactions anytime from My Accounts."
                }
            },
            "fixed-deposit" => new
            {
                title = "Fixed Deposit Certificate Issued",
                referenceLabel = "FD Account Number",
                referenceValue = $"OBK-FD-{suffix}",
                metrics = new[]
                {
                    new { label = "Principal Deposit", value = $"₹{app.RequestedAmount:N0}" },
                    new { label = "Interest Rate & Tenure", value = $"7.15% p.a. • {months} Months" },
                    new { label = "Maturity Date", value = app.LastUpdatedAt.AddMonths(months).ToString("dd MMM yyyy") },
                },
                nextSteps = new[]
                {
                    "Your Fixed Deposit is active and earning 7.15% p.a. interest.",
                    "Interest payouts follow your selected payout preference (Monthly / Quarterly / At Maturity).",
                    "Maturity proceeds will be auto-credited to your linked OneBank account."
                }
            },
            _ => new
            {
                title = "Recurring Deposit Account Opened",
                referenceLabel = "RD Account Number",
                referenceValue = $"OBK-RD-{suffix}",
                metrics = new[]
                {
                    new { label = "Monthly Installment", value = $"₹{app.RequestedAmount:N0} / mo" },
                    new { label = "Interest Rate & Tenure", value = $"6.90% p.a. • {months} Months" },
                    new { label = "Maturity Date", value = app.LastUpdatedAt.AddMonths(months).ToString("dd MMM yyyy") },
                },
                nextSteps = new[]
                {
                    "Your Recurring Deposit is active with monthly auto-debit from your linked Savings account.",
                    "Ensure sufficient balance before the monthly installment due date.",
                    "Maturity proceeds will be auto-credited at the end of the tenure."
                }
            }
        };
    }

    private static decimal CalculateEmi(decimal principal, decimal annualRate, int months)
    {
        if (months <= 0) return principal;
        var r = (double)(annualRate / 1200m);
        var p = (double)principal;
        var emi = (p * r * Math.Pow(1 + r, months)) / (Math.Pow(1 + r, months) - 1);
        return Math.Round((decimal)emi, 0);
    }

    private static string MapFriendlyStatus(string status) => status switch
    {
        "Draft" => "Saved as Draft — complete and submit when ready.",
        "Submitted" => "Submitted — waiting for a reviewer to pick up your application.",
        "UnderReview" => "Under Review — our team is reviewing your application details.",
        "KycPending" => "KYC Pending — please complete your KYC form and document upload.",
        "DocumentsRequired" => "Action Required — please upload or replace the requested KYC document.",
        "OnHold" => "On Hold — temporarily paused pending verification.",
        "Approved" => "Approved — congratulations! Your application has been approved.",
        "Rejected" => "Not Approved — please see the recorded reason below.",
        "Cancelled" => "Cancelled.",
        _ => status
    };
}

