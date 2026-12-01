using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;

namespace WmBanking.Api.Models;

/// <summary>
/// Extends ASP.NET Identity user with banking-specific properties.
/// Used for authentication; linked to Customer for banking data.
/// </summary>
public class ApplicationUser : IdentityUser
{
    [Required, MaxLength(150)]
    public string FullName { get; set; } = string.Empty;

    [MaxLength(50)]
    public string Role { get; set; } = "Customer";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public bool IsActive { get; set; } = true;
}

/// <summary>
/// Extended customer profile linked to ApplicationUser.
/// Stores personal and address details for banking.
/// </summary>
public sealed class Customer
{
    public Guid CustomerId { get; set; } = Guid.NewGuid();

    [Required]
    public string ApplicationUserId { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string FirstName { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? MiddleName { get; set; }

    [Required, MaxLength(100)]
    public string LastName { get; set; } = string.Empty;

    public DateTime? DateOfBirth { get; set; }

    [MaxLength(20)]
    public string? Gender { get; set; }

    [MaxLength(200)]
    public string? Occupation { get; set; }

    [MaxLength(500)]
    public string? AddressLine1 { get; set; }

    [MaxLength(500)]
    public string? AddressLine2 { get; set; }

    [MaxLength(100)]
    public string? City { get; set; }

    [MaxLength(100)]
    public string? State { get; set; }

    [MaxLength(10)]
    public string? PostalCode { get; set; }

    [MaxLength(50)]
    public string Country { get; set; } = "India";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// A bank account belonging to a customer.
/// For existing customers, pre-seeded. For new customers, created after approval.
/// </summary>
public sealed class BankAccount
{
    public Guid AccountId { get; set; } = Guid.NewGuid();
    public Guid CustomerId { get; set; }

    [Required, MaxLength(30)]
    public string AccountReference { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string MaskedAccountNumber { get; set; } = string.Empty;

    [Required, MaxLength(50)]
    public string AccountType { get; set; } = "Savings";

    [MaxLength(200)]
    public string Branch { get; set; } = string.Empty;

    [MaxLength(30)]
    public string AccountStatus { get; set; } = "Active";

    /// <summary>Last 4 digits of linked debit card, for demo account verification.</summary>
    [MaxLength(4)]
    public string? DebitCardLast4 { get; set; }

    /// <summary>Fictional demo balance in INR.</summary>
    public decimal Balance { get; set; } = 0m;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ActivatedAt { get; set; }
}

/// <summary>
/// Fictional transaction history for demo bank accounts (no real money movement).
/// </summary>
public sealed class MockTransaction
{
    public Guid TransactionId { get; set; } = Guid.NewGuid();
    public Guid AccountId { get; set; }

    [Required, MaxLength(200)]
    public string Description { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string TransactionType { get; set; } = "Credit"; // Credit, Debit

    public decimal Amount { get; set; }
    public decimal BalanceAfter { get; set; }

    [MaxLength(50)]
    public string ReferenceNumber { get; set; } = string.Empty;

    public DateTime TransactionDate { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Banking product in the OneBank catalogue (Personal Loan, Credit Card, FD, RD).
/// Rates and eligibility rules are fictional demonstration data.
/// </summary>
public sealed class BankingProduct
{
    [Required, MaxLength(50)]
    public string ProductId { get; set; } = string.Empty; // personal-loan, credit-card, fixed-deposit, recurring-deposit

    [Required, MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(50)]
    public string Category { get; set; } = string.Empty; // Loans, Cards, Deposits

    [Required, MaxLength(500)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(120)]
    public string SimulatedRateLabel { get; set; } = string.Empty;

    [MaxLength(120)]
    public string AmountRangeLabel { get; set; } = string.Empty;

    [MaxLength(120)]
    public string TenureLabel { get; set; } = string.Empty;

    public string BenefitsJson { get; set; } = "[]";
    public string EligibilityJson { get; set; } = "[]";
    public string RequiredDocumentsJson { get; set; } = "[]";
    public string VariantsJson { get; set; } = "[]";

    public decimal MinMonthlyIncome { get; set; }
    public int MinAge { get; set; } = 21;
    public int MaxAge { get; set; } = 60;
    public bool IsActive { get; set; } = true;
}

/// <summary>
/// Customer application for a banking product (Personal Loan, Credit Card, FD, RD).
/// </summary>
public sealed class ProductApplication
{
    public Guid ApplicationId { get; set; } = Guid.NewGuid();

    [Required, MaxLength(30)]
    public string ApplicationReference { get; set; } = string.Empty; // e.g. OB-PL-2026-10482

    public Guid CustomerId { get; set; }

    [Required, MaxLength(50)]
    public string ProductId { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string ProductName { get; set; } = string.Empty;

    [MaxLength(40)]
    public string Status { get; set; } = "Draft";
    // Draft, Submitted, UnderReview, KycPending, VerificationInProgress, DocumentsRequired, OnHold, Approved, Rejected, Cancelled

    public decimal RequestedAmount { get; set; }
    public int? TenureMonths { get; set; }

    [MaxLength(100)]
    public string? VariantName { get; set; }

    public string DetailsJson { get; set; } = "{}";
    public string? KycFormJson { get; set; }

    [MaxLength(500)]
    public string? RejectionReason { get; set; }

    [MaxLength(500)]
    public string? StaffMessage { get; set; }

    public string? AssignedReviewerId { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime LastUpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Relational audit/timeline record for every status transition on a ProductApplication.
/// </summary>
public sealed class ApplicationStatusHistory
{
    public Guid HistoryId { get; set; } = Guid.NewGuid();
    public Guid ApplicationId { get; set; }

    [MaxLength(40)]
    public string? PreviousStatus { get; set; }

    [Required, MaxLength(40)]
    public string NewStatus { get; set; } = string.Empty;

    public string? ChangedByUserId { get; set; }

    [MaxLength(150)]
    public string ChangedByName { get; set; } = "System";

    [MaxLength(500)]
    public string? Reason { get; set; }

    [MaxLength(500)]
    public string? CustomerMessage { get; set; }

    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Stores the customer's comprehensive Individual KYC Updation Form data (aligned with Indian bank KYC norms).
/// </summary>
public sealed class CustomerKycProfile
{
    public Guid KycProfileId { get; set; } = Guid.NewGuid();
    public Guid CustomerId { get; set; }

    public string KycDataJson { get; set; } = "{}";

    [MaxLength(30)]
    public string KycStatus { get; set; } = "Pending"; // Pending, Submitted, Verified, ActionRequired

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Customer support ticket linked optionally to an application.
/// </summary>
public sealed class SupportTicket
{
    public Guid TicketId { get; set; } = Guid.NewGuid();

    [Required, MaxLength(30)]
    public string TicketNumber { get; set; } = string.Empty; // OB-SUP-2026-00641

    public Guid CustomerId { get; set; }

    [Required]
    public string UserId { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string Subject { get; set; } = string.Empty;

    [Required, MaxLength(50)]
    public string Category { get; set; } = "General";

    [Required, MaxLength(2000)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Priority { get; set; } = "Medium"; // Low, Medium, High, Critical

    [MaxLength(30)]
    public string Status { get; set; } = "Open"; // Open, Assigned, InProgress, WaitingForCustomer, Resolved, Closed

    public Guid? RelatedApplicationId { get; set; }
    public string? AssignedAgentId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Individual message in a support ticket conversation (supports internal staff-only notes).
/// </summary>
public sealed class TicketMessage
{
    public Guid MessageId { get; set; } = Guid.NewGuid();
    public Guid TicketId { get; set; }

    [Required]
    public string SenderUserId { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string SenderName { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string SenderRole { get; set; } = "Customer";

    [Required, MaxLength(4000)]
    public string Message { get; set; } = string.Empty;

    public bool IsInternalNote { get; set; }
    public DateTime SentAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Persisted AI Copilot analysis result for a support ticket.
/// </summary>
public sealed class TicketAIAnalysis
{
    public Guid AnalysisId { get; set; } = Guid.NewGuid();
    public Guid TicketId { get; set; }

    public string SummaryJson { get; set; } = "{}";

    [MaxLength(30)]
    public string Sentiment { get; set; } = "Neutral";

    public int SentimentConfidence { get; set; } = 85;

    [MaxLength(300)]
    public string SentimentReason { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Urgency { get; set; } = "Medium";

    [MaxLength(30)]
    public string Tone { get; set; } = "Professional";

    public string SuggestedResponse { get; set; } = string.Empty;
    public string NextBestActionsJson { get; set; } = "[]";

    public string? RequestedByAgentId { get; set; }
    public DateTime GeneratedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Tracks digital banking registration for existing customers.
/// An existing customer registers their account for EaseBanking access.
/// </summary>
public sealed class DigitalBankingRegistration
{
    public Guid RegistrationId { get; set; } = Guid.NewGuid();
    public Guid CustomerId { get; set; }
    public Guid AccountId { get; set; }

    [MaxLength(30)]
    public string RegistrationStatus { get; set; } = "Pending"; // Pending, Active, Suspended

    public DateTime? MobileVerifiedAt { get; set; }

    [MaxLength(20)]
    public string? TermsVersion { get; set; }
    public DateTime? TermsAcceptedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ActivatedAt { get; set; }
}

/// <summary>
/// Stores hashed MPIN for digital banking login.
/// Separate from Identity password for the MPIN-based login flow.
/// </summary>
public sealed class MpinCredential
{
    public Guid CredentialId { get; set; } = Guid.NewGuid();

    [Required]
    public string ApplicationUserId { get; set; } = string.Empty;

    [Required]
    public string MpinHash { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastChangedAt { get; set; }
    public bool IsActive { get; set; } = true;
    public int FailedAttempts { get; set; }
    public DateTime? LockedUntil { get; set; }
}

/// <summary>
/// OTP verification record for mobile number verification.
/// Tracks expiry, attempts, and verification status.
/// </summary>
public sealed class OtpVerification
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required, MaxLength(15)]
    public string MobileNumber { get; set; } = string.Empty;

    [Required]
    public string OtpHash { get; set; } = string.Empty;

    [MaxLength(50)]
    public string Purpose { get; set; } = "Registration"; // Registration, Login, Reset

    public DateTime ExpiresAt { get; set; }
    public int Attempts { get; set; }
    public int MaxAttempts { get; set; } = 5;
    public DateTime? VerifiedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// New customer account opening application.
/// Tracks the entire onboarding journey.
/// </summary>
public sealed class AccountOpeningApplication
{
    public Guid ApplicationId { get; set; } = Guid.NewGuid();

    [Required, MaxLength(20)]
    public string ApplicationReference { get; set; } = string.Empty;

    public Guid? CustomerId { get; set; }

    [MaxLength(15)]
    public string MobileNumber { get; set; } = string.Empty;

    [MaxLength(50)]
    public string AccountType { get; set; } = "Savings";

    [MaxLength(40)]
    public string ApplicationStatus { get; set; } = "Draft";
    // Draft, OtpVerified, DetailsPending, DocumentsPending, AppointmentScheduled,
    // VideoKycPending, UnderReview, AdditionalInfoRequired, VerificationFailed,
    // Rejected, Approved, AccountActivated

    // Personal details stored as JSON for flexibility
    public string? PersonalDetailsJson { get; set; }
    public string? KycDetailsJson { get; set; }

    public DateTime? SubmittedAt { get; set; }
    public DateTime LastUpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ApprovedAt { get; set; }
    public DateTime? RejectedAt { get; set; }

    [MaxLength(500)]
    public string? RejectionReason { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// KYC document uploaded for account opening, product application, or customer KYC profile.
/// </summary>
public sealed class KycDocument
{
    public Guid DocumentId { get; set; } = Guid.NewGuid();
    public Guid? ApplicationId { get; set; }
    public Guid? ProductApplicationId { get; set; }
    public Guid? CustomerId { get; set; }

    [Required, MaxLength(50)]
    public string DocumentType { get; set; } = string.Empty; // PAN Card, Identity Proof, Address Proof, Income Proof, Photograph, Signature

    [MaxLength(100)]
    public string? DocumentNumber { get; set; }

    public DateTime? IssueDate { get; set; }
    public DateTime? ExpiryDate { get; set; }

    [MaxLength(500)]
    public string StorageKey { get; set; } = string.Empty;

    [MaxLength(64)]
    public string? FileHash { get; set; }

    [MaxLength(255)]
    public string FileName { get; set; } = string.Empty;

    public long FileSize { get; set; }

    [MaxLength(100)]
    public string MimeType { get; set; } = "application/octet-stream";

    [MaxLength(30)]
    public string VerificationStatus { get; set; } = "Uploaded"; // Uploaded, AiVerified, AiFlagged, UnderReview, Verified, Rejected, ReplacementRequired

    [MaxLength(30)]
    public string? AiVerificationStatus { get; set; } // AiVerified, AiFlagged

    public int? AiConfidenceScore { get; set; }

    [MaxLength(600)]
    public string? AiVerificationSummary { get; set; }

    [MaxLength(500)]
    public string? RejectionReason { get; set; }

    public string? ReviewedByUserId { get; set; }
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ReviewedAt { get; set; }
}

/// <summary>
/// Video KYC appointment for new customer onboarding.
/// </summary>
public sealed class VideoKycAppointment
{
    public Guid AppointmentId { get; set; } = Guid.NewGuid();
    public Guid ApplicationId { get; set; }

    public string? AgentId { get; set; }

    public DateTime AppointmentDate { get; set; }

    [MaxLength(10)]
    public string StartTime { get; set; } = string.Empty; // "09:00"

    [MaxLength(10)]
    public string EndTime { get; set; } = string.Empty; // "09:30"

    [MaxLength(50)]
    public string TimeZone { get; set; } = "Asia/Kolkata";

    [MaxLength(30)]
    public string AppointmentStatus { get; set; } = "Scheduled"; // Scheduled, InProgress, Completed, Cancelled, Rescheduled

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Agent's KYC verification result for a video KYC session.
/// </summary>
public sealed class KycVerification
{
    public Guid VerificationId { get; set; } = Guid.NewGuid();
    public Guid ApplicationId { get; set; }

    public string? AgentId { get; set; }

    [MaxLength(30)]
    public string VerificationStatus { get; set; } = "Pending"; // Pending, Successful, MoreInfoRequired, Failed

    /// <summary>JSON object storing the agent's checklist answers.</summary>
    public string? ChecklistDataJson { get; set; }

    [MaxLength(1000)]
    public string? Comments { get; set; }

    public DateTime? CompletedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Records user consent for terms, privacy, and marketing.
/// </summary>
public sealed class ConsentRecord
{
    public Guid ConsentId { get; set; } = Guid.NewGuid();
    public Guid? CustomerId { get; set; }
    public Guid? ApplicationId { get; set; }

    [Required, MaxLength(50)]
    public string ConsentType { get; set; } = string.Empty; // DigitalBankingTerms, AccountOpeningTerms, Privacy, Marketing

    [MaxLength(20)]
    public string? TermsVersion { get; set; }

    public bool Accepted { get; set; }
    public DateTime AcceptedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// In-app notification for customers.
/// </summary>
public sealed class Notification
{
    public Guid NotificationId { get; set; } = Guid.NewGuid();
    public Guid? CustomerId { get; set; }

    public string? UserId { get; set; }

    [MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string Message { get; set; } = string.Empty;

    [MaxLength(50)]
    public string NotificationType { get; set; } = "General";

    public DateTime? ReadAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Audit log for security-sensitive actions.
/// </summary>
public sealed class AuditLog
{
    public Guid AuditId { get; set; } = Guid.NewGuid();

    public string? ActorUserId { get; set; }

    [Required, MaxLength(100)]
    public string Action { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? EntityType { get; set; }

    [MaxLength(100)]
    public string? EntityId { get; set; }

    public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    [MaxLength(2000)]
    public string? Metadata { get; set; }
}

