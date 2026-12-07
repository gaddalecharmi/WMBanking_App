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
[Route("api/staff")]
[Authorize(Roles = "KycReviewer,KycAgent,Admin")]
public sealed class StaffApplicationsController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly SecurityService _security;

    public StaffApplicationsController(ApplicationDbContext db, SecurityService security)
    {
        _db = db;
        _security = security;
    }

    [HttpGet("dashboard")]
    public async Task<IActionResult> GetStaffDashboard(CancellationToken ct)
    {
        var pendingApps = await _db.ProductApplications.CountAsync(a => a.Status == "Submitted" || a.Status == "UnderReview", ct);
        var docsRequiredApps = await _db.ProductApplications.CountAsync(a => a.Status == "DocumentsRequired", ct);
        var approvedApps = await _db.ProductApplications.CountAsync(a => a.Status == "Approved", ct);
        var rejectedApps = await _db.ProductApplications.CountAsync(a => a.Status == "Rejected", ct);
        var pendingDocs = await _db.KycDocuments.CountAsync(d =>
            d.VerificationStatus == "Uploaded" ||
            d.VerificationStatus == "UnderReview" ||
            d.VerificationStatus == "AiVerified" ||
            d.VerificationStatus == "AiFlagged", ct);
        var scheduledVideoKycs = await _db.VideoKycAppointments.CountAsync(a => a.AppointmentStatus == "Scheduled", ct);

        return Ok(ApiResponse<object>.Ok(new
        {
            pendingApps,
            docsRequiredApps,
            approvedApps,
            rejectedApps,
            pendingDocs,
            scheduledVideoKycs
        }));
    }

    [HttpGet("applications")]
    public async Task<IActionResult> GetApplicationQueue([FromQuery] string? status, [FromQuery] string? search, CancellationToken ct)
    {
        var query = from app in _db.ProductApplications
                    join cust in _db.Customers on app.CustomerId equals cust.CustomerId
                    select new { app, cust };

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(x => x.app.Status == status);

        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(x => x.app.ApplicationReference.Contains(search) || x.cust.FirstName.Contains(search) || x.cust.LastName.Contains(search));

        var list = await query
            .OrderByDescending(x => x.app.LastUpdatedAt)
            .Select(x => new
            {
                x.app.ApplicationId,
                x.app.ApplicationReference,
                customerName = $"{x.cust.FirstName} {x.cust.LastName}",
                x.app.ProductId,
                x.app.ProductName,
                x.app.Status,
                x.app.RequestedAmount,
                x.app.TenureMonths,
                x.app.VariantName,
                x.app.SubmittedAt,
                x.app.LastUpdatedAt
            }).ToListAsync(ct);

        return Ok(ApiResponse<object>.Ok(list));
    }

    [HttpGet("applications/{applicationId:guid}")]
    public async Task<IActionResult> GetApplicationDetail(Guid applicationId, CancellationToken ct)
    {
        var app = await _db.ProductApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId, ct);
        if (app is null) return NotFound();

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == app.CustomerId, ct);
        var rawDocs = await _db.KycDocuments
            .AsNoTracking()
            .Where(d => d.CustomerId == app.CustomerId)
            .OrderByDescending(d => d.UploadedAt)
            .Select(d => new
            {
                d.DocumentId,
                d.DocumentType,
                d.DocumentNumber,
                d.FileName,
                d.FileSize,
                d.VerificationStatus,
                d.AiVerificationStatus,
                d.AiConfidenceScore,
                d.AiVerificationSummary,
                d.RejectionReason,
                d.UploadedAt,
                d.ReviewedAt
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
            .ToListAsync(ct);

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
            details = JsonSerializer.Deserialize<object>(app.DetailsJson),
            app.StaffMessage,
            app.RejectionReason,
            customer = customer is null ? null : new
            {
                customer.CustomerId,
                fullName = $"{customer.FirstName} {customer.LastName}",
                customer.City,
                customer.State,
                customer.Occupation
            },
            documents = docs,
            history
        }));
    }

    public record StaffDecisionRequest(string? Reason, string? CustomerMessage);

    [HttpPost("applications/product/{applicationId:guid}/approve")]
    public async Task<IActionResult> ApproveProductApplication(Guid applicationId, [FromBody] StaffDecisionRequest? req, CancellationToken ct)
    {
        var staffId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var staffName = User.FindFirstValue(ClaimTypes.Name) ?? "Staff Reviewer";
        var app = await _db.ProductApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId, ct);
        if (app is null) return NotFound();
        if (app.Status == "Approved")
            return BadRequest(ApiResponse<object>.Fail("Application is already approved."));

        var prev = app.Status;
        var now = DateTime.UtcNow;
        var suffix = (Math.Abs(app.ApplicationId.GetHashCode()) % 9000 + 1000).ToString();

        var fulfillmentNote = app.ProductId switch
        {
            "credit-card" => $"Virtual {app.VariantName ?? "OneBank"} Credit Card (XXXX XXXX XXXX {suffix}) activated with ₹{app.RequestedAmount:N0} limit. Physical card dispatched (3-5 business days).",
            "personal-loan" => $"Loan Account OBK-LN-{suffix} sanctioned for ₹{app.RequestedAmount:N0} at 10.75% p.a. and disbursed to your linked OneBank account.",
            "fixed-deposit" => $"Fixed Deposit Certificate OBK-FD-{suffix} issued for ₹{app.RequestedAmount:N0} ({app.TenureMonths ?? 12} months at 7.15% p.a.).",
            "recurring-deposit" => $"Recurring Deposit Account OBK-RD-{suffix} opened for ₹{app.RequestedAmount:N0}/month ({app.TenureMonths ?? 12} months at 6.90% p.a.).",
            _ => "Your application has been approved."
        };

        app.Status = "Approved";
        app.StaffMessage = string.IsNullOrWhiteSpace(req?.CustomerMessage) || req.CustomerMessage == "Congratulations! Your OneBank application has been approved."
            ? fulfillmentNote
            : $"{req.CustomerMessage.Trim()} {fulfillmentNote}";
        app.LastUpdatedAt = now;

        _db.ApplicationStatusHistories.Add(new ApplicationStatusHistory
        {
            ApplicationId = applicationId,
            PreviousStatus = prev,
            NewStatus = "Approved",
            ChangedByUserId = staffId,
            ChangedByName = staffName,
            Reason = req?.Reason ?? "All checks verified and approved",
            CustomerMessage = app.StaffMessage,
        });

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == app.CustomerId, ct);
        if (customer is not null)
        {
            if (app.ProductId == "personal-loan")
            {
                var linkedAcct = await _db.BankAccounts
                    .Where(a => a.CustomerId == customer.CustomerId && a.AccountStatus == "Active")
                    .OrderBy(a => a.AccountType == "Savings" ? 0 : 1)
                    .FirstOrDefaultAsync(ct);

                if (linkedAcct is not null)
                {
                    linkedAcct.Balance += app.RequestedAmount;
                    _db.MockTransactions.Add(new MockTransaction
                    {
                        AccountId = linkedAcct.AccountId,
                        TransactionDate = now,
                        Description = $"Personal Loan Disbursement ({app.ApplicationReference})",
                        TransactionType = "Credit",
                        Amount = app.RequestedAmount,
                        ReferenceNumber = $"LN-{suffix}"
                    });
                }
            }

            _db.Notifications.Add(new Notification
            {
                CustomerId = customer.CustomerId,
                UserId = customer.ApplicationUserId,
                Title = $"{app.ProductName} Approved!",
                Message = fulfillmentNote,
                NotificationType = "ApplicationUpdate"
            });
        }

        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(staffId, "ProductApplicationApproved", "ProductApplication", applicationId.ToString());
        return Ok(ApiResponse<object>.Ok(new { app.Status }, "Application approved."));
    }

    [HttpPost("applications/product/{applicationId:guid}/reject")]
    public async Task<IActionResult> RejectProductApplication(Guid applicationId, [FromBody] StaffDecisionRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Reason))
            return BadRequest(ApiResponse<object>.Fail("A rejection reason is required."));

        var staffId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var staffName = User.FindFirstValue(ClaimTypes.Name) ?? "Staff Reviewer";
        var app = await _db.ProductApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId, ct);
        if (app is null) return NotFound();

        var prev = app.Status;
        app.Status = "Rejected";
        app.RejectionReason = req.Reason.Trim();
        app.StaffMessage = req.CustomerMessage ?? req.Reason.Trim();
        app.LastUpdatedAt = DateTime.UtcNow;

        _db.ApplicationStatusHistories.Add(new ApplicationStatusHistory
        {
            ApplicationId = applicationId,
            PreviousStatus = prev,
            NewStatus = "Rejected",
            ChangedByUserId = staffId,
            ChangedByName = staffName,
            Reason = app.RejectionReason,
            CustomerMessage = app.StaffMessage,
        });

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == app.CustomerId, ct);
        if (customer is not null)
        {
            _db.Notifications.Add(new Notification
            {
                CustomerId = customer.CustomerId,
                UserId = customer.ApplicationUserId,
                Title = "Application Update",
                Message = $"Your {app.ProductName} ({app.ApplicationReference}) was not approved. Reason: {app.RejectionReason}",
                NotificationType = "ApplicationUpdate"
            });
        }

        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(staffId, "ProductApplicationRejected", "ProductApplication", applicationId.ToString(), app.RejectionReason);
        return Ok(ApiResponse<object>.Ok(new { app.Status }, "Application rejected."));
    }

    public record RequestDocsPayload(string DocumentType, string Reason, string CustomerMessage);

    [HttpPost("applications/product/{applicationId:guid}/request-documents")]
    public async Task<IActionResult> RequestAdditionalDocuments(Guid applicationId, [FromBody] RequestDocsPayload req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Reason) || string.IsNullOrWhiteSpace(req.CustomerMessage))
            return BadRequest(ApiResponse<object>.Fail("Document type, reason, and customer message are required."));

        var staffId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var staffName = User.FindFirstValue(ClaimTypes.Name) ?? "Staff Reviewer";
        var app = await _db.ProductApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId, ct);
        if (app is null) return NotFound();

        var prev = app.Status;
        app.Status = "DocumentsRequired";
        app.StaffMessage = $"{req.DocumentType}: {req.CustomerMessage.Trim()}";
        app.LastUpdatedAt = DateTime.UtcNow;

        _db.ApplicationStatusHistories.Add(new ApplicationStatusHistory
        {
            ApplicationId = applicationId,
            PreviousStatus = prev,
            NewStatus = "DocumentsRequired",
            ChangedByUserId = staffId,
            ChangedByName = staffName,
            Reason = req.Reason.Trim(),
            CustomerMessage = app.StaffMessage,
        });

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == app.CustomerId, ct);
        if (customer is not null)
        {
            _db.Notifications.Add(new Notification
            {
                CustomerId = customer.CustomerId,
                UserId = customer.ApplicationUserId,
                Title = "Additional Document Required",
                Message = $"{app.ApplicationReference}: {app.StaffMessage}",
                NotificationType = "ActionRequired"
            });
        }

        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(staffId, "AdditionalDocumentsRequested", "ProductApplication", applicationId.ToString(), req.DocumentType);
        return Ok(ApiResponse<object>.Ok(new { app.Status }, "Document request sent to customer."));
    }

    public record ReviewDocumentRequest(string Decision, string? RejectionReason); // Verified or Rejected

    [HttpPost("documents/{documentId:guid}/review")]
    public async Task<IActionResult> ReviewDocument(Guid documentId, [FromBody] ReviewDocumentRequest req, CancellationToken ct)
    {
        var staffId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var doc = await _db.KycDocuments.FirstOrDefaultAsync(d => d.DocumentId == documentId, ct);
        if (doc is null) return NotFound();

        if (req.Decision == "Rejected" && string.IsNullOrWhiteSpace(req.RejectionReason))
            return BadRequest(ApiResponse<object>.Fail("A rejection reason is required when rejecting a document."));

        doc.VerificationStatus = req.Decision == "Verified" ? "Verified" : "Rejected";
        doc.RejectionReason = req.Decision == "Verified" ? null : req.RejectionReason?.Trim();
        doc.ReviewedByUserId = staffId;
        doc.ReviewedAt = DateTime.UtcNow;

        if (doc.CustomerId.HasValue)
        {
            if (doc.VerificationStatus == "Verified")
            {
                var allVerified = !await _db.KycDocuments.AnyAsync(d =>
                    d.CustomerId == doc.CustomerId.Value &&
                    d.DocumentId != doc.DocumentId &&
                    d.VerificationStatus != "Verified", ct);

                if (allVerified)
                {
                    var kycProfile = await _db.CustomerKycProfiles.FirstOrDefaultAsync(k => k.CustomerId == doc.CustomerId.Value, ct);
                    if (kycProfile is not null)
                    {
                        kycProfile.KycStatus = "Verified";
                        kycProfile.UpdatedAt = DateTime.UtcNow;
                    }
                }
            }

            var customer = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == doc.CustomerId.Value, ct);
            if (customer is not null)
            {
                _db.Notifications.Add(new Notification
                {
                    CustomerId = customer.CustomerId,
                    UserId = customer.ApplicationUserId,
                    Title = doc.VerificationStatus == "Verified" ? "KYC Document Verified" : "KYC Document Rejected",
                    Message = doc.VerificationStatus == "Verified"
                        ? $"Your {doc.DocumentType} ({doc.FileName}) has been verified by our Bank Reviewer."
                        : $"Your {doc.DocumentType} requires replacement: {doc.RejectionReason}",
                    NotificationType = "DocumentUpdate"
                });
            }
        }

        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(staffId, $"Document_{doc.VerificationStatus}", "KycDocument", doc.DocumentId.ToString(), doc.RejectionReason);
        return Ok(ApiResponse<object>.Ok(new { doc.DocumentId, doc.VerificationStatus }, "Document review saved."));
    }
}

