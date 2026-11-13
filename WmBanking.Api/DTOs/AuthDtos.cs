namespace WmBanking.Api.DTOs;

using System.ComponentModel.DataAnnotations;

public sealed record RegisterRequest
{
    [Required, MaxLength(150)]
    public required string FullName { get; init; }
    [Required, EmailAddress, MaxLength(256)]
    public required string Email { get; init; }
    [Required, Phone, MaxLength(30)]
    public required string PhoneNumber { get; init; }
    [Required, MinLength(8)]
    public required string Password { get; init; }
}

public sealed record LoginRequest(string Email, string Password);

public sealed record AuthUser(
    string Id,
    string FullName,
    string Email,
    string Role);

public sealed record AuthResponse(string Token, AuthUser User);
