using System.Security.Cryptography;
using WmBanking.Api.Interfaces;

namespace WmBanking.Api.Services;

public sealed class LocalDocumentStorageService : IDocumentStorageService
{
    private readonly string _rootPath;
    private readonly long _maxBytes;
    private readonly HashSet<string> _allowedExtensions;

    private static readonly HashSet<string> AllowedMimeTypes = new(StringComparer.OrdinalIgnoreCase)
        { "application/pdf", "image/jpeg", "image/png" };

    public LocalDocumentStorageService(IWebHostEnvironment env, IConfiguration config)
    {
        var configuredPath = config["DocumentStorage:LocalPath"] ?? Path.Combine("App_Data", "uploads");
        _rootPath = Path.IsPathRooted(configuredPath)
            ? configuredPath
            : Path.Combine(env.ContentRootPath, configuredPath);
        Directory.CreateDirectory(_rootPath);

        var maxMb = config.GetValue<int?>("DocumentStorage:MaxFileSizeMb") ?? 5;
        _maxBytes = maxMb * 1024L * 1024L;

        var exts = config.GetSection("DocumentStorage:AllowedExtensions").Get<string[]>()
            ?? [".pdf", ".jpg", ".jpeg", ".png"];
        _allowedExtensions = new HashSet<string>(exts, StringComparer.OrdinalIgnoreCase);
    }

    public async Task<(string StorageKey, string SafeFileName, long FileSize, string ContentType, string FileHash)> SaveAsync(
        IFormFile file,
        CancellationToken ct = default)
    {
        if (file is null || file.Length == 0)
            throw new InvalidOperationException("Please select a valid file.");

        if (file.Length > _maxBytes)
            throw new InvalidOperationException($"File size must not exceed {_maxBytes / (1024 * 1024)} MB.");

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !_allowedExtensions.Contains(ext) || !AllowedMimeTypes.Contains(file.ContentType))
            throw new InvalidOperationException("Only PDF, JPG, JPEG, and PNG files are permitted.");

        // Read header bytes for magic-byte signature validation
        byte[] header = new byte[8];
        await using (var peek = file.OpenReadStream())
        {
            var read = await peek.ReadAsync(header.AsMemory(0, 8), ct);
            if (!HasValidSignature(ext, header, read))
                throw new InvalidOperationException("File content does not match its declared PDF/JPG/PNG format.");
        }

        // Compute SHA-256 hash and save with randomized key
        var storageKey = $"{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
        var fullPath = Path.Combine(_rootPath, storageKey);

        string fileHash;
        await using (var source = file.OpenReadStream())
        await using (var dest = new FileStream(fullPath, FileMode.Create))
        {
            using var sha = SHA256.Create();
            await source.CopyToAsync(dest, ct);
            dest.Position = 0;
            var hashBytes = await sha.ComputeHashAsync(dest, ct);
            fileHash = Convert.ToHexString(hashBytes);
        }

        return (storageKey, Path.GetFileName(file.FileName), file.Length, file.ContentType, fileHash);
    }

    public Task<Stream?> OpenReadAsync(string storageKey, CancellationToken ct = default)
    {
        var safeKey = Path.GetFileName(storageKey);
        var fullPath = Path.Combine(_rootPath, safeKey);
        if (!File.Exists(fullPath)) return Task.FromResult<Stream?>(null);
        Stream stream = new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.Read);
        return Task.FromResult<Stream?>(stream);
    }

    public Task DeleteAsync(string storageKey, CancellationToken ct = default)
    {
        var safeKey = Path.GetFileName(storageKey);
        var fullPath = Path.Combine(_rootPath, safeKey);
        if (File.Exists(fullPath)) File.Delete(fullPath);
        return Task.CompletedTask;
    }

    private static bool HasValidSignature(string ext, byte[] header, int bytesRead)
    {
        if (bytesRead < 4) return false;
        if (ext.Equals(".pdf", StringComparison.OrdinalIgnoreCase))
            return header[0] == 0x25 && header[1] == 0x50 && header[2] == 0x44 && header[3] == 0x46; // %PDF
        if (ext.Equals(".jpg", StringComparison.OrdinalIgnoreCase) || ext.Equals(".jpeg", StringComparison.OrdinalIgnoreCase))
            return header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF;
        if (ext.Equals(".png", StringComparison.OrdinalIgnoreCase))
            return header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47;
        return false;
    }
}
