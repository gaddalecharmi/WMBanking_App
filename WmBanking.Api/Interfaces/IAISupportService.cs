using WmBanking.Api.Models;

namespace WmBanking.Api.Interfaces;

public record AiTicketSummaryDto(
    string MainIssue,
    string CustomerRequest,
    string RelevantContext,
    string PreviousActions,
    string OutstandingIssue
);

public record AiNextBestActionDto(
    string ActionTitle,
    string Reason,
    string Priority,
    string SuggestedTeam
);

public record AiAnalysisResponseDto(
    Guid AnalysisId,
    Guid TicketId,
    AiTicketSummaryDto Summary,
    string Sentiment,
    int SentimentConfidence,
    string SentimentReason,
    string Urgency,
    string Tone,
    string SuggestedResponse,
    List<AiNextBestActionDto> NextBestActions,
    DateTime GeneratedAt,
    string ProviderMode,
    string AdvisoryNotice
);

public record ChatTurnDto(string Role, string Content);

public interface IAISupportService
{
    Task<AiAnalysisResponseDto> AnalyzeTicketAsync(
        SupportTicket ticket,
        IReadOnlyList<TicketMessage> messages,
        ProductApplication? relatedApp,
        IReadOnlyList<KycDocument> relatedDocs,
        string tone,
        string? requestedByAgentId,
        CancellationToken ct = default);

    Task<string> QuickChatAsync(
        string message,
        IReadOnlyList<ChatTurnDto> history,
        string customerContext,
        CancellationToken ct = default);
}

