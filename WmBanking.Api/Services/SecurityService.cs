using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using WmBanking.Api.Data;
using WmBanking.Api.Models;

namespace WmBanking.Api.Services;

/// <summary>
/// Centralizes security helpers: JWT token creation, OTP/MPIN hashing,
/// weak-MPIN detection, and audit logging.
/// </summary>
public sealed class SecurityService
{
    private readonly IConfiguration _config;
    private readonly ApplicationDbContext _db;

    private static readonly HashSet<string> WeakMpins = new(StringComparer.Ordinal)
    {
        "000000", "111111", "222222", "333333", "444444",
        "555555", "666666", "777777", "888888", "999999",
        "123456", "654321", "123123", "112233", "012345"
    };

    public SecurityService(IConfiguration config, ApplicationDbContext db)
    {
        _config = config;
        _db = db;
    }

    public string GenerateJwtToken(ApplicationUser user)
    {
        var key = _config["JwtSettings:SecretKey"]
            ?? throw new InvalidOperationException("JwtSettings:SecretKey missing.");
        var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id),
            new(JwtRegisteredClaimNames.Email, user.Email ?? string.Empty),
            new(ClaimTypes.NameIdentifier, user.Id),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Role, user.Role),
            new("mobile", user.PhoneNumber ?? string.Empty)
        };

        var expiresMinutes = int.TryParse(_config["JwtSettings:ExpirationMinutes"], out var mins) ? mins : 60;

        var token = new JwtSecurityToken(
            issuer: _config["JwtSettings:Issuer"],
            audience: _config["JwtSettings:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(expiresMinutes),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    /// <summary>
    /// Hashes a short secret (OTP or 6-digit MPIN) using PBKDF2 with a per-secret random salt.
    /// </summary>
    public string HashSecret(string secret)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(secret),
            salt,
            100_000,
            HashAlgorithmName.SHA256,
            32);

        return $"{Convert.ToBase64String(salt)}.{Convert.ToBase64String(hash)}";
    }

    /// <summary>
    /// Verifies a plaintext OTP or MPIN against its stored salted PBKDF2 hash in constant time.
    /// </summary>
    public bool VerifySecret(string secret, string storedHash)
    {
        var parts = storedHash.Split('.');
        if (parts.Length != 2) return false;

        var salt = Convert.FromBase64String(parts[0]);
        var expectedHash = Convert.FromBase64String(parts[1]);
        var actualHash = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(secret),
            salt,
            100_000,
            HashAlgorithmName.SHA256,
            32);

        return CryptographicOperations.FixedTimeEquals(actualHash, expectedHash);
    }

    public bool IsValidMpin(string mpin, out string error)
    {
        if (string.IsNullOrWhiteSpace(mpin) || mpin.Length != 6 || !mpin.All(char.IsDigit))
        {
            error = "MPIN must be exactly 6 numeric digits.";
            return false;
        }

        if (WeakMpins.Contains(mpin))
        {
            error = "This MPIN is too easy to guess. Avoid repeating or sequential digits.";
            return false;
        }

        error = string.Empty;
        return true;
    }

    public async Task WriteAuditAsync(
        string? actorUserId,
        string action,
        string? entityType = null,
        string? entityId = null,
        string? metadata = null)
    {
        _db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = actorUserId,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            Metadata = metadata,
            Timestamp = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();
    }

    public static string MaskMobile(string mobile)
    {
        if (string.IsNullOrWhiteSpace(mobile) || mobile.Length < 4) return "XXXXXX";
        return $"XXXXXX{mobile[^4..]}";
    }

    public static string MaskPan(string? pan)
    {
        if (string.IsNullOrWhiteSpace(pan) || pan.Length < 6) return "XXXXX****X";
        return $"{pan[..5]}****{pan[^1..]}";
    }
}

