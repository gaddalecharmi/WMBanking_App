using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using WmBanking.Api.DTOs;
using WmBanking.Api.Models;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IConfiguration _configuration;

    public AuthController(UserManager<ApplicationUser> userManager, IConfiguration configuration)
    {
        _userManager = userManager;
        _configuration = configuration;
    }

    [AllowAnonymous]
    [HttpPost("register")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Register(RegisterRequest request, CancellationToken cancellationToken)
    {
        var user = new ApplicationUser
        {
            UserName = request.Email,
            Email = request.Email,
            PhoneNumber = request.PhoneNumber,
            FullName = request.FullName
        };

        var result = await _userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            return BadRequest(ApiResponse<AuthResponse>.ErrorResponse(
                "Registration failed.",
                result.Errors.Select(error => error.Description).ToList()));
        }

        var roleResult = await _userManager.AddToRoleAsync(user, user.Role);
        if (!roleResult.Succeeded)
        {
            await _userManager.DeleteAsync(user);
            return StatusCode(StatusCodes.Status500InternalServerError,
                ApiResponse<AuthResponse>.ErrorResponse("The account could not be assigned its default role."));
        }
        return Ok(ApiResponse<AuthResponse>.SuccessResponse(
            await CreateAuthResponse(user),
            "Registration successful."));
    }

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Login(LoginRequest request, CancellationToken cancellationToken)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null || !await _userManager.CheckPasswordAsync(user, request.Password))
        {
            return Unauthorized(ApiResponse<AuthResponse>.ErrorResponse(
                "Invalid email or password."));
        }

        return Ok(ApiResponse<AuthResponse>.SuccessResponse(
            await CreateAuthResponse(user),
            "Login successful."));
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<AuthUser>>> Me(CancellationToken cancellationToken)
    {
        var user = await _userManager.GetUserAsync(User);
        return user is null
            ? NotFound(ApiResponse<AuthUser>.ErrorResponse("User was not found."))
            : Ok(ApiResponse<AuthUser>.SuccessResponse(ToAuthUser(user)));
    }

    private async Task<AuthResponse> CreateAuthResponse(ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id),
            new(ClaimTypes.NameIdentifier, user.Id),
            new(ClaimTypes.Email, user.Email ?? string.Empty),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Role, roles.FirstOrDefault() ?? user.Role)
        };

        var secret = _configuration["JwtSettings:SecretKey"]
            ?? throw new InvalidOperationException("JWT SecretKey is not configured.");
        var issuer = _configuration["JwtSettings:Issuer"]
            ?? throw new InvalidOperationException("JWT issuer is not configured.");
        var audience = _configuration["JwtSettings:Audience"]
            ?? throw new InvalidOperationException("JWT audience is not configured.");
        var minutes = _configuration.GetValue<int>("JwtSettings:ExpirationMinutes");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer,
            audience,
            claims,
            expires: DateTime.UtcNow.AddMinutes(minutes),
            signingCredentials: credentials);

        return new AuthResponse(
            new JwtSecurityTokenHandler().WriteToken(token),
            ToAuthUser(user, roles.FirstOrDefault()));
    }

    private static AuthUser ToAuthUser(ApplicationUser user, string? role = null) =>
        new(user.Id, user.FullName, user.Email ?? string.Empty, role ?? user.Role);
}
