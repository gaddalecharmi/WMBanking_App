using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Interfaces;
using WmBanking.Api.Models;
using WmBanking.Api.Services;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/onboarding")]
public sealed class OnboardingController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SecurityService _security;
    private readonly IWebHostEnvironment _env;
    private readonly IDocumentStorageService _storage;
    private readonly IDocumentVerificationService _docVerifier;

    private static readonly string[] DefaultSlotStarts =
    [
        "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
        "14:00", "14:30", "15:00", "15:30", "16:00"
    ];

    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
        { ".pdf", ".jpg", ".jpeg", ".png" };

    private static readonly HashSet<string> AllowedMimeTypes = new(StringComparer.OrdinalIgnoreCase)
        { "application/pdf", "image/jpeg", "image/png" };

    public OnboardingController(
        ApplicationDbContext db,
        UserManager<ApplicationUser> userManager,
        SecurityService security,
        IWebHostEnvironment env,
        IDocumentStorageService storage,
        IDocumentVerificationService docVerifier)
    {
        _db = db;
        _userManager = userManager;
        _security = security;
        _env = env;
        _storage = storage;
        _docVerifier = docVerifier;
    }

    public record StartOnboardingRequest(string MobileNumber, string AccountType = "Savings");

    [HttpPost("start")]
    public async Task<IActionResult> StartOnboarding([FromBody] StartOnboardingRequest req)
    {
        var mobile = req.MobileNumber?.Trim() ?? string.Empty;
        var otpVerified = await _db.OtpVerifications.AnyAsync(o =>
            o.MobileNumber == mobile &&
            o.Purpose == "Registration" &&
            o.VerifiedAt != null &&
            o.VerifiedAt > DateTime.UtcNow.AddMinutes(-30));

        if (!otpVerified)
            return Unauthorized(ApiResponse<object>.Fail("Please verify your mobile number via OTP first."));

        var targetType = string.IsNullOrWhiteSpace(req.AccountType) ? "Savings" : req.AccountType.Trim();
        var existingUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.PhoneNumber == mobile);
        if (existingUser is not null)
        {
            var existingCustomer = await _db.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.ApplicationUserId == existingUser.Id);
            if (existingCustomer is not null && await _db.BankAccounts.AnyAsync(a =>
                a.CustomerId == existingCustomer.CustomerId &&
                a.AccountType == targetType &&
                a.AccountStatus != "Closed"))
            {
                return Conflict(ApiResponse<object>.Fail($"You already have an active {targetType} account. Only one {targetType} account is allowed per person."));
            }
        }

        var reference = $"OBK-{DateTime.UtcNow.Year}-{System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 999999)}";

        var app = new AccountOpeningApplication
        {
            ApplicationReference = reference,
            MobileNumber = mobile,
            AccountType = targetType,
            ApplicationStatus = "OtpVerified",
        };
        _db.AccountOpeningApplications.Add(app);
        await _db.SaveChangesAsync();
        await _security.WriteAuditAsync(null, "OnboardingStarted", "AccountOpeningApplication", app.ApplicationId.ToString());

        return Ok(ApiResponse<object>.Ok(new
        {
            applicationId = app.ApplicationId,
            applicationReference = app.ApplicationReference,
            maskedMobile = SecurityService.MaskMobile(mobile),
            status = app.ApplicationStatus
        }, "Application started."));
    }

    [HttpPut("{applicationId:guid}/personal-details")]
    public async Task<IActionResult> SavePersonalDetails(Guid applicationId, [FromBody] PersonalDetailsDto dto)
    {
        var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        if (string.IsNullOrWhiteSpace(dto.FirstName) || string.IsNullOrWhiteSpace(dto.LastName) ||
            string.IsNullOrWhiteSpace(dto.Email) || string.IsNullOrWhiteSpace(dto.AddressLine1) ||
            string.IsNullOrWhiteSpace(dto.City) || string.IsNullOrWhiteSpace(dto.State) ||
            string.IsNullOrWhiteSpace(dto.PostalCode))
        {
            return BadRequest(ApiResponse<object>.Fail("Please complete all required personal and address fields."));
        }

        if (!DateTime.TryParse(dto.DateOfBirth, out var dob) || dob > DateTime.UtcNow.AddYears(-18))
            return BadRequest(ApiResponse<object>.Fail("Applicant must be at least 18 years old."));

        // Ensure or create user + customer profile so they can track & log in later
        var user = await _userManager.Users.FirstOrDefaultAsync(u => u.PhoneNumber == app.MobileNumber)
            ?? await _userManager.FindByEmailAsync(dto.Email.Trim());

        if (user is null)
        {
            user = new ApplicationUser
            {
                UserName = dto.Email.Trim(),
                Email = dto.Email.Trim(),
                FullName = $"{dto.FirstName.Trim()} {dto.LastName.Trim()}",
                PhoneNumber = app.MobileNumber,
                Role = "Customer",
                EmailConfirmed = true,
            };
            var res = await _userManager.CreateAsync(user, $"Obk@{Random.Shared.Next(1000, 9999)}Aa");
            if (res.Succeeded) await _userManager.AddToRoleAsync(user, "Customer");
        }

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == user.Id);
        if (customer is null)
        {
            customer = new Customer
            {
                ApplicationUserId = user.Id,
                FirstName = dto.FirstName.Trim(),
                MiddleName = dto.MiddleName?.Trim(),
                LastName = dto.LastName.Trim(),
                DateOfBirth = dob,
                Gender = dto.Gender,
                Occupation = dto.Occupation,
                AddressLine1 = dto.AddressLine1.Trim(),
                AddressLine2 = dto.AddressLine2?.Trim(),
                City = dto.City.Trim(),
                State = dto.State.Trim(),
                PostalCode = dto.PostalCode.Trim(),
                Country = dto.Country,
            };
            _db.Customers.Add(customer);
            await _db.SaveChangesAsync();
        }

        app.CustomerId = customer.CustomerId;
        app.PersonalDetailsJson = JsonSerializer.Serialize(dto);
        app.ApplicationStatus = "DocumentsPending";
        app.LastUpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(ApiResponse<object>.Ok(new { saved = true, status = app.ApplicationStatus }, "Personal details saved."));
    }

    [HttpPut("{applicationId:guid}/kyc-details")]
    public async Task<IActionResult> SaveKycDetails(Guid applicationId, [FromBody] KycDetailsDto dto)
    {
        var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        if (string.IsNullOrWhiteSpace(dto.IdentityDocType) || string.IsNullOrWhiteSpace(dto.IdentityDocNumber) ||
            string.IsNullOrWhiteSpace(dto.AddressProofType))
        {
            return BadRequest(ApiResponse<object>.Fail("Please complete all required KYC fields."));
        }

        app.KycDetailsJson = JsonSerializer.Serialize(dto);
        app.LastUpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(ApiResponse<object>.Ok(new
        {
            saved = true,
            maskedPan = SecurityService.MaskPan(dto.PanNumber)
        }, "KYC details saved."));
    }

    [HttpPost("{applicationId:guid}/documents")]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public async Task<IActionResult> UploadDocument(Guid applicationId, [FromForm] string documentType, IFormFile file)
    {
        var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        if (file is null || file.Length == 0)
            return BadRequest(ApiResponse<object>.Fail("Please select a valid file."));

        if (file.Length > 5 * 1024 * 1024)
            return BadRequest(ApiResponse<object>.Fail("File size must not exceed 5 MB."));

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext) || !AllowedMimeTypes.Contains(file.ContentType))
            return BadRequest(ApiResponse<object>.Fail("Only PDF, JPG, and PNG files are permitted."));

        var saved = await _storage.SaveAsync(file, HttpContext.RequestAborted);
        var resolvedDocType = string.IsNullOrWhiteSpace(documentType) ? "Identity Proof" : documentType.Trim();

        string? holderName = null;
        if (app.CustomerId.HasValue)
        {
            var cust = await _db.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.CustomerId == app.CustomerId.Value);
            if (cust is not null) holderName = $"{cust.FirstName} {cust.LastName}".Trim();
        }

        var aiCheck = await _docVerifier.VerifyDocumentAsync(
            resolvedDocType,
            null,
            null,
            saved.StorageKey,
            saved.SafeFileName,
            saved.ContentType,
            saved.FileSize,
            holderName,
            HttpContext.RequestAborted);

        if (aiCheck.AiStatus == "AiFlagged")
        {
            await _storage.DeleteAsync(saved.StorageKey, HttpContext.RequestAborted);
            return BadRequest(ApiResponse<object>.Fail(
                $"You uploaded the wrong document for {resolvedDocType}. Please upload the correct {resolvedDocType}. ({aiCheck.Summary})"));
        }

        var doc = new KycDocument
        {
            ApplicationId = applicationId,
            CustomerId = app.CustomerId,
            DocumentType = resolvedDocType,
            StorageKey = saved.StorageKey,
            FileHash = saved.FileHash,
            FileName = saved.SafeFileName,
            FileSize = saved.FileSize,
            MimeType = saved.ContentType,
            VerificationStatus = "UnderReview",
            AiVerificationStatus = aiCheck.AiStatus,
            AiConfidenceScore = aiCheck.ConfidenceScore,
            AiVerificationSummary = aiCheck.Summary,
        };
        _db.KycDocuments.Add(doc);
        app.LastUpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(ApiResponse<object>.Ok(new
        {
            doc.DocumentId,
            doc.DocumentType,
            doc.FileName,
            doc.FileSize,
            doc.VerificationStatus,
            doc.UploadedAt
        }, "Document uploaded securely."));
    }

    [HttpGet("{applicationId:guid}/documents")]
    public async Task<IActionResult> ListDocuments(Guid applicationId)
    {
        var docs = await _db.KycDocuments
            .Where(d => d.ApplicationId == applicationId)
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
            }).ToListAsync();

        return Ok(ApiResponse<object>.Ok(docs));
    }

    [HttpDelete("{applicationId:guid}/documents/{documentId:guid}")]
    public async Task<IActionResult> DeleteDocument(Guid applicationId, Guid documentId)
    {
        var doc = await _db.KycDocuments.FirstOrDefaultAsync(d => d.ApplicationId == applicationId && d.DocumentId == documentId);
        if (doc is null) return NotFound(ApiResponse<object>.Fail("Document not found."));

        _db.KycDocuments.Remove(doc);
        await _db.SaveChangesAsync();
        return Ok(ApiResponse<object>.Ok(new { deleted = true }, "Document removed."));
    }

    [HttpGet("appointments/available-slots")]
    public async Task<IActionResult> GetAvailableSlots([FromQuery] string date)
    {
        if (!DateTime.TryParse(date, out var parsedDate))
            return BadRequest(ApiResponse<object>.Fail("Provide a valid date (YYYY-MM-DD)."));

        var istZone = TimeZoneInfo.FindSystemTimeZoneById("India Standard Time");
        var nowIst = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, istZone);
        var targetDate = parsedDate.Date;

        if (targetDate < nowIst.Date)
            return BadRequest(ApiResponse<object>.Fail("Cannot book appointments in the past."));

        var bookedStarts = await _db.VideoKycAppointments
            .Where(a => a.AppointmentDate.Date == targetDate && a.AppointmentStatus != "Cancelled" && a.AppointmentStatus != "Rescheduled")
            .Select(a => a.StartTime)
            .ToListAsync();

        var slots = DefaultSlotStarts.Select(start =>
        {
            var startTime = TimeSpan.Parse(start);
            var endTime = startTime.Add(TimeSpan.FromMinutes(30));
            var endStr = $"{endTime.Hours:D2}:{endTime.Minutes:D2}";
            var isPastToday = targetDate == nowIst.Date && startTime <= nowIst.TimeOfDay;
            var isBooked = bookedStarts.Contains(start);
            return new AppointmentSlot(targetDate.ToString("yyyy-MM-dd"), start, endStr, !isPastToday && !isBooked);
        }).ToList();

        return Ok(ApiResponse<object>.Ok(slots));
    }

    [HttpPost("{applicationId:guid}/appointments")]
    public async Task<IActionResult> BookAppointment(Guid applicationId, [FromBody] BookAppointmentRequest req)
    {
        var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        if (!DateTime.TryParse(req.Date, out var parsedDate))
            return BadRequest(ApiResponse<object>.Fail("Invalid appointment date."));

        var targetDate = parsedDate.Date;
        var conflict = await _db.VideoKycAppointments.AnyAsync(a =>
            a.AppointmentDate.Date == targetDate &&
            a.StartTime == req.StartTime &&
            a.AppointmentStatus != "Cancelled" &&
            a.AppointmentStatus != "Rescheduled");

        if (conflict)
            return Conflict(ApiResponse<object>.Fail("This time slot was just booked. Please select another slot."));

        // Cancel any previous active appointment for this application
        var existing = await _db.VideoKycAppointments
            .Where(a => a.ApplicationId == applicationId && a.AppointmentStatus == "Scheduled")
            .ToListAsync();
        foreach (var old in existing)
        {
            old.AppointmentStatus = "Rescheduled";
            old.UpdatedAt = DateTime.UtcNow;
        }

        var appt = new VideoKycAppointment
        {
            ApplicationId = applicationId,
            AppointmentDate = targetDate,
            StartTime = req.StartTime,
            EndTime = req.EndTime,
            TimeZone = "Asia/Kolkata",
            AppointmentStatus = "Scheduled",
        };
        _db.VideoKycAppointments.Add(appt);
        app.ApplicationStatus = "AppointmentScheduled";
        app.LastUpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(ApiResponse<object>.Ok(new
        {
            appt.AppointmentId,
            date = appt.AppointmentDate.ToString("yyyy-MM-dd"),
            appt.StartTime,
            appt.EndTime,
            appt.TimeZone,
            appt.AppointmentStatus
        }, "Appointment booked successfully."));
    }

    public record SubmitOnboardingRequest(
        bool ConfirmAccuracy,
        bool ConsentPrivacy,
        bool AcceptTerms,
        bool AcknowledgeReview,
        bool MarketingOptIn = false
    );

    [HttpPost("{applicationId:guid}/submit")]
    public async Task<IActionResult> SubmitApplication(Guid applicationId, [FromBody] SubmitOnboardingRequest req)
    {
        var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        if (!req.ConfirmAccuracy || !req.ConsentPrivacy || !req.AcceptTerms || !req.AcknowledgeReview)
            return BadRequest(ApiResponse<object>.Fail("Please accept all required declarations and terms before submitting."));

        var hasDocs = await _db.KycDocuments.AnyAsync(d => d.ApplicationId == applicationId);
        if (!hasDocs)
            return BadRequest(ApiResponse<object>.Fail("Please upload at least one KYC document before submitting."));

        var appt = await _db.VideoKycAppointments
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId && a.AppointmentStatus == "Scheduled");
        if (appt is null)
            return BadRequest(ApiResponse<object>.Fail("Please book a Video KYC appointment before submitting."));

        var now = DateTime.UtcNow;
        _db.ConsentRecords.AddRange(
            new ConsentRecord { CustomerId = app.CustomerId, ApplicationId = applicationId, ConsentType = "AccuracyDeclaration", TermsVersion = "1.0", Accepted = true, AcceptedAt = now },
            new ConsentRecord { CustomerId = app.CustomerId, ApplicationId = applicationId, ConsentType = "PrivacyNotice", TermsVersion = "1.0", Accepted = true, AcceptedAt = now },
            new ConsentRecord { CustomerId = app.CustomerId, ApplicationId = applicationId, ConsentType = "AccountOpeningTerms", TermsVersion = "1.0", Accepted = true, AcceptedAt = now }
        );
        if (req.MarketingOptIn)
        {
            _db.ConsentRecords.Add(new ConsentRecord { CustomerId = app.CustomerId, ApplicationId = applicationId, ConsentType = "Marketing", TermsVersion = "1.0", Accepted = true, AcceptedAt = now });
        }

        app.ApplicationStatus = "VideoKycPending";
        app.SubmittedAt = now;
        app.LastUpdatedAt = now;

        if (app.CustomerId.HasValue)
        {
            var customer = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == app.CustomerId);
            if (customer is not null)
            {
                _db.Notifications.Add(new Notification
                {
                    CustomerId = customer.CustomerId,
                    UserId = customer.ApplicationUserId,
                    Title = "Application Submitted",
                    Message = $"Your application {app.ApplicationReference} is pending Video KYC on {appt.AppointmentDate:dd MMM yyyy} at {appt.StartTime} IST.",
                    NotificationType = "ApplicationUpdate"
                });
            }
        }

        await _db.SaveChangesAsync();
        await _security.WriteAuditAsync(null, "OnboardingSubmitted", "AccountOpeningApplication", applicationId.ToString());

        return Ok(ApiResponse<object>.Ok(new
        {
            app.ApplicationId,
            app.ApplicationReference,
            app.AccountType,
            maskedMobile = SecurityService.MaskMobile(app.MobileNumber),
            status = "Pending Video Verification",
            appointmentDate = appt.AppointmentDate.ToString("dd MMM yyyy"),
            appointmentTime = $"{appt.StartTime} - {appt.EndTime} IST"
        }, "Your account opening application has been submitted!"));
    }

    [HttpGet("{applicationId:guid}/status")]
    public async Task<IActionResult> GetStatus(Guid applicationId)
    {
        var app = await _db.AccountOpeningApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId);
        if (app is null) return NotFound(ApiResponse<object>.Fail("Application not found."));

        var docs = await _db.KycDocuments.Where(d => d.ApplicationId == applicationId).ToListAsync();
        var appt = await _db.VideoKycAppointments
            .Where(a => a.ApplicationId == applicationId)
            .OrderByDescending(a => a.CreatedAt)
            .FirstOrDefaultAsync();
        var verif = await _db.KycVerifications
            .Where(v => v.ApplicationId == applicationId)
            .OrderByDescending(v => v.CreatedAt)
            .FirstOrDefaultAsync();

        var (label, nextAction) = MapFriendlyStatus(app.ApplicationStatus, appt);

        var timeline = BuildTimeline(app, docs.Count > 0, appt, verif);

        return Ok(ApiResponse<object>.Ok(new
        {
            app.ApplicationId,
            app.ApplicationReference,
            app.AccountType,
            maskedMobile = SecurityService.MaskMobile(app.MobileNumber),
            status = app.ApplicationStatus,
            statusLabel = label,
            nextAction,
            staffMessage = verif?.Comments ?? app.RejectionReason,
            submittedAt = app.SubmittedAt,
            lastUpdatedAt = app.LastUpdatedAt,
            appointmentStatus = appt?.AppointmentStatus,
            appointmentDate = appt?.AppointmentDate.ToString("dd MMM yyyy"),
            appointmentSlot = appt is not null ? $"{appt.StartTime} - {appt.EndTime} IST" : null,
            timeline
        }));
    }

    [Authorize]
    [HttpGet("my-applications")]
    public async Task<IActionResult> GetMyApplications()
    {
        var userId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var user = userId is null ? null : await _userManager.FindByIdAsync(userId);
        if (user is null) return Unauthorized();

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == user.Id);
        var apps = await _db.AccountOpeningApplications
            .Where(a => (customer != null && a.CustomerId == customer.CustomerId) || a.MobileNumber == user.PhoneNumber)
            .OrderByDescending(a => a.LastUpdatedAt)
            .Select(a => new
            {
                a.ApplicationId,
                a.ApplicationReference,
                a.AccountType,
                a.ApplicationStatus,
                a.SubmittedAt,
                a.LastUpdatedAt
            }).ToListAsync();

        return Ok(ApiResponse<object>.Ok(apps));
    }

    private static (string Label, string? NextAction) MapFriendlyStatus(string status, VideoKycAppointment? appt)
    {
        return status switch
        {
            "Draft" or "OtpVerified" => ("Mobile verified — continue your details", "Complete your personal and KYC details."),
            "DocumentsPending" => ("We are waiting for your KYC documents", "Upload your PAN card and identity/address proof."),
            "AppointmentScheduled" => ("Video KYC appointment scheduled", appt != null ? $"Join your Video KYC on {appt.AppointmentDate:dd MMM yyyy} at {appt.StartTime} IST." : "Review and submit your application."),
            "VideoKycPending" => ("Pending Video Verification", appt != null ? $"Attend your Video KYC on {appt.AppointmentDate:dd MMM yyyy} at {appt.StartTime} IST." : "Please wait for your Video KYC session."),
            "UnderReview" => ("We are reviewing your application and KYC", "No action needed right now. We will notify you shortly."),
            "AdditionalInfoRequired" => ("Additional information requested by our team", "Please review the staff message and update your documents."),
            "VerificationFailed" => ("Video verification could not be completed", "Please reschedule your Video KYC appointment."),
            "Rejected" => ("Application was not approved", "Check the reason below or contact OneBank support."),
            "Approved" or "AccountActivated" => ("Congratulations! Your OneBank account is active", "Log in with your MPIN to access your account."),
            _ => ("In progress", null)
        };
    }

    private static List<TimelineEntry> BuildTimeline(
        AccountOpeningApplication app,
        bool hasDocs,
        VideoKycAppointment? appt,
        KycVerification? verif)
    {
        var steps = new List<TimelineEntry>
        {
            new("started", "Application Started & Mobile Verified", "completed", app.CreatedAt.ToString("dd MMM yyyy, hh:mm tt"), "Mobile number verified via OTP."),
            new("details", "Personal & KYC Details", !string.IsNullOrEmpty(app.PersonalDetailsJson) ? "completed" : "current", app.SubmittedAt?.ToString("dd MMM yyyy"), "Applicant identity and address details."),
            new("documents", "KYC Documents Uploaded", hasDocs ? "completed" : (string.IsNullOrEmpty(app.PersonalDetailsJson) ? "pending" : "current"), null, "PAN, Identity Proof, and Address Proof."),
            new("appointment", "Video KYC Appointment Scheduled", appt is not null ? "completed" : "pending", appt != null ? $"{appt.AppointmentDate:dd MMM yyyy} {appt.StartTime} IST" : null, "30-minute Video KYC slot."),
            new("videokyc", "Video Verification", verif?.VerificationStatus == "Successful" ? "completed" : (app.ApplicationStatus == "VideoKycPending" ? "current" : "pending"), verif?.CompletedAt?.ToString("dd MMM yyyy, hh:mm tt"), "Live verification with a OneBank KYC Agent."),
            new("approval", "Final Review & Account Activation", app.ApplicationStatus is "Approved" or "AccountActivated" ? "completed" : (app.ApplicationStatus == "UnderReview" ? "current" : "pending"), app.ApprovedAt?.ToString("dd MMM yyyy, hh:mm tt"), "OneBank account activation.")
        };
        return steps;
    }
}

