using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;

namespace WmBanking.Api.Models;

/// <summary>
/// Represents an application user extending ASP.NET Core Identity.
/// Supports roles: Customer, SupportAgent, and Admin.
/// </summary>
public class ApplicationUser : IdentityUser
{
    /// <summary>
    /// The full legal name of the user.
    /// </summary>
    [Required]
    [MaxLength(150)]
    public string FullName { get; set; } = string.Empty;

    /// <summary>
    /// The role assigned to this user (Customer, SupportAgent, Admin).
    /// </summary>
    [MaxLength(50)]
    public string Role { get; set; } = "Customer";

    /// <summary>
    /// The UTC date and time when the user account was created.
    /// </summary>
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Indicates whether the user account is currently active.
    /// </summary>
    public bool IsActive { get; set; } = true;
}
