using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Models;

namespace WmBanking.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/applications/{applicationId:guid}/documents")]
public sealed class DocumentsController(ApplicationDbContext db, IWebHostEnvironment environment) : ControllerBase
{
    private static readonly string[] AllowedContentTypes = ["application/pdf", "image/jpeg", "image/png"];
    private const long MaxFileSize = 10 * 1024 * 1024;

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<DocumentResponse>>>> Get(
        Guid applicationId, CancellationToken cancellationToken)
    {
        if (!await OwnsApplication(applicationId, cancellationToken))
            return NotFound(ApiResponse<IReadOnlyList<DocumentResponse>>.ErrorResponse("Application was not found."));
        var documents = await db.KycDocuments.AsNoTracking()
            .Where(document => document.ApplicationId == applicationId && document.UserId == UserId)
            .OrderByDescending(document => document.UploadedAt)
            .Select(document => ToResponse(document))
            .ToListAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<DocumentResponse>>.SuccessResponse(documents));
    }

    [HttpPost]
    [RequestSizeLimit(MaxFileSize)]
    public async Task<ActionResult<ApiResponse<DocumentResponse>>> Upload(
        Guid applicationId, [FromForm] string documentType, IFormFile? file, CancellationToken cancellationToken)
    {
        if (!await OwnsApplication(applicationId, cancellationToken))
            return NotFound(ApiResponse<DocumentResponse>.ErrorResponse("Application was not found."));
        if (string.IsNullOrWhiteSpace(documentType) || documentType.Length > 100)
            return BadRequest(ApiResponse<DocumentResponse>.ErrorResponse("Document type is required and must be at most 100 characters."));
        if (file is null || file.Length == 0 || file.Length > MaxFileSize || !AllowedContentTypes.Contains(file.ContentType, StringComparer.OrdinalIgnoreCase))
            return BadRequest(ApiResponse<DocumentResponse>.ErrorResponse("Upload a PDF, JPG, or PNG file up to 10 MB."));

        var uploadDirectory = Path.Combine(environment.ContentRootPath, "App_Data", "uploads");
        Directory.CreateDirectory(uploadDirectory);
        var storedFileName = $"{Guid.NewGuid():N}{Path.GetExtension(file.FileName)}";
        await using var stream = System.IO.File.Create(Path.Combine(uploadDirectory, storedFileName));
        await file.CopyToAsync(stream, cancellationToken);

        var document = new KycDocument
        {
            ApplicationId = applicationId, UserId = UserId, DocumentType = documentType.Trim(),
            FileName = Path.GetFileName(file.FileName), StoredFileName = storedFileName,
            ContentType = file.ContentType, FileSize = file.Length
        };
        db.KycDocuments.Add(document);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ApiResponse<DocumentResponse>.SuccessResponse(ToResponse(document), "Document uploaded."));
    }

    [HttpGet("{id:guid}/download")]
    public async Task<IActionResult> Download(Guid applicationId, Guid id, CancellationToken cancellationToken)
    {
        var document = await db.KycDocuments.AsNoTracking().FirstOrDefaultAsync(document =>
            document.Id == id && document.ApplicationId == applicationId && document.UserId == UserId, cancellationToken);
        if (document is null) return NotFound();
        var path = Path.Combine(environment.ContentRootPath, "App_Data", "uploads", document.StoredFileName);
        if (!System.IO.File.Exists(path)) return NotFound();
        return PhysicalFile(path, document.ContentType, document.FileName);
    }

    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;
    private Task<bool> OwnsApplication(Guid id, CancellationToken cancellationToken) =>
        db.BankingApplications.AnyAsync(application => application.Id == id && application.UserId == UserId, cancellationToken);
    private static DocumentResponse ToResponse(KycDocument document) => new(
        document.Id, document.ApplicationId, document.DocumentType, document.FileName, document.FileSize,
        document.ContentType, document.Status, document.UploadedAt, document.VerifiedAt, document.RejectionReason);
}
