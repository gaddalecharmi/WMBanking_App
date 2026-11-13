using System.ComponentModel.DataAnnotations;
using WmBanking.Api.Models;

namespace WmBanking.Api.DTOs;

public sealed record CreateApplicationRequest
{
    [Required, MaxLength(100)]
    public required string ProductId { get; init; }
    public Dictionary<string, string> PersonalDetails { get; init; } = [];
    public Dictionary<string, string> ProductSpecificDetails { get; init; } = [];
    public Dictionary<string, bool> Declarations { get; init; } = [];
}

public sealed record ApplicationResponse(
    Guid Id, string ReferenceNumber, string ProductId, ApplicationStatus Status,
    Dictionary<string, string> PersonalDetails, Dictionary<string, string> ProductSpecificDetails,
    Dictionary<string, bool> Declarations, string? ReviewerNotes, string? DecisionReason,
    DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt);

public sealed record DocumentResponse(
    Guid Id, Guid ApplicationId, string DocumentType, string FileName, long FileSize,
    string ContentType, DocumentStatus Status, DateTimeOffset UploadedAt, DateTimeOffset? VerifiedAt,
    string? RejectionReason);

public sealed record CreateTicketRequest
{
    [Required, MaxLength(100)]
    public required string Category { get; init; }
    [Required, MaxLength(200)]
    public required string Subject { get; init; }
    [Required, MaxLength(5000)]
    public required string Description { get; init; }
    public TicketPriority Priority { get; init; } = TicketPriority.Medium;
    public Guid? ApplicationId { get; init; }
}

public sealed record AddTicketMessageRequest
{
    [Required, MaxLength(5000)]
    public required string Content { get; init; }
}

public sealed record UpdateTicketStatusRequest
{
    [Required]
    public required TicketStatus Status { get; init; }
}

public sealed record DecideApplicationRequest
{
    [Required]
    public required ApplicationStatus Status { get; init; }
    [MaxLength(2000)]
    public string? Reason { get; init; }
}

public sealed record TicketMessageResponse(
    Guid Id, Guid TicketId, string SenderId, string SenderName, string SenderRole,
    string Content, DateTimeOffset SentAt);

public sealed record TicketResponse(
    Guid Id, string TicketNumber, string Category, string Subject, string Description, TicketStatus Status,
    TicketPriority Priority, Guid? ApplicationId, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt,
    IReadOnlyList<TicketMessageResponse> Messages);

public sealed record NotificationResponse(
    Guid Id, string Title, string Message, string Type, bool IsRead, string? LinkUrl,
    DateTimeOffset CreatedAt);

public sealed record AiAssistanceResponse(
    Guid Id, Guid TicketId, string Summary, string Sentiment, string Urgency,
    string Reason, string SuggestedResponse, IReadOnlyList<string> NextBestActions,
    DateTimeOffset GeneratedAt);

public sealed record CreateCallbackRequest(
    string PhoneNumber,
    string Topic,
    DateTimeOffset PreferredAt,
    bool ConsentToCall);

public sealed record UpdateCallbackStatusRequest(CallbackStatus Status);

public sealed record CallbackResponse(
    Guid Id,
    string PhoneNumber,
    string Topic,
    DateTimeOffset PreferredAt,
    bool ConsentToCall,
    CallbackStatus Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
