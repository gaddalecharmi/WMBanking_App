namespace WmBanking.Api.DTOs;

/// <summary>Generic API response wrapper.</summary>
public class ApiResponse<T>
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public T? Data { get; set; }
    public List<string> Errors { get; set; } = [];

    public static ApiResponse<T> Ok(T data, string message = "Success")
        => new() { Success = true, Data = data, Message = message };

    public static ApiResponse<T> Fail(string message, List<string>? errors = null)
        => new() { Success = false, Message = message, Errors = errors ?? [] };
}

// === Auth DTOs ===
public record MobileStartRequest(string MobileNumber);
public record OtpVerifyRequest(string MobileNumber, string Otp, string Purpose);
public record MpinSetRequest(string Mpin, string ConfirmMpin);
public record MpinLoginRequest(string MobileNumber, string Mpin);

// === Existing Customer DTOs ===
public record AccountDiscoveryResponse(
    string CustomerName,
    List<DiscoveredAccount> Accounts
);

public record DiscoveredAccount(
    string AccountId,
    string MaskedAccountNumber,
    string AccountType,
    string Branch,
    bool IsAlreadyRegistered
);

public record AccountVerifyRequest(string AccountId, string DebitCardLast4);

public record DigitalBankingActivateRequest(
    string AccountId,
    string Mpin,
    string ConfirmMpin,
    bool AcceptTerms,
    string TermsVersion
);

// === New Customer Onboarding DTOs ===
public record PersonalDetailsDto(
    string FirstName,
    string? MiddleName,
    string LastName,
    string DateOfBirth,
    string? Gender,
    string Email,
    string? FathersName,
    string? Occupation,
    string AddressLine1,
    string? AddressLine2,
    string City,
    string State,
    string PostalCode,
    string Country
);

public record KycDetailsDto(
    string? PanNumber,
    string IdentityDocType,
    string IdentityDocNumber,
    string AddressProofType,
    string? AddressProofNumber
);

public record AppointmentSlot(
    string Date,
    string StartTime,
    string EndTime,
    bool IsAvailable
);

public record BookAppointmentRequest(string Date, string StartTime, string EndTime);

public record ApplicationStatusResponse(
    string ApplicationReference,
    string Status,
    string StatusLabel,
    string? NextAction,
    List<TimelineEntry> Timeline
);

public record TimelineEntry(
    string Step,
    string Label,
    string Status, // completed, current, pending
    string? CompletedAt,
    string? Description
);

// === Login response ===
public record LoginResponse(string Token, UserInfo User);
public record UserInfo(string Id, string FullName, string Email, string Role, string? MobileNumber);

