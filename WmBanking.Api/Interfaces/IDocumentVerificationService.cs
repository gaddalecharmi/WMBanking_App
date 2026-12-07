namespace WmBanking.Api.Interfaces;

public record DocumentVerificationResult(
    string AiStatus,
    int ConfidenceScore,
    string Summary);

public interface IDocumentVerificationService
{
    Task<DocumentVerificationResult> VerifyDocumentAsync(
        string documentType,
        string? documentNumber,
        DateTime? expiryDate,
        string storageKey,
        string fileName,
        string mimeType,
        long fileSize,
        string? expectedHolderName = null,
        CancellationToken ct = default);
}

