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
[Route("api/admin")]
[Authorize(Roles = "Admin")]
public sealed class AdminController : ControllerBase
{
    private static readonly string[] AllowedRoles = ["Customer", "KycReviewer", "KycAgent", "SupportAgent", "Admin"];

    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly RoleManager<IdentityRole> _roleManager;
    private readonly SecurityService _security;

    public AdminController(
        ApplicationDbContext db,
        UserManager<ApplicationUser> userManager,
        RoleManager<IdentityRole> roleManager,
        SecurityService security)
    {
        _db = db;
        _userManager = userManager;
        _roleManager = roleManager;
        _security = security;
    }

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers(CancellationToken ct)
    {
        var users = await _userManager.Users
            .AsNoTracking()
            .OrderBy(u => u.Role)
            .ThenBy(u => u.FullName)
            .Select(u => new
            {
                u.Id,
                u.FullName,
                u.Email,
                u.PhoneNumber,
                u.Role,
                u.IsActive,
                u.CreatedAt
            }).ToListAsync(ct);

        return Ok(ApiResponse<object>.Ok(users));
    }

    public record CreateUserRequest(string FullName, string Email, string? PhoneNumber, string Role, string Password);

    [HttpPost("users")]
    public async Task<IActionResult> CreateUser([FromBody] CreateUserRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.FullName) || string.IsNullOrWhiteSpace(req.Email) || string.IsNullOrWhiteSpace(req.Password))
            return BadRequest(ApiResponse<object>.Fail("Full name, email, and password are required."));

        var role = AllowedRoles.FirstOrDefault(r => r.Equals(req.Role?.Trim(), StringComparison.OrdinalIgnoreCase));
        if (role is null)
            return BadRequest(ApiResponse<object>.Fail("Invalid role selected."));

        var email = req.Email.Trim().ToLowerInvariant();
        if (await _userManager.FindByEmailAsync(email) is not null)
            return Conflict(ApiResponse<object>.Fail("A user with this email already exists."));

        if (!await _roleManager.RoleExistsAsync(role))
            await _roleManager.CreateAsync(new IdentityRole(role));

        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = req.FullName.Trim(),
            PhoneNumber = req.PhoneNumber?.Trim(),
            Role = role,
            IsActive = true,
        };

        var createResult = await _userManager.CreateAsync(user, req.Password);
        if (!createResult.Succeeded)
            return BadRequest(ApiResponse<object>.Fail(string.Join(" ", createResult.Errors.Select(e => e.Description))));

        await _userManager.AddToRoleAsync(user, role);

        var adminId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        await _security.WriteAuditAsync(adminId, "AdminUserCreated", "ApplicationUser", user.Id, $"{email} ({role})");

        return Ok(ApiResponse<object>.Ok(new
        {
            user.Id,
            user.FullName,
            user.Email,
            user.PhoneNumber,
            user.Role,
            user.IsActive,
            user.CreatedAt
        }, $"User {user.FullName} added as {role}."));
    }

    [HttpPatch("users/{userId}/toggle-active")]
    public async Task<IActionResult> ToggleActive(string userId, CancellationToken ct)
    {
        var currentAdminId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == currentAdminId)
            return BadRequest(ApiResponse<object>.Fail("You cannot deactivate your own Admin account."));

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null) return NotFound(ApiResponse<object>.Fail("User not found."));

        user.IsActive = !user.IsActive;
        await _userManager.UpdateAsync(user);
        await _security.WriteAuditAsync(currentAdminId, user.IsActive ? "AdminUserActivated" : "AdminUserDeactivated", "ApplicationUser", user.Id, user.Email);

        return Ok(ApiResponse<object>.Ok(new { user.Id, user.IsActive }, user.IsActive ? "User activated." : "User deactivated."));
    }

    [HttpDelete("users/{userId}")]
    public async Task<IActionResult> DeleteUser(string userId, CancellationToken ct)
    {
        var currentAdminId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == currentAdminId)
            return BadRequest(ApiResponse<object>.Fail("You cannot remove your own Admin account."));

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null) return NotFound(ApiResponse<object>.Fail("User not found."));

        var email = user.Email;
        var res = await _userManager.DeleteAsync(user);
        if (!res.Succeeded)
            return BadRequest(ApiResponse<object>.Fail(string.Join(" ", res.Errors.Select(e => e.Description))));

        await _security.WriteAuditAsync(currentAdminId, "AdminUserRemoved", "ApplicationUser", userId, email);
        return Ok(ApiResponse<object>.Ok(new { deleted = true }, $"Removed {email}."));
    }

    [HttpGet("audit-logs")]
    public async Task<IActionResult> GetAuditLogs(CancellationToken ct)
    {
        var logs = await _db.AuditLogs
            .AsNoTracking()
            .OrderByDescending(l => l.Timestamp)
            .Take(100)
            .ToListAsync(ct);

        return Ok(ApiResponse<object>.Ok(logs));
    }
}

