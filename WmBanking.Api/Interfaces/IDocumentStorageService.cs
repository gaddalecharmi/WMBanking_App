namespace WmBanking.Api.Interfaces;

/// <summary>
/// Cloud-ready abstraction for storing and retrieving private KYC documents.
/// </summary>
public interface IDocumentStorageService
{
    Task<(string StorageKey, string SafeFileName, long FileSize, string ContentType, string FileHash)> SaveAsync(
        IFormFile file,
        CancellationToken ct = default);

    Task<Stream?> OpenReadAsync(string storageKey, CancellationToken ct = default);

    Task DeleteAsync(string storageKey, CancellationToken ct = default);
}
