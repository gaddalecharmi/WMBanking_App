using System.Security.Claims;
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
[Route("api/profile")]
[Authorize]
public sealed class ProfileController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SecurityService _security;

    public ProfileController(ApplicationDbContext db, UserManager<ApplicationUser> userManager, SecurityService security)
    {
        _db = db;
        _userManager = userManager;
        _security = security;
    }

    [HttpGet]
    public async Task<IActionResult> GetProfile(CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var user = await _userManager.FindByIdAsync(userId);
        if (user is null) return Unauthorized();

        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);

        return Ok(ApiResponse<object>.Ok(new
        {
            user.FullName,
            user.Email,
            maskedMobile = SecurityService.MaskMobile(user.PhoneNumber ?? ""),
            user.Role,
            occupation = customer?.Occupation ?? "",
            addressLine1 = customer?.AddressLine1 ?? "",
            addressLine2 = customer?.AddressLine2 ?? "",
            city = customer?.City ?? "",
            state = customer?.State ?? "",
            postalCode = customer?.PostalCode ?? "",
            dateOfBirth = customer?.DateOfBirth?.ToString("yyyy-MM-dd")
        }));
    }

    public record UpdateProfileRequest(
        string? Occupation,
        string? AddressLine1,
        string? AddressLine2,
        string? City,
        string? State,
        string? PostalCode
    );

    [HttpPut]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest req, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == userId, ct);
        if (customer is null) return NotFound(ApiResponse<object>.Fail("Customer profile not found."));

        if (!string.IsNullOrWhiteSpace(req.PostalCode) && (req.PostalCode.Length != 6 || !req.PostalCode.All(char.IsDigit)))
            return BadRequest(ApiResponse<object>.Fail("PIN code must be 6 digits."));

        customer.Occupation = req.Occupation?.Trim() ?? customer.Occupation;
        customer.AddressLine1 = req.AddressLine1?.Trim() ?? customer.AddressLine1;
        customer.AddressLine2 = req.AddressLine2?.Trim() ?? customer.AddressLine2;
        customer.City = req.City?.Trim() ?? customer.City;
        customer.State = req.State?.Trim() ?? customer.State;
        customer.PostalCode = req.PostalCode?.Trim() ?? customer.PostalCode;

        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(userId, "ProfileUpdated", "Customer", customer.CustomerId.ToString());
        return Ok(ApiResponse<object>.Ok(new { updated = true }, "Profile updated successfully."));
    }

    public record ChangeMpinRequest(string CurrentMpin, string NewMpin, string ConfirmNewMpin);

    [HttpPost("change-mpin")]
    public async Task<IActionResult> ChangeMpin([FromBody] ChangeMpinRequest req, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var cred = await _db.MpinCredentials.FirstOrDefaultAsync(m => m.ApplicationUserId == userId && m.IsActive, ct);
        if (cred is null) return BadRequest(ApiResponse<object>.Fail("MPIN is not configured for this account."));

        if (!_security.VerifySecret(req.CurrentMpin ?? "", cred.MpinHash))
            return BadRequest(ApiResponse<object>.Fail("Current MPIN is incorrect."));

        if (req.NewMpin != req.ConfirmNewMpin)
            return BadRequest(ApiResponse<object>.Fail("New MPINs do not match."));

        if (!_security.IsValidMpin(req.NewMpin, out var err))
            return BadRequest(ApiResponse<object>.Fail(err));

        cred.MpinHash = _security.HashSecret(req.NewMpin);
        cred.LastChangedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        await _security.WriteAuditAsync(userId, "MpinChanged", "MpinCredential", cred.CredentialId.ToString());

        return Ok(ApiResponse<object>.Ok(new { changed = true }, "MPIN updated successfully."));
    }
}

