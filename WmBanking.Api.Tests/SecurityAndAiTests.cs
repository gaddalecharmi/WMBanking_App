using System.Text;
using System.Diagnostics;
using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using WmBanking.Api.Data;
using WmBanking.Api.Models;
using WmBanking.Api.Services;

namespace WmBanking.Api.Tests;

public class SecurityAndAiTests
{
    private static ApplicationDbContext CreateInMemoryDb()
    {
        var opts = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new ApplicationDbContext(opts);
    }

    private static IConfiguration CreateConfig(string? apiKey = null, int timeoutSeconds = 30)
    {
        var dict = new Dictionary<string, string?>
        {
            ["JwtSettings:SecretKey"] = "Test-Super-Secret-Key-At-Least-32-Characters!",
            ["JwtSettings:Issuer"] = "EaseBanking",
            ["JwtSettings:Audience"] = "EaseBankingClients",
            ["DocumentStorage:LocalPath"] = Path.Combine(Path.GetTempPath(), "obk_test_uploads"),
            ["DocumentStorage:MaxFileSizeMb"] = "5",
            ["AiSupport:Provider"] = "OpenRouter",
            ["AiSupport:Model"] = "openrouter/free",
            ["AiSupport:Endpoint"] = "https://openrouter.ai/api/v1/chat/completions",
            ["AiSupport:TimeoutSeconds"] = timeoutSeconds.ToString(),
            ["OPENROUTER_API_KEY"] = apiKey ?? ""
        };
        return new ConfigurationBuilder().AddInMemoryCollection(dict).Build();
    }

    [Fact]
    public void MpinHashing_And_WeakMpinValidation_WorkCorrectly()
    {
        using var db = CreateInMemoryDb();
        var sec = new SecurityService(CreateConfig(), db);

        Assert.False(sec.IsValidMpin("123456", out _));
        Assert.False(sec.IsValidMpin("000000", out _));
        Assert.False(sec.IsValidMpin("12ab56", out _));
        Assert.True(sec.IsValidMpin("258046", out _));

        var hash = sec.HashSecret("258046");
        Assert.NotEqual("258046", hash);
        Assert.True(sec.VerifySecret("258046", hash));
        Assert.False(sec.VerifySecret("999999", hash));
    }

    [Fact]
    public void Masking_Helpers_ProtectSensitiveIdentifiers()
    {
        Assert.Equal("XXXXXX3210", SecurityService.MaskMobile("9876543210"));
        Assert.Equal("ABCDE****F", SecurityService.MaskPan("ABCDE1234F"));
    }

    [Fact]
    public async Task DocumentStorage_RejectsSpoofedPdf_And_AcceptsValidPdf()
    {
        var env = new FakeWebHostEnv();
        var storage = new LocalDocumentStorageService(env, CreateConfig());

        // Spoofed .txt masquerading as .pdf
        var fakeBytes = Encoding.UTF8.GetBytes("Not a real PDF file");
        var fakeFile = new FormFile(new MemoryStream(fakeBytes), 0, fakeBytes.Length, "file", "fake.pdf")
        {
            Headers = new HeaderDictionary(),
            ContentType = "application/pdf"
        };

        await Assert.ThrowsAsync<InvalidOperationException>(() => storage.SaveAsync(fakeFile));

        // Valid %PDF header
        var validBytes = Encoding.UTF8.GetBytes("%PDF-1.4\n%Valid test PDF content");
        var validFile = new FormFile(new MemoryStream(validBytes), 0, validBytes.Length, "file", "valid.pdf")
        {
            Headers = new HeaderDictionary(),
            ContentType = "application/pdf"
        };

        var saved = await storage.SaveAsync(validFile);
        Assert.EndsWith(".pdf", saved.StorageKey);
        Assert.False(string.IsNullOrWhiteSpace(saved.FileHash));

        await storage.DeleteAsync(saved.StorageKey);
    }

    [Fact]
    public async Task MultiAgentAiService_ThrowsExplicitError_WhenApiKeyMissing()
    {
        using var db = CreateInMemoryDb();
        var ai = new AISupportService(db, CreateConfig(), new HttpClient(), NullLogger<AISupportService>.Instance);

        var ticket = new SupportTicket
        {
            TicketNumber = "OB-SUP-2026-00999",
            Subject = "I want to open a salary account",
            Category = "Account",
            Description = "Please tell me how to open a salary account",
            Priority = "Medium",
        };
        db.SupportTickets.Add(ticket);
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            ai.AnalyzeTicketAsync(ticket, [], null, [], "Professional", "TEST-AGENT"));
    }

    [Fact]
    public async Task MultiAgentAiService_UsesLocalFallbackWhenOpenRouterExceedsTimeout()
    {
        using var db = CreateInMemoryDb();
        var handler = new SlowOpenRouterHandler();
        var ai = new AISupportService(
            db,
            CreateConfig("test-api-key", timeoutSeconds: 1),
            new HttpClient(handler),
            NullLogger<AISupportService>.Instance);

        var ticket = new SupportTicket
        {
            TicketNumber = "OB-SUP-2026-01000",
            Subject = "Test timeout",
            Category = "General",
            Description = "Please help",
            Priority = "Medium",
        };
        db.SupportTickets.Add(ticket);
        await db.SaveChangesAsync();

        var stopwatch = Stopwatch.StartNew();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            ai.AnalyzeTicketAsync(ticket, [], null, [], "Professional", "TEST-AGENT"));

        Assert.Equal(1, handler.CallCount);
        Assert.True(stopwatch.Elapsed < TimeSpan.FromSeconds(3));
    }

    [Fact]
    public async Task MultiAgentAiService_ReportsOpenRouterHttpFailure()
    {
        using var db = CreateInMemoryDb();
        var handler = new UnavailableOpenRouterHandler();
        var ai = new AISupportService(
            db,
            CreateConfig("test-api-key"),
            new HttpClient(handler),
            NullLogger<AISupportService>.Instance);

        var ticket = new SupportTicket
        {
            TicketNumber = "OB-SUP-2026-01001",
            Subject = "Test provider failure",
            Category = "General",
            Description = "Please help",
            Priority = "Medium",
        };
        db.SupportTickets.Add(ticket);
        await db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            ai.AnalyzeTicketAsync(ticket, [], null, [], "Professional", "TEST-AGENT"));

        Assert.Equal(1, handler.CallCount);
        Assert.Contains("OpenRouter HTTP 503", ex.Message);
    }

    [Fact]
    public async Task MultiAgentAiService_SendsOpenRouterChatCompletionWithBearerKey()
    {
        using var db = CreateInMemoryDb();
        var handler = new SuccessfulOpenRouterHandler();
        var ai = new AISupportService(
            db,
            CreateConfig("test-api-key"),
            new HttpClient(handler),
            NullLogger<AISupportService>.Instance);

        var ticket = new SupportTicket
        {
            TicketNumber = "OB-SUP-2026-01002",
            Subject = "Test OpenRouter request",
            Category = "General",
            Description = "Please help",
            Priority = "Medium",
        };
        db.SupportTickets.Add(ticket);
        await db.SaveChangesAsync();

        var result = await ai.AnalyzeTicketAsync(ticket, [], null, [], "Professional", "TEST-AGENT");

        Assert.Equal("Bearer", handler.Authorization?.Scheme);
        Assert.Equal("test-api-key", handler.Authorization?.Parameter);
        Assert.Equal("openrouter/free", handler.Model);
        Assert.True(handler.JsonModeEnabled);
        Assert.Equal("OpenRouter (test/free-model)", result.ProviderMode);
        Assert.Contains("Here is a helpful answer.", result.SuggestedResponse);
    }

    private sealed class FakeWebHostEnv : IWebHostEnvironment
    {
        public string ApplicationName { get; set; } = "WmBanking.Api";
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string WebRootPath { get; set; } = "";
        public string EnvironmentName { get; set; } = "Development";
        public string ContentRootPath { get; set; } = Path.GetTempPath();
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class SlowOpenRouterHandler : HttpMessageHandler
    {
        private int _callCount;

        public int CallCount => _callCount;

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            Interlocked.Increment(ref _callCount);
            await Task.Delay(Timeout.InfiniteTimeSpan, cancellationToken);
            throw new InvalidOperationException("The delay should end only by cancellation.");
        }
    }

    private sealed class UnavailableOpenRouterHandler : HttpMessageHandler
    {
        private int _callCount;

        public int CallCount => _callCount;

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            Interlocked.Increment(ref _callCount);
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable)
            {
                Content = new StringContent("{}")
            });
        }
    }

    private sealed class SuccessfulOpenRouterHandler : HttpMessageHandler
    {
        public System.Net.Http.Headers.AuthenticationHeaderValue? Authorization { get; private set; }
        public string? Model { get; private set; }
        public bool JsonModeEnabled { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            Authorization = request.Headers.Authorization;
            using var payload = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(cancellationToken));
            Model = payload.RootElement.GetProperty("model").GetString();
            JsonModeEnabled = payload.RootElement
                .GetProperty("response_format")
                .GetProperty("type")
                .GetString() == "json_object";

            var aiResponse = JsonSerializer.Serialize(new
            {
                summary = new
                {
                    mainIssue = "General question",
                    customerRequest = "Please help",
                    relevantContext = "None",
                    previousActions = "None",
                    outstandingIssue = "None"
                },
                sentiment = "Neutral",
                sentimentConfidence = 90,
                sentimentReason = "General inquiry",
                urgency = "Low",
                suggestedResponse = "Here is a helpful answer.",
                nextBestActions = Array.Empty<object>()
            });
            var responseBody = JsonSerializer.Serialize(new
            {
                model = "test/free-model",
                choices = new[]
                {
                    new { message = new { content = aiResponse } }
                }
            });

            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(responseBody)
            };
        }
    }
}

