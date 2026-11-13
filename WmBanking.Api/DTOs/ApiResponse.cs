namespace WmBanking.Api.DTOs;

/// <summary>
/// A standardized API response wrapper used across all endpoints.
/// </summary>
/// <typeparam name="T">The type of data returned in the response.</typeparam>
public class ApiResponse<T>
{
    /// <summary>
    /// Indicates whether the request was successful.
    /// </summary>
    public bool Success { get; set; }

    /// <summary>
    /// A human-readable message describing the result.
    /// </summary>
    public string Message { get; set; } = string.Empty;

    /// <summary>
    /// The response payload. Null when the request fails.
    /// </summary>
    public T? Data { get; set; }

    /// <summary>
    /// A list of error details when the request fails.
    /// </summary>
    public List<string> Errors { get; set; } = new();

    /// <summary>
    /// Creates a successful API response with the given data.
    /// </summary>
    /// <param name="data">The response payload.</param>
    /// <param name="message">An optional success message.</param>
    /// <returns>A success <see cref="ApiResponse{T}"/>.</returns>
    public static ApiResponse<T> SuccessResponse(T data, string message = "Success")
        => new() { Success = true, Data = data, Message = message };

    /// <summary>
    /// Creates a failed API response with the given message and optional error details.
    /// </summary>
    /// <param name="message">The error message.</param>
    /// <param name="errors">An optional list of detailed errors.</param>
    /// <returns>An error <see cref="ApiResponse{T}"/>.</returns>
    public static ApiResponse<T> ErrorResponse(string message, List<string>? errors = null)
        => new() { Success = false, Message = message, Errors = errors ?? new() };
}
