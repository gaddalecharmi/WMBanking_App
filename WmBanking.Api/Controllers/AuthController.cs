using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Models;
using WmBanking.Api.Services;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SecurityService _security;
    private readonly IConfiguration _config;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        ApplicationDbContext db,
        UserManager<ApplicationUser> userManager,
        SecurityService security,
        IConfiguration config,
        ILogger<AuthController> logger)
    {
        _db = db;
        _userManager = userManager;
        _security = security;
        _config = config;
        _logger = logger;
    }

    // =====================================================
    // 1. MOBILE OTP VERIFICATION (Used by Existing & New Customer flows)
    // =====================================================

    [HttpPost("mobile/start-verification")]
    public async Task<IActionResult> StartMobileVerification([FromBody] MobileStartRequest req)
    {
        var mobile = req.MobileNumber?.Trim() ?? string.Empty;
        if (!IsValidIndianMobile(mobile))
            return BadRequest(ApiResponse<object>.Fail("Enter a valid 10-digit Indian mobile number."));

        return await IssueOtpAsync(mobile, "Registration");
    }

    [HttpPost("mobile/resend-otp")]
    public async Task<IActionResult> ResendOtp([FromBody] MobileStartRequest req)
    {
        var mobile = req.MobileNumber?.Trim() ?? string.Empty;
        if (!IsValidIndianMobile(mobile))
            return BadRequest(ApiResponse<object>.Fail("Enter a valid 10-digit Indian mobile number."));

        var recentCount = await _db.OtpVerifications
            .CountAsync(o => o.MobileNumber == mobile && o.CreatedAt > DateTime.UtcNow.AddMinutes(-10));
        if (recentCount >= 5)
            return StatusCode(429, ApiResponse<object>.Fail("Too many OTP requests. Please wait a few minutes."));

        return await IssueOtpAsync(mobile, "Registration");
    }

    [HttpPost("mobile/verify-otp")]
    public async Task<IActionResult> VerifyOtp([FromBody] OtpVerifyRequest req)
    {
        var mobile = req.MobileNumber?.Trim() ?? string.Empty;
        var otp = req.Otp?.Trim() ?? string.Empty;
        var purpose = string.IsNullOrWhiteSpace(req.Purpose) ? "Registration" : req.Purpose.Trim();

        if (!IsValidIndianMobile(mobile) || otp.Length != 6 || !otp.All(char.IsDigit))
            return BadRequest(ApiResponse<object>.Fail("Enter a valid mobile number and 6-digit OTP."));

        var record = await _db.OtpVerifications
            .Where(o => o.MobileNumber == mobile && o.Purpose == purpose && o.VerifiedAt == null)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync();

        if (record is null)
            return BadRequest(ApiResponse<object>.Fail("No active OTP found. Please request a new OTP."));

        if (record.ExpiresAt < DateTime.UtcNow)
            return BadRequest(ApiResponse<object>.Fail("OTP has expired. Please request a new one."));

        if (record.Attempts >= record.MaxAttempts)
            return StatusCode(429, ApiResponse<object>.Fail("Maximum OTP attempts exceeded. Please request a new OTP."));

        record.Attempts += 1;

        if (!_security.VerifySecret(otp, record.OtpHash))
        {
            await _db.SaveChangesAsync();
            var remaining = Math.Max(0, record.MaxAttempts - record.Attempts);
            return BadRequest(ApiResponse<object>.Fail($"Incorrect OTP. {remaining} attempt(s) remaining."));
        }

        record.VerifiedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        await _security.WriteAuditAsync(null, "MobileOtpVerified", "OtpVerification", record.Id.ToString());

        return Ok(ApiResponse<object>.Ok(new
        {
            verified = true,
            maskedMobile = SecurityService.MaskMobile(mobile),
            verificationToken = record.Id
        }, "Mobile number verified successfully."));
    }

    // =====================================================
    // 2. MPIN LOGIN & RECOVERY
    // =====================================================

    [HttpPost("mpin/login")]
    public async Task<IActionResult> MpinLogin([FromBody] MpinLoginRequest req)
    {
        var mobile = req.MobileNumber?.Trim() ?? string.Empty;
        var mpin = req.Mpin?.Trim() ?? string.Empty;

        if (!IsValidIndianMobile(mobile) || mpin.Length != 6 || !mpin.All(char.IsDigit))
            return BadRequest(ApiResponse<object>.Fail("Enter a valid 10-digit mobile number and 6-digit MPIN."));

        var user = await _userManager.Users.FirstOrDefaultAsync(u => u.PhoneNumber == mobile && u.IsActive);
        if (user is null)
            return Unauthorized(ApiResponse<object>.Fail("Invalid mobile number or MPIN."));

        var cred = await _db.MpinCredentials.FirstOrDefaultAsync(m => m.ApplicationUserId == user.Id && m.IsActive);
        if (cred is null)
            return Unauthorized(ApiResponse<object>.Fail("Digital banking MPIN is not set up for this mobile number. Please register first."));

        if (cred.LockedUntil.HasValue && cred.LockedUntil > DateTime.UtcNow)
        {
            var minsLeft = Math.Ceiling((cred.LockedUntil.Value - DateTime.UtcNow).TotalMinutes);
            return StatusCode(423, ApiResponse<object>.Fail($"Account temporarily locked due to repeated failed attempts. Try again in {minsLeft} minute(s)."));
        }

        if (!_security.VerifySecret(mpin, cred.MpinHash))
        {
            cred.FailedAttempts += 1;
            if (cred.FailedAttempts >= 5)
            {
                cred.LockedUntil = DateTime.UtcNow.AddMinutes(15);
                await _db.SaveChangesAsync();
                await _security.WriteAuditAsync(user.Id, "MpinLocked", "MpinCredential", cred.CredentialId.ToString());
                return StatusCode(423, ApiResponse<object>.Fail("Too many incorrect MPIN attempts. Your digital access is locked for 15 minutes."));
            }

            await _db.SaveChangesAsync();
            var remaining = 5 - cred.FailedAttempts;
            return Unauthorized(ApiResponse<object>.Fail($"Incorrect MPIN. {remaining} attempt(s) remaining."));
        }

        // Successful login
        cred.FailedAttempts = 0;
        cred.LockedUntil = null;
        await _db.SaveChangesAsync();
        await _security.WriteAuditAsync(user.Id, "MpinLoginSuccess", "ApplicationUser", user.Id);

        var token = _security.GenerateJwtToken(user);
        return Ok(ApiResponse<LoginResponse>.Ok(
            new LoginResponse(token, new UserInfo(user.Id, user.FullName, user.Email ?? "", user.Role, user.PhoneNumber)),
            "Login successful."));
    }

    public record StaffLoginRequest(string Email, string Password);

    [HttpPost("staff/login")]
    public async Task<IActionResult> StaffLogin([FromBody] StaffLoginRequest req)
    {
        var user = await _userManager.FindByEmailAsync(req.Email?.Trim() ?? string.Empty);
        if (user is null || !user.IsActive ||
            (user.Role != "KycAgent" && user.Role != "KycReviewer" && user.Role != "SupportAgent" && user.Role != "Admin"))
            return Unauthorized(ApiResponse<object>.Fail("Invalid staff credentials."));

        var valid = await _userManager.CheckPasswordAsync(user, req.Password ?? string.Empty);
        if (!valid)
            return Unauthorized(ApiResponse<object>.Fail("Invalid staff credentials."));

        await _security.WriteAuditAsync(user.Id, "StaffLoginSuccess", "ApplicationUser", user.Id);
        var token = _security.GenerateJwtToken(user);
        return Ok(ApiResponse<LoginResponse>.Ok(
            new LoginResponse(token, new UserInfo(user.Id, user.FullName, user.Email ?? "", user.Role, user.PhoneNumber)),
            "Staff login successful."));
    }

    [HttpPost("mpin/reset/start")]
    public async Task<IActionResult> StartMpinReset([FromBody] MobileStartRequest req)
    {
        var mobile = req.MobileNumber?.Trim() ?? string.Empty;
        if (!IsValidIndianMobile(mobile))
            return BadRequest(ApiResponse<object>.Fail("Enter a valid 10-digit Indian mobile number."));

        return await IssueOtpAsync(mobile, "Reset");
    }

    public record MpinResetCompleteRequest(string MobileNumber, string DebitCardLast4, string NewMpin, string ConfirmMpin);

    [HttpPost("mpin/reset/complete")]
    public async Task<IActionResult> CompleteMpinReset([FromBody] MpinResetCompleteRequest req)
    {
        var mobile = req.MobileNumber?.Trim() ?? string.Empty;
        if (!IsValidIndianMobile(mobile))
            return BadRequest(ApiResponse<object>.Fail("Invalid mobile number."));

        // Require recent verified Reset OTP
        var otpVerified = await _db.OtpVerifications.AnyAsync(o =>
            o.MobileNumber == mobile &&
            o.Purpose == "Reset" &&
            o.VerifiedAt != null &&
            o.VerifiedAt > DateTime.UtcNow.AddMinutes(-15));

        if (!otpVerified)
            return BadRequest(ApiResponse<object>.Fail("Please verify your mobile OTP before resetting MPIN."));

        if (req.NewMpin != req.ConfirmMpin)
            return BadRequest(ApiResponse<object>.Fail("MPINs do not match. Please try again."));

        if (!_security.IsValidMpin(req.NewMpin, out var mpinErr))
            return BadRequest(ApiResponse<object>.Fail(mpinErr));

        var user = await _userManager.Users.FirstOrDefaultAsync(u => u.PhoneNumber == mobile);
        if (user is null)
            return BadRequest(ApiResponse<object>.Fail("Unable to reset MPIN for the provided details."));

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == user.Id);
        var ownsCard = customer is not null && await _db.BankAccounts.AnyAsync(a =>
            a.CustomerId == customer.CustomerId && a.DebitCardLast4 == req.DebitCardLast4.Trim());

        if (!ownsCard)
            return BadRequest(ApiResponse<object>.Fail("Account ownership verification failed. Check the last 4 digits of your debit card."));

        var cred = await _db.MpinCredentials.FirstOrDefaultAsync(m => m.ApplicationUserId == user.Id);
        if (cred is null)
        {
            _db.MpinCredentials.Add(new MpinCredential
            {
                ApplicationUserId = user.Id,
                MpinHash = _security.HashSecret(req.NewMpin),
                IsActive = true,
            });
        }
        else
        {
            cred.MpinHash = _security.HashSecret(req.NewMpin);
            cred.LastChangedAt = DateTime.UtcNow;
            cred.FailedAttempts = 0;
            cred.LockedUntil = null;
            cred.IsActive = true;
        }

        await _db.SaveChangesAsync();
        await _security.WriteAuditAsync(user.Id, "MpinResetCompleted", "ApplicationUser", user.Id);

        return Ok(ApiResponse<object>.Ok(new { reset = true }, "MPIN has been reset successfully. Please login with your new MPIN."));
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var userId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var user = userId is null ? null : await _userManager.FindByIdAsync(userId);
        if (user is null) return Unauthorized(ApiResponse<object>.Fail("Session invalid."));

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == user.Id);
        var accounts = customer is null
            ? []
            : await _db.BankAccounts
                .Where(a => a.CustomerId == customer.CustomerId)
                .Select(a => new
                {
                    a.AccountId,
                    a.AccountReference,
                    a.MaskedAccountNumber,
                    a.AccountType,
                    a.Branch,
                    a.AccountStatus,
                    a.ActivatedAt
                }).ToListAsync();

        var applications = customer is null
            ? []
            : await _db.AccountOpeningApplications
                .Where(a => a.CustomerId == customer.CustomerId || a.MobileNumber == user.PhoneNumber)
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

        return Ok(ApiResponse<object>.Ok(new
        {
            user = new UserInfo(user.Id, user.FullName, user.Email ?? "", user.Role, user.PhoneNumber),
            accounts,
            applications
        }));
    }

    [HttpPost("logout")]
    public IActionResult Logout()
    {
        return Ok(ApiResponse<object>.Ok(new { loggedOut = true }, "Logged out successfully."));
    }

    // =====================================================
    // HELPERS
    // =====================================================

    private async Task<IActionResult> IssueOtpAsync(string mobile, string purpose)
    {
        var demoMode = _config.GetValue<bool>("DemoMode");
        var otpCode = demoMode
            ? (_config["DemoOtp"] ?? "123456")
            : Random.Shared.Next(100000, 999999).ToString();

        var otpExpiryMins = _config.GetValue<int?>("SecuritySettings:OtpExpiryMinutes") ?? 5;
        var maxOtpAttempts = _config.GetValue<int?>("SecuritySettings:MaxOtpAttempts") ?? 5;

        _db.OtpVerifications.Add(new OtpVerification
        {
            MobileNumber = mobile,
            OtpHash = _security.HashSecret(otpCode),
            Purpose = purpose,
            ExpiresAt = DateTime.UtcNow.AddMinutes(otpExpiryMins),
            MaxAttempts = maxOtpAttempts,
        });
        await _db.SaveChangesAsync();

        _logger.LogInformation("Demo OTP issued for {MaskedMobile} ({Purpose})", SecurityService.MaskMobile(mobile), purpose);

        return Ok(ApiResponse<object>.Ok(new
        {
            maskedMobile = SecurityService.MaskMobile(mobile),
            expiresInSeconds = 300,
            demoMode,
            demoOtpHint = demoMode ? otpCode : null
        }, "Verification code sent."));
    }

    private static bool IsValidIndianMobile(string mobile)
        => mobile.Length == 10 && mobile.All(char.IsDigit) && mobile[0] >= '6' && mobile[0] <= '9';
}

