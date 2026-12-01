using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Models;
using WmBanking.Api.Services;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/existing-customer")]
public sealed class ExistingCustomerController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SecurityService _security;

    public ExistingCustomerController(
        ApplicationDbContext db,
        UserManager<ApplicationUser> userManager,
        SecurityService security)
    {
        _db = db;
        _userManager = userManager;
        _security = security;
    }

    /// <summary>
    /// Discovers existing OneBank accounts linked to a recently OTP-verified mobile number.
    /// </summary>
    [HttpPost("discover")]
    public async Task<IActionResult> DiscoverAccounts([FromBody] MobileStartRequest req)
    {
        var mobile = req.MobileNumber?.Trim() ?? string.Empty;

        // Enforce verified OTP before revealing any account metadata
        var otpVerified = await _db.OtpVerifications.AnyAsync(o =>
            o.MobileNumber == mobile &&
            o.Purpose == "Registration" &&
            o.VerifiedAt != null &&
            o.VerifiedAt > DateTime.UtcNow.AddMinutes(-30));

        if (!otpVerified)
            return Unauthorized(ApiResponse<object>.Fail("Please verify your mobile number via OTP first."));

        var user = await _userManager.Users.FirstOrDefaultAsync(u => u.PhoneNumber == mobile);
        if (user is null)
        {
            return Ok(ApiResponse<AccountDiscoveryResponse>.Ok(
                new AccountDiscoveryResponse(string.Empty, []),
                "No existing OneBank accounts linked to this mobile number."));
        }

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == user.Id);
        if (customer is null)
        {
            return Ok(ApiResponse<AccountDiscoveryResponse>.Ok(
                new AccountDiscoveryResponse(string.Empty, []),
                "No existing OneBank accounts linked to this mobile number."));
        }

        var registeredAccountIds = await _db.DigitalBankingRegistrations
            .Where(r => r.CustomerId == customer.CustomerId && r.RegistrationStatus == "Active")
            .Select(r => r.AccountId)
            .ToListAsync();

        var accounts = await _db.BankAccounts
            .Where(a => a.CustomerId == customer.CustomerId)
            .OrderBy(a => a.AccountType)
            .Select(a => new DiscoveredAccount(
                a.AccountId.ToString(),
                a.MaskedAccountNumber,
                a.AccountType,
                a.Branch,
                registeredAccountIds.Contains(a.AccountId)))
            .ToListAsync();

        await _security.WriteAuditAsync(user.Id, "ExistingAccountsDiscovered", "Customer", customer.CustomerId.ToString());

        return Ok(ApiResponse<AccountDiscoveryResponse>.Ok(
            new AccountDiscoveryResponse($"{customer.FirstName} {customer.LastName}", accounts),
            accounts.Count > 0 ? "Accounts discovered." : "No accounts found."));
    }

    /// <summary>
    /// Verifies ownership of the selected account using the last 4 digits of the linked debit card.
    /// Expected digits are never sent to the frontend.
    /// </summary>
    [HttpPost("verify-account")]
    public async Task<IActionResult> VerifyAccountOwnership([FromBody] AccountVerifyRequest req)
    {
        if (!Guid.TryParse(req.AccountId, out var accountId))
            return BadRequest(ApiResponse<object>.Fail("Invalid account identifier."));

        var account = await _db.BankAccounts.FirstOrDefaultAsync(a => a.AccountId == accountId);
        if (account is null)
            return NotFound(ApiResponse<object>.Fail("Account not found."));

        var alreadyRegistered = await _db.DigitalBankingRegistrations.AnyAsync(r =>
            r.AccountId == account.AccountId && r.RegistrationStatus == "Active");
        if (alreadyRegistered)
            return Conflict(ApiResponse<object>.Fail("This account is already registered for digital banking."));

        var last4 = req.DebitCardLast4?.Trim() ?? string.Empty;
        if (last4.Length != 4 || !last4.All(char.IsDigit))
            return BadRequest(ApiResponse<object>.Fail("Enter the 4 numeric digits of your linked debit card."));

        if (!string.Equals(account.DebitCardLast4, last4, StringComparison.Ordinal))
        {
            await _security.WriteAuditAsync(null, "AccountVerificationFailed", "BankAccount", account.AccountId.ToString());
            return BadRequest(ApiResponse<object>.Fail("Debit card verification failed. Please check the last 4 digits and try again."));
        }

        await _security.WriteAuditAsync(null, "AccountOwnershipVerified", "BankAccount", account.AccountId.ToString());

        return Ok(ApiResponse<object>.Ok(new
        {
            verified = true,
            accountId = account.AccountId,
            maskedAccountNumber = account.MaskedAccountNumber,
            accountType = account.AccountType,
            branch = account.Branch
        }, "Account ownership verified."));
    }

    /// <summary>
    /// Completes digital banking activation: sets MPIN, records terms consent, and activates registration.
    /// </summary>
    [HttpPost("register-digital-banking")]
    public async Task<IActionResult> RegisterDigitalBanking([FromBody] DigitalBankingActivateRequest req)
    {
        if (!Guid.TryParse(req.AccountId, out var accountId))
            return BadRequest(ApiResponse<object>.Fail("Invalid account identifier."));

        if (!req.AcceptTerms)
            return BadRequest(ApiResponse<object>.Fail("You must accept the OneBank Digital Banking Terms and Conditions."));

        if (req.Mpin != req.ConfirmMpin)
            return BadRequest(ApiResponse<object>.Fail("MPINs do not match. Please try again."));

        if (!_security.IsValidMpin(req.Mpin, out var mpinErr))
            return BadRequest(ApiResponse<object>.Fail(mpinErr));

        var account = await _db.BankAccounts.FirstOrDefaultAsync(a => a.AccountId == accountId);
        if (account is null)
            return NotFound(ApiResponse<object>.Fail("Account not found."));

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.CustomerId == account.CustomerId);
        if (customer is null)
            return NotFound(ApiResponse<object>.Fail("Customer profile not found."));

        var alreadyRegistered = await _db.DigitalBankingRegistrations.AnyAsync(r =>
            r.AccountId == account.AccountId && r.RegistrationStatus == "Active");
        if (alreadyRegistered)
            return Conflict(ApiResponse<object>.Fail("This account is already registered for digital banking."));

        // Store/Update MPIN hash
        var existingMpin = await _db.MpinCredentials.FirstOrDefaultAsync(m => m.ApplicationUserId == customer.ApplicationUserId);
        if (existingMpin is null)
        {
            _db.MpinCredentials.Add(new MpinCredential
            {
                ApplicationUserId = customer.ApplicationUserId,
                MpinHash = _security.HashSecret(req.Mpin),
                IsActive = true,
            });
        }
        else
        {
            existingMpin.MpinHash = _security.HashSecret(req.Mpin);
            existingMpin.LastChangedAt = DateTime.UtcNow;
            existingMpin.FailedAttempts = 0;
            existingMpin.LockedUntil = null;
            existingMpin.IsActive = true;
        }

        // Activate digital banking registration
        var now = DateTime.UtcNow;
        var registration = new DigitalBankingRegistration
        {
            CustomerId = customer.CustomerId,
            AccountId = account.AccountId,
            RegistrationStatus = "Active",
            MobileVerifiedAt = now,
            TermsVersion = string.IsNullOrWhiteSpace(req.TermsVersion) ? "1.0" : req.TermsVersion,
            TermsAcceptedAt = now,
            ActivatedAt = now,
        };
        _db.DigitalBankingRegistrations.Add(registration);

        // Record consent
        _db.ConsentRecords.Add(new ConsentRecord
        {
            CustomerId = customer.CustomerId,
            ConsentType = "DigitalBankingTerms",
            TermsVersion = registration.TermsVersion,
            Accepted = true,
            AcceptedAt = now,
        });

        // Notification
        _db.Notifications.Add(new Notification
        {
            CustomerId = customer.CustomerId,
            UserId = customer.ApplicationUserId,
            Title = "EaseBanking Activated",
            Message = $"Your {account.AccountType} account ({account.MaskedAccountNumber}) is now active on EaseBanking.",
            NotificationType = "Activation",
        });

        await _db.SaveChangesAsync();
        await _security.WriteAuditAsync(customer.ApplicationUserId, "DigitalBankingActivated", "BankAccount", account.AccountId.ToString());

        return Ok(ApiResponse<object>.Ok(new
        {
            customerName = $"{customer.FirstName} {customer.LastName}",
            maskedAccountNumber = account.MaskedAccountNumber,
            accountType = account.AccountType,
            branch = account.Branch,
            registeredAt = now,
            status = "Active"
        }, "Digital banking registration successful!"));
    }
}

