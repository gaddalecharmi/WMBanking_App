using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Models;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/dashboard")]
[Authorize]
public sealed class DashboardController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;

    public DashboardController(ApplicationDbContext db, UserManager<ApplicationUser> userManager)
    {
        _db = db;
        _userManager = userManager;
    }

    [HttpGet]
    public async Task<IActionResult> GetDashboard(CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var user = userId is null ? null : await _userManager.FindByIdAsync(userId);
        if (user is null) return Unauthorized(ApiResponse<object>.Fail("Session invalid."));

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == user.Id, ct);

        var accounts = customer is null
            ? []
            : await _db.BankAccounts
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

        var applications = customer is null
            ? []
            : await _db.ProductApplications
                .Where(a => a.CustomerId == customer.CustomerId)
                .OrderByDescending(a => a.LastUpdatedAt)
                .Select(a => new
                {
                    a.ApplicationId,
                    a.ApplicationReference,
                    accountType = a.ProductName,
                    applicationStatus = a.Status,
                    a.SubmittedAt,
                    a.LastUpdatedAt
                }).ToListAsync(ct);

        var unreadNotifications = await _db.Notifications
            .CountAsync(n => n.UserId == user.Id && n.ReadAt == null, ct);

        var firstName = customer?.FirstName ?? user.FullName.Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "Customer";

        return Ok(ApiResponse<object>.Ok(new
        {
            firstName,
            fullName = user.FullName,
            totalBalance = accounts.Sum(a => a.Balance),
            accountCount = accounts.Count,
            applicationCount = applications.Count,
            unreadNotifications,
            accounts,
            applications
        }));
    }

    [HttpGet("action-center")]
    public async Task<IActionResult> GetActionCenter(CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var user = userId is null ? null : await _userManager.FindByIdAsync(userId);
        if (user is null) return Unauthorized(ApiResponse<object>.Fail("Session invalid."));

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == user.Id, ct);
        var actions = new List<object>();

        if (customer is not null)
        {
            var activeAccountTypes = await _db.BankAccounts
                .AsNoTracking()
                .Where(a => a.CustomerId == customer.CustomerId && a.AccountStatus != "Closed")
                .Select(a => a.AccountType)
                .ToListAsync(ct);

            var apps = await _db.AccountOpeningApplications
                .AsNoTracking()
                .Where(a => a.CustomerId == customer.CustomerId || a.MobileNumber == user.PhoneNumber)
                .ToListAsync(ct);

            foreach (var app in apps)
            {
                var rejectedDocs = await _db.KycDocuments
                    .AsNoTracking()
                    .Where(d => d.ApplicationId == app.ApplicationId &&
                        (d.VerificationStatus == "Rejected" || d.VerificationStatus == "ResubmissionRequired"))
                    .ToListAsync(ct);

                foreach (var doc in rejectedDocs)
                {
                    actions.Add(new
                    {
                        id = $"doc-{doc.DocumentId}",
                        title = $"Re-upload {doc.DocumentType}",
                        description = doc.RejectionReason ?? "Document requires correction or a clearer copy.",
                        reference = app.ApplicationReference,
                        priority = "High",
                        status = "Action Required",
                        actionLabel = "View Application",
                        actionUrl = $"/applications/{app.ApplicationId}",
                        deadline = (string?)null
                    });
                }

                if (app.ApplicationStatus is "Draft" or "OtpVerified" or "DocumentsPending")
                {
                    if (activeAccountTypes.Contains(app.AccountType, StringComparer.OrdinalIgnoreCase))
                        continue;

                    actions.Add(new
                    {
                        id = $"app-incomplete-{app.ApplicationId}",
                        title = $"Complete {app.AccountType} Account Application",
                        description = "Finish uploading your KYC documents and schedule Video KYC.",
                        reference = app.ApplicationReference,
                        priority = "Medium",
                        status = app.ApplicationStatus,
                        actionLabel = "Resume Application",
                        actionUrl = "/open-account",
                        deadline = (string?)null
                    });
                }
                else if (app.ApplicationStatus is "AppointmentScheduled" or "VideoKycPending")
                {
                    var appt = await _db.VideoKycAppointments
                        .AsNoTracking()
                        .Where(v => v.ApplicationId == app.ApplicationId &&
                                    (v.AppointmentStatus == "InProgress" || v.AppointmentStatus == "Scheduled"))
                        .OrderByDescending(v => v.CreatedAt)
                        .FirstOrDefaultAsync(ct);

                    var isLive = appt?.AppointmentStatus == "InProgress";
                    actions.Add(new
                    {
                        id = $"appt-{app.ApplicationId}",
                        title = isLive ? "Video KYC Session Live Now" : "Upcoming Video KYC Appointment",
                        description = isLive
                            ? "Your KYC Agent has started the Video KYC call. Click Join Video KYC to attend."
                            : appt is not null
                                ? $"Keep your original PAN and ID proof ready for {appt.AppointmentDate:dd MMM yyyy} at {appt.StartTime} IST."
                                : "Your Video KYC verification is pending.",
                        reference = app.ApplicationReference,
                        priority = "High",
                        status = isLive ? "Live Now" : "Scheduled",
                        actionLabel = isLive ? "Join Video KYC" : "Open Meeting Room",
                        actionUrl = $"/applications/{app.ApplicationId}",
                        deadline = appt is not null ? $"{appt.AppointmentDate:dd MMM yyyy}, {appt.StartTime} IST" : null
                    });
                }
                else if (app.ApplicationStatus == "AdditionalInfoRequired")
                {
                    actions.Add(new
                    {
                        id = $"info-{app.ApplicationId}",
                        title = "Additional Information Requested",
                        description = "Our KYC team has requested clarification or updated documents.",
                        reference = app.ApplicationReference,
                        priority = "High",
                        status = "Action Required",
                        actionLabel = "Review Request",
                        actionUrl = $"/applications/{app.ApplicationId}",
                        deadline = (string?)null
                    });
                }
            }

            // Product Applications & Customer KYC Documents
            var prodApps = await _db.ProductApplications
                .Where(a => a.CustomerId == customer.CustomerId)
                .ToListAsync(ct);

            foreach (var pApp in prodApps)
            {
                if (pApp.Status == "Draft")
                {
                    actions.Add(new
                    {
                        id = $"prod-draft-{pApp.ApplicationId}",
                        title = $"Complete {pApp.ProductName} Draft",
                        description = "Your application is saved as a draft. Review and submit to begin processing.",
                        reference = pApp.ApplicationReference,
                        priority = "Medium",
                        status = "Draft",
                        actionLabel = "View Applications",
                        actionUrl = "/applications",
                        deadline = (string?)null
                    });
                }
                else if (pApp.Status == "DocumentsRequired")
                {
                    actions.Add(new
                    {
                        id = $"prod-docs-{pApp.ApplicationId}",
                        title = $"Documents Required: {pApp.ProductName}",
                        description = pApp.StaffMessage ?? "Additional or replacement KYC document required.",
                        reference = pApp.ApplicationReference,
                        priority = "High",
                        status = "Action Required",
                        actionLabel = "Upload Documents",
                        actionUrl = "/kyc-documents",
                        deadline = (string?)null
                    });
                }
            }

            var rejectedCustomerDocs = await _db.KycDocuments
                .Where(d => d.CustomerId == customer.CustomerId && (d.VerificationStatus == "Rejected" || d.VerificationStatus == "ReplacementRequired"))
                .ToListAsync(ct);

            foreach (var rDoc in rejectedCustomerDocs)
            {
                actions.Add(new
                {
                    id = $"kyc-rej-{rDoc.DocumentId}",
                    title = $"Replace Rejected {rDoc.DocumentType}",
                    description = rDoc.RejectionReason ?? "Document was rejected during review. Upload a clearer file.",
                    reference = rDoc.FileName,
                    priority = "High",
                    status = "Rejected",
                    actionLabel = "Replace Document",
                    actionUrl = "/kyc-documents",
                    deadline = (string?)null
                });
            }

            // Check if customer has any unregistered OneBank accounts
            var totalAccounts = await _db.BankAccounts.CountAsync(a => a.CustomerId == customer.CustomerId, ct);
            var regAccounts = await _db.DigitalBankingRegistrations.CountAsync(
                r => r.CustomerId == customer.CustomerId && r.RegistrationStatus == "Active", ct);

            if (totalAccounts > regAccounts)
            {
                actions.Add(new
                {
                    id = "unregistered-acct",
                    title = "Link Additional OneBank Account",
                    description = $"You have {totalAccounts - regAccounts} OneBank account(s) not yet linked to EaseBanking.",
                    reference = "Digital Access",
                    priority = "Low",
                    status = "Available",
                    actionLabel = "Link Account",
                    actionUrl = "/existing-customer",
                    deadline = (string?)null
                });
            }
        }

        return Ok(ApiResponse<object>.Ok(actions));
    }

    [HttpGet("recent-activity")]
    public async Task<IActionResult> GetRecentActivity(CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var user = userId is null ? null : await _userManager.FindByIdAsync(userId);
        if (user is null) return Unauthorized(ApiResponse<object>.Fail("Session invalid."));

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == user.Id, ct);
        var activities = new List<object>();

        var notifications = await _db.Notifications
            .Where(n => n.UserId == user.Id)
            .OrderByDescending(n => n.CreatedAt)
            .Take(5)
            .ToListAsync(ct);

        foreach (var n in notifications)
        {
            activities.Add(new
            {
                id = $"notif-{n.NotificationId}",
                title = n.Title,
                description = n.Message,
                category = n.NotificationType,
                timestamp = n.CreatedAt
            });
        }

        if (customer is not null)
        {
            var recentApps = await _db.AccountOpeningApplications
                .Where(a => a.CustomerId == customer.CustomerId)
                .OrderByDescending(a => a.LastUpdatedAt)
                .Take(3)
                .ToListAsync(ct);

            foreach (var app in recentApps)
            {
                activities.Add(new
                {
                    id = $"app-{app.ApplicationId}",
                    title = $"Application {app.ApplicationReference}",
                    description = $"{app.AccountType} Account status: {app.ApplicationStatus}",
                    category = "Application",
                    timestamp = app.LastUpdatedAt
                });
            }
        }

        return Ok(ApiResponse<object>.Ok(activities));
    }
}

