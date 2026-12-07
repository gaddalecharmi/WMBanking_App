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
[Route("api/staff/video-kyc")]
[Authorize(Roles = "KycReviewer,KycAgent,Admin")]
public sealed class StaffVideoKycController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly SecurityService _security;

    public StaffVideoKycController(ApplicationDbContext db, SecurityService security)
    {
        _db = db;
        _security = security;
    }

    [HttpGet("appointments")]
    public async Task<IActionResult> GetAppointments()
    {
        var list = await (from appt in _db.VideoKycAppointments
                          join app in _db.AccountOpeningApplications on appt.ApplicationId equals app.ApplicationId
                          join cust in _db.Customers on app.CustomerId equals cust.CustomerId into custJoin
                          from customer in custJoin.DefaultIfEmpty()
                          orderby appt.AppointmentDate, appt.StartTime
                          select new
                          {
                              appt.AppointmentId,
                              appt.ApplicationId,
                              app.ApplicationReference,
                              app.AccountType,
                              app.ApplicationStatus,
                              applicantName = customer != null ? $"{customer.FirstName} {customer.LastName}" : "Applicant",
                              maskedMobile = SecurityService.MaskMobile(app.MobileNumber),
                              appointmentDate = appt.AppointmentDate.ToString("yyyy-MM-dd"),
                              appt.StartTime,
                              appt.EndTime,
                              appt.TimeZone,
                              appt.AppointmentStatus
                          }).ToListAsync();

        return Ok(ApiResponse<object>.Ok(list));
    }

    [HttpGet("appointments/{appointmentId:guid}")]
    public async Task<IActionResult> GetAppointmentDetail(Guid appointmentId)
    {
        var appt = await _db.VideoKycAppointments.FirstOrDefaultAsync(a => a.AppointmentId == appointmentId);
        if (appt is null) return NotFound(ApiResponse<object>.Fail("Appointment not found."));

        var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == appt.ApplicationId);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        var customer = app.CustomerId.HasValue
            ? await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == app.CustomerId)
            : null;

        var docs = await _db.KycDocuments
            .Where(d => d.ApplicationId == app.ApplicationId)
            .Select(d => new
            {
                d.DocumentId,
                d.DocumentType,
                d.FileName,
                d.FileSize,
                d.VerificationStatus,
                d.UploadedAt
            }).ToListAsync();

        var verification = await _db.KycVerifications
            .Where(v => v.ApplicationId == app.ApplicationId)
            .OrderByDescending(v => v.CreatedAt)
            .FirstOrDefaultAsync();

        return Ok(ApiResponse<object>.Ok(new
        {
            appt.AppointmentId,
            appt.AppointmentStatus,
            appointmentDate = appt.AppointmentDate.ToString("yyyy-MM-dd"),
            appt.StartTime,
            appt.EndTime,
            appt.TimeZone,
            application = new
            {
                app.ApplicationId,
                app.ApplicationReference,
                app.AccountType,
                app.ApplicationStatus,
                maskedMobile = SecurityService.MaskMobile(app.MobileNumber),
                personalDetails = string.IsNullOrEmpty(app.PersonalDetailsJson) ? null : JsonSerializer.Deserialize<object>(app.PersonalDetailsJson),
                kycDetails = string.IsNullOrEmpty(app.KycDetailsJson) ? null : JsonSerializer.Deserialize<object>(app.KycDetailsJson),
            },
            applicantName = customer != null ? $"{customer.FirstName} {customer.LastName}" : "Applicant",
            documents = docs,
            verification
        }));
    }

    [HttpPost("{applicationId:guid}/start")]
    public async Task<IActionResult> StartVideoSession(Guid applicationId)
    {
        var agentId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var appt = await _db.VideoKycAppointments
            .Where(a => a.ApplicationId == applicationId && a.AppointmentStatus == "Scheduled")
            .FirstOrDefaultAsync();

        if (appt is not null)
        {
            appt.AppointmentStatus = "InProgress";
            appt.AgentId = agentId;
            appt.UpdatedAt = DateTime.UtcNow;

            var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
            if (app?.CustomerId is Guid custId)
            {
                var customer = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == custId);
                if (customer is not null)
                {
                    _db.Notifications.Add(new Notification
                    {
                        CustomerId = customer.CustomerId,
                        UserId = customer.ApplicationUserId,
                        Title = "Video KYC Session Started",
                        Message = $"Your KYC Agent has started the Video KYC session for {app.ApplicationReference}. Open your Dashboard Action Center to join now.",
                        NotificationType = "ActionRequired"
                    });
                }
            }

            await _db.SaveChangesAsync();
        }

        await _security.WriteAuditAsync(agentId, "VideoKycSessionStarted", "AccountOpeningApplication", applicationId.ToString());
        return Ok(ApiResponse<object>.Ok(new { started = true, startedAt = DateTime.UtcNow }, "Simulated Video KYC session started."));
    }

    public record CompleteVerificationRequest(
        Dictionary<string, bool> Checklist,
        string Decision, // Successful, MoreInfoRequired, Failed
        string? Comments
    );

    [HttpPost("{applicationId:guid}/complete")]
    public async Task<IActionResult> CompleteVerification(Guid applicationId, [FromBody] CompleteVerificationRequest req)
    {
        var agentId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        if (req.Decision is "MoreInfoRequired" or "Failed" && string.IsNullOrWhiteSpace(req.Comments))
            return BadRequest(ApiResponse<object>.Fail("Please provide a reason for requesting more information or rejecting verification."));

        var now = DateTime.UtcNow;
        var verification = new KycVerification
        {
            ApplicationId = applicationId,
            AgentId = agentId,
            VerificationStatus = req.Decision,
            ChecklistDataJson = JsonSerializer.Serialize(req.Checklist ?? []),
            Comments = req.Comments?.Trim(),
            CompletedAt = now,
        };
        _db.KycVerifications.Add(verification);

        var appt = await _db.VideoKycAppointments
            .Where(a => a.ApplicationId == applicationId && (a.AppointmentStatus == "InProgress" || a.AppointmentStatus == "Scheduled"))
            .FirstOrDefaultAsync();
        if (appt is not null)
        {
            appt.AppointmentStatus = req.Decision == "Successful" ? "Completed" : "Completed";
            appt.UpdatedAt = now;
        }

        // Update docs & application status
        var docs = await _db.KycDocuments.Where(d => d.ApplicationId == applicationId).ToListAsync();
        foreach (var d in docs)
        {
            d.VerificationStatus = req.Decision == "Successful" ? "Verified" : (req.Decision == "MoreInfoRequired" ? "ResubmissionRequired" : "Rejected");
            d.ReviewedAt = now;
        }

        app.ApplicationStatus = req.Decision switch
        {
            "Successful" => "UnderReview",
            "MoreInfoRequired" => "AdditionalInfoRequired",
            "Failed" => "VerificationFailed",
            _ => app.ApplicationStatus
        };
        app.LastUpdatedAt = now;

        await _db.SaveChangesAsync();
        await _security.WriteAuditAsync(agentId, $"VideoKyc_{req.Decision}", "AccountOpeningApplication", applicationId.ToString(), req.Comments);

        return Ok(ApiResponse<object>.Ok(new { app.ApplicationStatus, verification.VerificationStatus }, "Verification decision recorded."));
    }

    [HttpPost("/api/staff/applications/{applicationId:guid}/approve")]
    public async Task<IActionResult> ApproveAndActivate(Guid applicationId)
    {
        var agentId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        if (!app.CustomerId.HasValue)
            return BadRequest(ApiResponse<object>.Fail("Customer profile missing for this application."));

        if (app.ApplicationStatus == "AccountActivated")
            return BadRequest(ApiResponse<object>.Fail("This application has already been activated."));

        var alreadyHasAccountType = await _db.BankAccounts.AnyAsync(a =>
            a.CustomerId == app.CustomerId.Value &&
            a.AccountType == app.AccountType &&
            a.AccountStatus != "Closed");
        if (alreadyHasAccountType)
        {
            var reason = $"Customer already has an active {app.AccountType} account. Only one {app.AccountType} account is permitted per person.";
            app.ApplicationStatus = "Rejected";
            app.RejectionReason = reason;
            app.LastUpdatedAt = DateTime.UtcNow;

            var existingCust = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == app.CustomerId.Value);
            if (existingCust is not null)
            {
                _db.Notifications.Add(new Notification
                {
                    CustomerId = existingCust.CustomerId,
                    UserId = existingCust.ApplicationUserId,
                    Title = $"Duplicate {app.AccountType} Application Closed",
                    Message = $"Your application {app.ApplicationReference} was not activated because you already have an active {app.AccountType} account.",
                    NotificationType = "ApplicationUpdate"
                });
            }

            await _db.SaveChangesAsync();
            await _security.WriteAuditAsync(agentId, "DuplicateAccountApplicationRejected", "AccountOpeningApplication", applicationId.ToString(), reason);
            return BadRequest(ApiResponse<object>.Fail(reason));
        }

        var now = DateTime.UtcNow;
        var last4 = Random.Shared.Next(1000, 9999).ToString();
        var account = new BankAccount
        {
            CustomerId = app.CustomerId.Value,
            AccountReference = $"OBK-{(app.AccountType == "Current" ? "CUR" : "SAV")}-{last4}",
            MaskedAccountNumber = $"XXXX XXXX {last4}",
            AccountType = app.AccountType,
            Branch = "OneBank Digital Branch",
            AccountStatus = "Active",
            DebitCardLast4 = Random.Shared.Next(1000, 9999).ToString(),
            ActivatedAt = now,
        };
        _db.BankAccounts.Add(account);

        app.ApplicationStatus = "AccountActivated";
        app.ApprovedAt = now;
        app.LastUpdatedAt = now;

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == app.CustomerId);
        if (customer is not null)
        {
            _db.Notifications.Add(new Notification
            {
                CustomerId = customer.CustomerId,
                UserId = customer.ApplicationUserId,
                Title = "Congratulations! Your OneBank account has been activated.",
                Message = $"Your {account.AccountType} account ({account.MaskedAccountNumber}) is now active. Debit Card ending in {account.DebitCardLast4}.",
                NotificationType = "Activation"
            });
        }

        await _db.SaveChangesAsync();
        await _security.WriteAuditAsync(agentId, "ApplicationApprovedAndActivated", "AccountOpeningApplication", applicationId.ToString(), account.AccountReference);

        return Ok(ApiResponse<object>.Ok(new
        {
            app.ApplicationReference,
            app.ApplicationStatus,
            maskedAccountNumber = account.MaskedAccountNumber,
            account.AccountType,
            account.Branch,
            account.ActivatedAt
        }, "Application approved and fictional OneBank account activated!"));
    }

    public record RejectApplicationRequest(string Reason);

    [HttpPost("/api/staff/applications/{applicationId:guid}/reject")]
    public async Task<IActionResult> RejectApplication(Guid applicationId, [FromBody] RejectApplicationRequest req)
    {
        var agentId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        if (string.IsNullOrWhiteSpace(req.Reason))
            return BadRequest(ApiResponse<object>.Fail("A rejection reason is required."));

        app.ApplicationStatus = "Rejected";
        app.RejectedAt = DateTime.UtcNow;
        app.RejectionReason = req.Reason.Trim();
        app.LastUpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        await _security.WriteAuditAsync(agentId, "ApplicationRejected", "AccountOpeningApplication", applicationId.ToString(), req.Reason);

        return Ok(ApiResponse<object>.Ok(new { app.ApplicationStatus, app.RejectionReason }, "Application rejected."));
    }
}

