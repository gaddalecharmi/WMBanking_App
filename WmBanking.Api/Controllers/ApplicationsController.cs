using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.DTOs;
using WmBanking.Api.Models;
using WmBanking.Api.Services;

namespace WmBanking.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/applications")]
public sealed class ApplicationsController(ApplicationDbContext db, ApplicationRequirementCatalog requirements) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("requirements/{productId}")]
    public ActionResult<ApiResponse<IReadOnlyList<string>>> GetRequirements(string productId) =>
        !requirements.IsSupportedProduct(productId)
            ? NotFound(ApiResponse<IReadOnlyList<string>>.ErrorResponse("Product requirements were not found."))
            : Ok(ApiResponse<IReadOnlyList<string>>.SuccessResponse(
                requirements.RequiredDocuments(productId)));

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ApplicationResponse>>>> GetMine(CancellationToken cancellationToken)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var applications = await db.BankingApplications.AsNoTracking()
            .Where(application => application.UserId == userId)
            .OrderByDescending(application => application.UpdatedAt)
            .ToListAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<ApplicationResponse>>.SuccessResponse(applications.Select(ToResponse).ToList()));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<ApplicationResponse>>> Get(Guid id, CancellationToken cancellationToken)
    {
        var application = await FindMine(id, cancellationToken);
        return application is null
            ? NotFound(ApiResponse<ApplicationResponse>.ErrorResponse("Application was not found."))
            : Ok(ApiResponse<ApplicationResponse>.SuccessResponse(ToResponse(application)));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<ApplicationResponse>>> Create(
        CreateApplicationRequest request, CancellationToken cancellationToken)
    {
        var validationErrors = ValidateIndianApplicationDetails(request.PersonalDetails);
        if (validationErrors.Count > 0)
            return BadRequest(ApiResponse<ApplicationResponse>.ErrorResponse(
                "Correct the highlighted personal details before continuing.", validationErrors));

        var application = new BankingApplication
        {
            UserId = User.FindFirstValue(ClaimTypes.NameIdentifier)!,
            ProductId = request.ProductId,
            ReferenceNumber = $"OJ-{DateTime.UtcNow:yyyyMMdd}-{Random.Shared.Next(100000, 999999)}",
            PersonalDetailsJson = JsonSerializer.Serialize(request.PersonalDetails),
            ProductSpecificDetailsJson = JsonSerializer.Serialize(request.ProductSpecificDetails),
            DeclarationsJson = JsonSerializer.Serialize(request.Declarations)
        };
        if (!requirements.IsSupportedProduct(request.ProductId))
            return BadRequest(ApiResponse<ApplicationResponse>.ErrorResponse("This product is not available for applications."));
        db.BankingApplications.Add(application);
        await db.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(Get), new { id = application.Id },
            ApiResponse<ApplicationResponse>.SuccessResponse(ToResponse(application), "Application created."));
    }

    [HttpPost("{id:guid}/submit")]
    public async Task<ActionResult<ApiResponse<ApplicationResponse>>> Submit(Guid id, CancellationToken cancellationToken)
    {
        var application = await FindMine(id, cancellationToken);
        if (application is null)
            return NotFound(ApiResponse<ApplicationResponse>.ErrorResponse("Application was not found."));
        if (application.Status != ApplicationStatus.Draft)
            return Conflict(ApiResponse<ApplicationResponse>.ErrorResponse("Only draft applications can be submitted."));

        var uploadedDocumentTypes = await db.KycDocuments
            .Where(document => document.ApplicationId == id && document.UserId == application.UserId)
            .Select(document => document.DocumentType)
            .ToListAsync(cancellationToken);
        var missingDocuments = requirements.RequiredDocuments(application.ProductId)
            .Where(required => !uploadedDocumentTypes.Any(uploaded =>
                string.Equals(uploaded, required, StringComparison.OrdinalIgnoreCase)))
            .ToList();
        if (missingDocuments.Count > 0)
            return BadRequest(ApiResponse<ApplicationResponse>.ErrorResponse(
                "Upload all mandatory documents before submitting.",
                missingDocuments.Select(document => $"Missing: {document}.").ToList()));

        application.Status = ApplicationStatus.Submitted;
        application.UpdatedAt = DateTimeOffset.UtcNow;
        db.Notifications.Add(new Notification
        {
            UserId = application.UserId,
            Title = "Application submitted",
            Message = $"Application {application.ReferenceNumber} has been submitted for review.",
            Type = "ApplicationUpdate",
            LinkUrl = $"/customer/applications/{application.Id}"
        });
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ApiResponse<ApplicationResponse>.SuccessResponse(ToResponse(application), "Application submitted."));
    }

    [HttpPost("{id:guid}/withdraw")]
    public async Task<ActionResult<ApiResponse<ApplicationResponse>>> Withdraw(Guid id, CancellationToken cancellationToken)
    {
        var application = await FindMine(id, cancellationToken);
        if (application is null)
            return NotFound(ApiResponse<ApplicationResponse>.ErrorResponse("Application was not found."));
        if (application.Status is not (ApplicationStatus.Draft or ApplicationStatus.Submitted or ApplicationStatus.UnderReview))
            return Conflict(ApiResponse<ApplicationResponse>.ErrorResponse("This application cannot be withdrawn at its current stage."));

        application.Status = ApplicationStatus.Withdrawn;
        application.UpdatedAt = DateTimeOffset.UtcNow;
        db.Notifications.Add(new Notification
        {
            UserId = application.UserId,
            Title = "Application withdrawn",
            Message = $"Application {application.ReferenceNumber} was withdrawn.",
            Type = "ApplicationUpdate"
        });
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ApiResponse<ApplicationResponse>.SuccessResponse(ToResponse(application), "Application withdrawn."));
    }

    private Task<BankingApplication?> FindMine(Guid id, CancellationToken cancellationToken) =>
        db.BankingApplications.FirstOrDefaultAsync(application =>
            application.Id == id && application.UserId == User.FindFirstValue(ClaimTypes.NameIdentifier), cancellationToken);

    private static List<string> ValidateIndianApplicationDetails(IReadOnlyDictionary<string, string> details)
    {
        var errors = new List<string>();
        if (!details.TryGetValue("pan", out var pan) || string.IsNullOrWhiteSpace(pan) || !Regex.IsMatch(pan, "^[A-Z]{5}[0-9]{4}[A-Z]$", RegexOptions.IgnoreCase))
            errors.Add("PAN must be a valid 10-character Indian PAN.");
        if (!details.TryGetValue("pincode", out var pincode) || string.IsNullOrWhiteSpace(pincode) || !Regex.IsMatch(pincode, "^[1-9][0-9]{5}$"))
            errors.Add("PIN code must be a valid six-digit Indian PIN code.");
        if (!details.TryGetValue("phoneNumber", out var phone) || string.IsNullOrWhiteSpace(phone) || !Regex.IsMatch(phone, "^[6-9][0-9]{9}$"))
            errors.Add("Mobile number must be a valid 10-digit Indian number.");
        if (!details.TryGetValue("state", out var state) || string.IsNullOrWhiteSpace(state))
            errors.Add("State or Union Territory is required.");
        if (!details.TryGetValue("city", out var city) || string.IsNullOrWhiteSpace(city))
            errors.Add("City or town is required.");
        return errors;
    }

    private static ApplicationResponse ToResponse(BankingApplication application) => new(
        application.Id, application.ReferenceNumber, application.ProductId, application.Status,
        Deserialize<Dictionary<string, string>>(application.PersonalDetailsJson),
        Deserialize<Dictionary<string, string>>(application.ProductSpecificDetailsJson),
        Deserialize<Dictionary<string, bool>>(application.DeclarationsJson),
        application.ReviewerNotes, application.DecisionReason, application.CreatedAt, application.UpdatedAt);

    private static T Deserialize<T>(string value) where T : new() =>
        JsonSerializer.Deserialize<T>(value) ?? new T();
}
