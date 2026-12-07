using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Interfaces;
using WmBanking.Api.Models;
using WmBanking.Api.Services;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/kyc")]
[Authorize]
public sealed class KycController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly IDocumentStorageService _storage;
    private readonly IDocumentVerificationService _docVerifier;
    private readonly SecurityService _security;

    public KycController(
        ApplicationDbContext db,
        IDocumentStorageService storage,
        IDocumentVerificationService docVerifier,
        SecurityService security)
    {
        _db = db;
        _storage = storage;
        _docVerifier = docVerifier;
        _security = security;
    }

    [HttpGet("profile")]
    public async Task<IActionResult> GetKycProfile(CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return NotFound();

        var profile = await _db.CustomerKycProfiles.FirstOrDefaultAsync(k => k.CustomerId == customer.CustomerId, ct);
        return Ok(ApiResponse<object>.Ok(new
        {
            kycStatus = profile?.KycStatus ?? "Pending",
            updatedAt = profile?.UpdatedAt,
            kycData = profile is null ? null : JsonSerializer.Deserialize<object>(profile.KycDataJson)
        }));
    }

    [HttpPut("profile")]
    public async Task<IActionResult> SaveKycProfile([FromBody] JsonElement kycData, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return NotFound();

        var profile = await _db.CustomerKycProfiles.FirstOrDefaultAsync(k => k.CustomerId == customer.CustomerId, ct);
        if (profile is null)
        {
            profile = new CustomerKycProfile
            {
                CustomerId = customer.CustomerId,
                KycDataJson = kycData.GetRawText(),
                KycStatus = "Submitted",
                UpdatedAt = DateTime.UtcNow,
            };
            _db.CustomerKycProfiles.Add(profile);
        }
        else
        {
            profile.KycDataJson = kycData.GetRawText();
            profile.KycStatus = "Submitted";
            profile.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(userId, "KycFormSubmitted", "CustomerKycProfile", profile.KycProfileId.ToString());

        return Ok(ApiResponse<object>.Ok(new { profile.KycStatus, profile.UpdatedAt }, "Individual KYC details saved successfully."));
    }

    [HttpGet("documents")]
    public async Task<IActionResult> GetMyDocuments(CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await ResolveOrCreateCustomerAsync(userId, ct);
        if (customer is null) return Ok(ApiResponse<object>.Ok(Array.Empty<object>()));

        var onboardingAppIds = await _db.AccountOpeningApplications
            .AsNoTracking()
            .Where(a => a.CustomerId == customer.CustomerId)
            .Select(a => a.ApplicationId)
            .ToListAsync(ct);

        var rawDocs = await _db.KycDocuments
            .AsNoTracking()
            .Where(d => d.CustomerId == customer.CustomerId || (d.ApplicationId.HasValue && onboardingAppIds.Contains(d.ApplicationId.Value)))
            .OrderByDescending(d => d.UploadedAt)
            .Select(d => new
            {
                d.DocumentId,
                d.DocumentType,
                d.DocumentNumber,
                d.IssueDate,
                d.ExpiryDate,
                d.FileName,
                d.FileSize,
                d.MimeType,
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

        return Ok(ApiResponse<object>.Ok(docs));
    }

    [HttpPost("documents")]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public async Task<IActionResult> UploadDocument(
        [FromForm] string documentType,
        [FromForm] string? documentNumber,
        [FromForm] DateTime? issueDate,
        [FromForm] DateTime? expiryDate,
        [FromForm] Guid? replaceDocumentId,
        [FromForm] Guid? productApplicationId,
        IFormFile file,
        CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await ResolveOrCreateCustomerAsync(userId, ct);
        if (customer is null) return BadRequest(ApiResponse<object>.Fail("Customer profile not found."));

        (string storageKey, string safeName, long fileSize, string contentType, string fileHash) saved;
        try
        {
            saved = await _storage.SaveAsync(file, ct);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }

        // Prevent duplicate identical upload for the same document type
        if (!replaceDocumentId.HasValue)
        {
            var existingDoc = await _db.KycDocuments.FirstOrDefaultAsync(d =>
                d.CustomerId == customer.CustomerId &&
                d.DocumentType == documentType &&
                d.FileHash == saved.fileHash, ct);
            if (existingDoc is not null)
            {
                await _storage.DeleteAsync(saved.storageKey, ct);
                if (existingDoc.VerificationStatus is "Verified" or "UnderReview" or "AiVerified" or "Uploaded")
                {
                    return Ok(ApiResponse<object>.Ok(new
                    {
                        existingDoc.DocumentId,
                        existingDoc.DocumentType,
                        existingDoc.FileName,
                        existingDoc.FileSize,
                        existingDoc.VerificationStatus,
                        existingDoc.UploadedAt
                    }, "This document is already on file and ready for review."));
                }
                return Conflict(ApiResponse<object>.Fail($"This exact file has already been uploaded as {documentType}."));
            }
        }

        var resolvedDocType = string.IsNullOrWhiteSpace(documentType) ? "Identity Proof" : documentType.Trim();
        var holderName = $"{customer.FirstName} {customer.LastName}".Trim();
        var aiCheck = await _docVerifier.VerifyDocumentAsync(
            resolvedDocType,
            documentNumber,
            expiryDate,
            saved.storageKey,
            saved.safeName,
            saved.contentType,
            saved.fileSize,
            holderName,
            ct);

        if (aiCheck.AiStatus == "AiFlagged")
        {
            await _storage.DeleteAsync(saved.storageKey, ct);
            await _security.WriteAuditAsync(userId, "KycDocumentRejectedByAi", "KycDocument", resolvedDocType, aiCheck.Summary);
            return BadRequest(ApiResponse<object>.Fail(
                $"You uploaded the wrong document for {resolvedDocType}. Please upload the correct {resolvedDocType}. ({aiCheck.Summary})"));
        }

        if (replaceDocumentId.HasValue)
        {
            var oldDoc = await _db.KycDocuments
                .FirstOrDefaultAsync(d => d.DocumentId == replaceDocumentId.Value && d.CustomerId == customer.CustomerId, ct);
            if (oldDoc is not null)
            {
                oldDoc.StorageKey = saved.storageKey;
                oldDoc.FileHash = saved.fileHash;
                oldDoc.FileName = saved.safeName;
                oldDoc.FileSize = saved.fileSize;
                oldDoc.MimeType = saved.contentType;
                oldDoc.DocumentNumber = documentNumber?.Trim() ?? oldDoc.DocumentNumber;
                oldDoc.IssueDate = issueDate ?? oldDoc.IssueDate;
                oldDoc.ExpiryDate = expiryDate ?? oldDoc.ExpiryDate;
                oldDoc.VerificationStatus = "UnderReview";
                oldDoc.AiVerificationStatus = aiCheck.AiStatus;
                oldDoc.AiConfidenceScore = aiCheck.ConfidenceScore;
                oldDoc.AiVerificationSummary = aiCheck.Summary;
                oldDoc.RejectionReason = null;
                oldDoc.ReviewedByUserId = null;
                oldDoc.ReviewedAt = null;
                oldDoc.UploadedAt = DateTime.UtcNow;

                await _db.SaveChangesAsync(ct);
                await _security.WriteAuditAsync(userId, "KycDocumentReplaced", "KycDocument", oldDoc.DocumentId.ToString(), aiCheck.AiStatus);
                return Ok(ApiResponse<object>.Ok(new
                {
                    oldDoc.DocumentId,
                    oldDoc.FileName,
                    oldDoc.VerificationStatus
                }, "Replacement document uploaded and queued for Bank Reviewer approval."));
            }
        }

        var doc = new KycDocument
        {
            CustomerId = customer.CustomerId,
            ProductApplicationId = productApplicationId,
            DocumentType = resolvedDocType,
            DocumentNumber = documentNumber?.Trim(),
            IssueDate = issueDate,
            ExpiryDate = expiryDate,
            StorageKey = saved.storageKey,
            FileHash = saved.fileHash,
            FileName = saved.safeName,
            FileSize = saved.fileSize,
            MimeType = saved.contentType,
            VerificationStatus = "UnderReview", // Customer sees UnderReview; AI pre-verification details are stored for Bank Reviewer
            AiVerificationStatus = aiCheck.AiStatus,
            AiConfidenceScore = aiCheck.ConfidenceScore,
            AiVerificationSummary = aiCheck.Summary,
        };
        _db.KycDocuments.Add(doc);
        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(userId, "KycDocumentUploaded", "KycDocument", doc.DocumentId.ToString(), aiCheck.AiStatus);

        return Ok(ApiResponse<object>.Ok(new
        {
            doc.DocumentId,
            doc.DocumentType,
            doc.FileName,
            doc.FileSize,
            doc.VerificationStatus,
            doc.UploadedAt
        }, "Document uploaded and queued for Bank Reviewer verification."));
    }

    [HttpGet("documents/{documentId:guid}/download")]
    public async Task<IActionResult> DownloadDocument(Guid documentId, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var role = User.FindFirstValue(ClaimTypes.Role);
        var doc = await _db.KycDocuments.FirstOrDefaultAsync(d => d.DocumentId == documentId, ct);
        if (doc is null) return NotFound();

        if (role != "KycReviewer" && role != "KycAgent" && role != "SupportAgent" && role != "Admin")
        {
            var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
            if (customer is null || doc.CustomerId != customer.CustomerId) return Forbid();
        }

        var stream = await _storage.OpenReadAsync(doc.StorageKey, ct);
        if (stream is null) return NotFound(ApiResponse<object>.Fail("Demo placeholder file not stored on disk."));

        return File(stream, doc.MimeType, doc.FileName);
    }

    [HttpDelete("documents/{documentId:guid}")]
    public async Task<IActionResult> DeleteDocument(Guid documentId, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return NotFound();

        var doc = await _db.KycDocuments
            .FirstOrDefaultAsync(d => d.DocumentId == documentId && d.CustomerId == customer.CustomerId, ct);
        if (doc is null) return NotFound();
        if (doc.VerificationStatus == "Verified")
            return BadRequest(ApiResponse<object>.Fail("Verified documents cannot be deleted."));

        await _storage.DeleteAsync(doc.StorageKey, ct);
        _db.KycDocuments.Remove(doc);
        await _db.SaveChangesAsync(ct);
        return Ok(ApiResponse<object>.Ok(new { deleted = true }, "Document removed."));
    }

    private async Task<Customer?> ResolveOrCreateCustomerAsync(string? userId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(userId)) return null;

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is not null) return customer;

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return null;

        if (!string.IsNullOrWhiteSpace(user.PhoneNumber))
        {
            var appCustomerId = await _db.AccountOpeningApplications
                .Where(a => a.MobileNumber == user.PhoneNumber && a.CustomerId != null)
                .OrderByDescending(a => a.LastUpdatedAt)
                .Select(a => a.CustomerId)
                .FirstOrDefaultAsync(ct);

            if (appCustomerId.HasValue)
            {
                customer = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == appCustomerId.Value, ct);
                if (customer is not null)
                {
                    customer.ApplicationUserId = user.Id;
                    await _db.SaveChangesAsync(ct);
                    return customer;
                }
            }
        }

        var parts = (user.FullName ?? "OneBank Customer").Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
        customer = new Customer
        {
            ApplicationUserId = user.Id,
            FirstName = parts.Length > 0 ? parts[0] : "OneBank",
            LastName = parts.Length > 1 ? parts[1] : "Customer",
        };
        _db.Customers.Add(customer);
        await _db.SaveChangesAsync(ct);
        return customer;
    }
}

