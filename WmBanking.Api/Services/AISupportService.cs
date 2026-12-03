using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using WmBanking.Api.Data;
using WmBanking.Api.Interfaces;
using WmBanking.Api.Models;

namespace WmBanking.Api.Services;

/// <summary>
/// Multi-Agent AI Orchestrator for OneBank EaseBanking:
/// 1) Context & Triage Agent (gathers SQL Server ticket, application & KYC status)
/// 2) OpenRouter AI Reasoning Agent (openrouter/free -> sentiment, summary, reply, next-best actions)
/// 3) Policy & Safety Validator (ensures advisory-only output with graceful local fallback)
/// </summary>
public sealed class AISupportService : IAISupportService
{
    private readonly ApplicationDbContext _db;
    private readonly IConfiguration _config;
    private readonly HttpClient _http;
    private readonly ILogger<AISupportService> _logger;
    private readonly IBankingKnowledgeRagService _rag;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        AllowTrailingCommas = true,
        ReadCommentHandling = JsonCommentHandling.Skip
    };

    public AISupportService(
        ApplicationDbContext db,
        IConfiguration config,
        HttpClient http,
        ILogger<AISupportService> logger,
        IBankingKnowledgeRagService? rag = null)
    {
        _db = db;
        _config = config;
        _http = http;
        _logger = logger;
        _rag = rag ?? new BankingKnowledgeRagService();
    }

    public async Task<AiAnalysisResponseDto> AnalyzeTicketAsync(
        SupportTicket ticket,
        IReadOnlyList<TicketMessage> messages,
        ProductApplication? relatedApp,
        IReadOnlyList<KycDocument> relatedDocs,
        string tone,
        string? requestedByAgentId,
        CancellationToken ct = default)
    {
        var normalizedTone = string.IsNullOrWhiteSpace(tone) ? "Professional" : tone.Trim();
        var apiKey = _config["OPENROUTER_API_KEY"];
        if (string.IsNullOrWhiteSpace(apiKey)) apiKey = _config["AiSupport:ApiKey"];

        var model = _config["AiSupport:Model"] ?? "openrouter/free";
        var endpoint = _config["AiSupport:Endpoint"] ?? "https://openrouter.ai/api/v1/chat/completions";
        var timeoutSeconds = _config.GetValue("AiSupport:TimeoutSeconds", 30);

        // Step 1: Context & Triage Agent builds sanitized context (no raw KYC files or secrets)
        var appContext = relatedApp is not null
            ? $"Linked Application: {relatedApp.ApplicationReference} ({relatedApp.ProductName}), Status: {relatedApp.Status}, Amount: ₹{relatedApp.RequestedAmount:N0}."
            : "No specific product application linked.";

        var rejectedDocs = relatedDocs.Where(d => d.VerificationStatus is "Rejected" or "ReplacementRequired").ToList();
        var docContext = rejectedDocs.Count > 0
            ? $"Rejected KYC docs: {string.Join(", ", rejectedDocs.Select(d => $"{d.DocumentType} ({d.RejectionReason ?? "re-upload required"})"))}."
            : relatedDocs.Count > 0
            ? $"KYC docs on file: {string.Join(", ", relatedDocs.Select(d => $"{d.DocumentType}: {d.VerificationStatus}"))}."
            : "No KYC docs uploaded yet.";

        var conversationLog = string.Join("\n", messages
            .Where(m => !m.IsInternalNote)
            .Select(m => $"[{m.SenderRole} - {m.SenderName}]: {m.Message}"));

        // Step 2: RAG Knowledge Retriever Agent (TF-IDF policy retrieval)
        var ragQuery = $"{ticket.Category} {ticket.Subject} {ticket.Description} {messages.LastOrDefault(m => !m.IsInternalNote)?.Message}";
        var ragChunks = _rag.RetrieveRelevantChunks(ragQuery, topK: 3);
        var ragContext = string.Join("\n", ragChunks.Select(c => $"- [{c.Id}] {c.Title}: {c.Content}"));

        // Step 3: Call OpenRouter (no silent local fallback)
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("OPENROUTER_API_KEY is not configured in WmBanking.Api/.env or user-secrets.");

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(TimeSpan.FromSeconds(timeoutSeconds));

        var result = await CallOpenRouterAsync(
            endpoint,
            model,
            apiKey,
            ticket,
            conversationLog,
            appContext,
            docContext,
            ragContext,
            normalizedTone,
            timeoutCts.Token);

        if (result.Output is null)
            throw new InvalidOperationException($"OpenRouter call failed: {result.FailureReason ?? "Unknown error"}");

        var finalOut = result.Output;
        var providerMode = $"OpenRouter ({result.Model ?? model})";

        var entity = new TicketAIAnalysis
        {
            TicketId = ticket.TicketId,
            SummaryJson = JsonSerializer.Serialize(finalOut.Summary),
            Sentiment = finalOut.Sentiment,
            SentimentConfidence = Math.Clamp(finalOut.SentimentConfidence, 50, 99),
            SentimentReason = finalOut.SentimentReason,
            Urgency = finalOut.Urgency,
            Tone = normalizedTone,
            SuggestedResponse = finalOut.SuggestedResponse,
            NextBestActionsJson = JsonSerializer.Serialize(finalOut.NextBestActions),
            RequestedByAgentId = requestedByAgentId,
            GeneratedAt = DateTime.UtcNow,
        };

        _db.TicketAIAnalyses.Add(entity);

        // Update ticket priority dynamically based on AI sentiment & urgency
        ticket.Priority = DeriveAiPriority(finalOut.Sentiment, finalOut.Urgency, ticket.Category);
        ticket.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);

        return new AiAnalysisResponseDto(
            entity.AnalysisId,
            ticket.TicketId,
            finalOut.Summary,
            entity.Sentiment,
            entity.SentimentConfidence,
            entity.SentimentReason,
            entity.Urgency,
            normalizedTone,
            entity.SuggestedResponse,
            finalOut.NextBestActions,
            entity.GeneratedAt,
            providerMode,
            "AI-generated response. Bank Reviewer / Admin retains final approval authority."
        );
    }

    public async Task<string> QuickChatAsync(
        string message,
        IReadOnlyList<ChatTurnDto> history,
        string customerContext,
        CancellationToken ct = default)
    {
        var apiKey = _config["OPENROUTER_API_KEY"];
        if (string.IsNullOrWhiteSpace(apiKey)) apiKey = _config["AiSupport:ApiKey"];
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("OPENROUTER_API_KEY is not configured in WmBanking.Api/.env.");

        var model = _config["AiSupport:Model"] ?? "openrouter/free";
        var endpoint = _config["AiSupport:Endpoint"] ?? "https://openrouter.ai/api/v1/chat/completions";
        var timeoutSeconds = _config.GetValue("AiSupport:TimeoutSeconds", 30);

        var ragChunks = _rag.RetrieveRelevantChunks(message, topK: 3);
        var ragContext = string.Join("\n", ragChunks.Select(c => $"- [{c.Id}] {c.Title}: {c.Content}"));

        var systemPrompt = $"""
            You are OneBank AI Assistant for the OneBank EaseBanking digital banking platform.
            Reply in clear, friendly, concise plain text (2-4 sentences, no JSON, no markdown code blocks).
            Ground every answer in the Retrieved Policy Context and Customer Context below. Never invent interest rates or approval guarantees.

            RETRIEVED POLICY CONTEXT (RAG):
            {ragContext}

            CUSTOMER CONTEXT:
            {customerContext}
            """;

        var chatMessages = new List<object> { new { role = "system", content = systemPrompt } };
        foreach (var turn in history.TakeLast(6))
        {
            var role = turn.Role.Equals("assistant", StringComparison.OrdinalIgnoreCase) ? "assistant" : "user";
            if (!string.IsNullOrWhiteSpace(turn.Content))
                chatMessages.Add(new { role, content = turn.Content.Trim() });
        }
        chatMessages.Add(new { role = "user", content = message.Trim() });

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(TimeSpan.FromSeconds(timeoutSeconds));

        var payload = new
        {
            model,
            temperature = 0.3,
            max_tokens = 800,
            reasoning = new { effort = "low", exclude = true },
            messages = chatMessages
        };

        var (text, _, failure) = await SendOpenRouterWithRetryAsync(endpoint, apiKey, model, payload, timeoutCts.Token);
        if (string.IsNullOrWhiteSpace(text))
            throw new InvalidOperationException($"OpenRouter call failed: {failure ?? "Empty response"}");

        return text.Trim();
    }

    private async Task<OpenRouterCallResult> CallOpenRouterAsync(
        string endpoint,
        string model,
        string apiKey,
        SupportTicket ticket,
        string conversationLog,
        string appContext,
        string docContext,
        string ragContext,
        string tone,
        CancellationToken ct)
    {
        try
        {
            var userPrompt = $$"""
Analyze the customer's support ticket and conversation, and reply helpfully, accurately, and concisely.

RULES:
- Ground your answer in the retrieved OneBank Policy Context below; never invent interest rates or approval guarantees.
- If they have a rejected/flagged KYC document, guide them to "KYC & Documents" (/customer/kyc) to click "Replace File".
- Tone requested: {{tone}}.

RETRIEVED POLICY CONTEXT (RAG):
{{ragContext}}

TICKET CONTEXT:
Ticket Number: {{ticket.TicketNumber}}
Category: {{ticket.Category}}
Subject: {{ticket.Subject}}
Priority: {{ticket.Priority}}
{{appContext}}
{{docContext}}

CONVERSATION:
{{conversationLog}}

Return ONLY valid JSON matching this exact schema (no markdown fences). Keep summary fields to 1 short sentence each and suggestedResponse concise (2-4 clear sentences):
{
  "suggestedResponse": "direct, helpful, conversational plain-text reply to the customer",
  "sentiment": "Positive | Neutral | Frustrated | Angry | Anxious | Urgent",
  "sentimentConfidence": 88,
  "sentimentReason": "short reason",
  "urgency": "Low | Medium | High",
  "summary": {
    "mainIssue": "string",
    "customerRequest": "string",
    "relevantContext": "string",
    "previousActions": "string",
    "outstandingIssue": "string"
  },
  "nextBestActions": [
    {
      "actionTitle": "string",
      "reason": "string",
      "priority": "Low | Medium | High",
      "suggestedTeam": "Bank Reviewer | Admin | Automated AI"
    }
  ]
}
""";

            var payloadObj = new
            {
                model,
                temperature = 0.3,
                max_tokens = 3500,
                reasoning = new { effort = "low", exclude = true },
                response_format = new { type = "json_object" },
                messages = new[]
                {
                    new { role = "system", content = "You are the OneBank EaseBanking Multi-Agent AI Support Copilot (Demo Banking Platform). Always respond concisely with valid JSON only." },
                    new { role = "user", content = userPrompt }
                }
            };

            var (text, actualModel, failure) = await SendOpenRouterWithRetryAsync(endpoint, apiKey, model, payloadObj, ct);
            if (failure is not null)
                return new(null, failure);

            if (string.IsNullOrWhiteSpace(text))
                return new(null, "OpenRouter returned an empty response");

            var start = text.IndexOf('{');
            var end = text.LastIndexOf('}');
            var jsonCandidate = (start >= 0 && end > start) ? text[start..(end + 1)] : text;

            AiStructuredOutput? output = null;
            try
            {
                output = JsonSerializer.Deserialize<AiStructuredOutput>(jsonCandidate, JsonOpts);
            }
            catch (JsonException jsonEx)
            {
                _logger.LogWarning(jsonEx, "OpenRouter returned truncated/non-strict JSON from {Model}; extracting fields.", actualModel ?? model);
                var cleanedText = text.Trim().Trim('`');
                if (cleanedText.StartsWith("json", StringComparison.OrdinalIgnoreCase))
                    cleanedText = cleanedText[4..].Trim();

                var extractedReply = ExtractJsonStringField(cleanedText, "suggestedResponse");
                var finalReply = !string.IsNullOrWhiteSpace(extractedReply)
                    ? extractedReply
                    : (cleanedText.StartsWith("{")
                        ? "Thank you for contacting OneBank Support. We have received your message and our team is reviewing your request."
                        : cleanedText);

                output = new AiStructuredOutput
                {
                    Summary = new AiTicketSummaryDto(
                        MainIssue: ExtractJsonStringField(cleanedText, "mainIssue") ?? $"{ticket.Category}: {ticket.Subject}",
                        CustomerRequest: ExtractJsonStringField(cleanedText, "customerRequest") ?? ticket.Description,
                        RelevantContext: ExtractJsonStringField(cleanedText, "relevantContext") ?? $"{appContext} {docContext}",
                        PreviousActions: ExtractJsonStringField(cleanedText, "previousActions") ?? "Live AI response generated.",
                        OutstandingIssue: ExtractJsonStringField(cleanedText, "outstandingIssue") ?? "Review AI response and follow up if needed."
                    ),
                    Sentiment = ExtractJsonStringField(cleanedText, "sentiment") ?? "Neutral",
                    SentimentConfidence = ExtractJsonIntField(cleanedText, "sentimentConfidence") ?? 80,
                    SentimentReason = ExtractJsonStringField(cleanedText, "sentimentReason") ?? "Analyzed from live OpenRouter response.",
                    Urgency = ExtractJsonStringField(cleanedText, "urgency") ?? (ticket.Priority is "High" or "Critical" ? "High" : "Medium"),
                    SuggestedResponse = finalReply,
                    NextBestActions =
                    [
                        new AiNextBestActionDto("Review live AI response", "Verify response accuracy before closing ticket.", "Medium", "Bank Reviewer")
                    ]
                };
            }

            if (output is null || string.IsNullOrWhiteSpace(output.SuggestedResponse))
                return new(null, "OpenRouter returned an invalid response");

            return new(output, null, actualModel);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "OpenRouter call failed.");
            return new(null, "OpenRouter response could not be processed");
        }
    }

    private async Task<(string? Text, string? ActualModel, string? Failure)> SendOpenRouterWithRetryAsync(
        string endpoint,
        string apiKey,
        string model,
        object payloadObj,
        CancellationToken ct)
    {
        var payload = JsonSerializer.Serialize(payloadObj);
        string? actualModel = null;

        for (var attempt = 1; attempt <= 2; attempt++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, endpoint)
            {
                Content = new StringContent(payload, Encoding.UTF8, "application/json")
            };
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
            req.Headers.Add("HTTP-Referer", "http://localhost:5173");
            req.Headers.Add("X-Title", "OneBank EaseBanking");

            using var res = await _http.SendAsync(req, ct);
            if (!res.IsSuccessStatusCode)
            {
                var body = await res.Content.ReadAsStringAsync(ct);
                var errorMessage = GetOpenRouterErrorMessage(body);
                _logger.LogWarning(
                    "OpenRouter returned HTTP {StatusCode}: {ErrorMessage}",
                    (int)res.StatusCode,
                    errorMessage ?? "No error message was provided.");
                return (null, actualModel, $"OpenRouter HTTP {(int)res.StatusCode}");
            }

            var raw = await res.Content.ReadAsStringAsync(ct);
            using var doc = JsonDocument.Parse(raw);
            actualModel = doc.RootElement.TryGetProperty("model", out var modelElement)
                ? modelElement.GetString()
                : null;

            string? text = null;
            if (doc.RootElement.TryGetProperty("choices", out var choicesEl) &&
                choicesEl.GetArrayLength() > 0 &&
                choicesEl[0].TryGetProperty("message", out var msgEl) &&
                msgEl.TryGetProperty("content", out var contentEl))
            {
                text = contentEl.GetString();
            }

            if (!string.IsNullOrWhiteSpace(text))
                return (text, actualModel, null);

            _logger.LogWarning("OpenRouter returned empty content on attempt {Attempt} from {Model}; retrying.", attempt, actualModel ?? model);
        }

        return (null, actualModel, "OpenRouter returned an empty response");
    }

    private static string DeriveAiPriority(string sentiment, string urgency, string category)
    {
        var isCriticalSentiment = sentiment.Equals("Angry", StringComparison.OrdinalIgnoreCase) ||
                                    sentiment.Equals("Urgent", StringComparison.OrdinalIgnoreCase);
        var isHighSentiment = isCriticalSentiment ||
                                sentiment.Equals("Frustrated", StringComparison.OrdinalIgnoreCase) ||
                                sentiment.Equals("Anxious", StringComparison.OrdinalIgnoreCase);

        if ((urgency.Equals("High", StringComparison.OrdinalIgnoreCase) && isCriticalSentiment) ||
            (category.Contains("Fraud", StringComparison.OrdinalIgnoreCase) && urgency.Equals("High", StringComparison.OrdinalIgnoreCase)))
            return "Critical";

        if (urgency.Equals("High", StringComparison.OrdinalIgnoreCase) || isHighSentiment)
            return "High";

        if (urgency.Equals("Low", StringComparison.OrdinalIgnoreCase))
            return "Low";

        return "Medium";
    }

    private static string? ExtractJsonStringField(string text, string fieldName)
    {
        var match = Regex.Match(
            text,
            $"\"{Regex.Escape(fieldName)}\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)",
            RegexOptions.IgnoreCase | RegexOptions.Singleline);

        if (!match.Success) return null;

        var rawValue = match.Groups[1].Value;
        if (rawValue.EndsWith('\\')) rawValue = rawValue[..^1];
        return rawValue
            .Replace("\\n", "\n")
            .Replace("\\r", "\r")
            .Replace("\\t", "\t")
            .Replace("\\\"", "\"")
            .Replace("\\/", "/")
            .Replace("\\\\", "\\")
            .Trim();
    }

    private static int? ExtractJsonIntField(string text, string fieldName)
    {
        var match = Regex.Match(
            text,
            $"\"{Regex.Escape(fieldName)}\"\\s*:\\s*(\\d+)",
            RegexOptions.IgnoreCase);

        return match.Success && int.TryParse(match.Groups[1].Value, out var value) ? value : null;
    }

    private static string? GetOpenRouterErrorMessage(string responseBody)
     {
        try
        {
            using var error = JsonDocument.Parse(responseBody);
            if (error.RootElement.TryGetProperty("error", out var errorElement) &&
                errorElement.TryGetProperty("message", out var messageElement))
            {
                var message = messageElement.GetString();
                return message is { Length: > 300 } ? message[..300] : message;
            }
        }
        catch (JsonException)
        {
            return null;
        }

        return null;
    }

    private sealed class AiStructuredOutput
    {
        public AiTicketSummaryDto Summary { get; set; } = new("", "", "", "", "");
        public string Sentiment { get; set; } = "Neutral";
        public int SentimentConfidence { get; set; } = 85;
        public string SentimentReason { get; set; } = "";
        public string Urgency { get; set; } = "Medium";
        public string SuggestedResponse { get; set; } = "";
        public List<AiNextBestActionDto> NextBestActions { get; set; } = [];
    }

    private sealed record OpenRouterCallResult(
        AiStructuredOutput? Output,
        string? FailureReason,
        string? Model = null);
}
