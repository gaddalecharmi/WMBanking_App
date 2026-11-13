namespace WmBanking.Api.DTOs;

public sealed class ProductDto
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required string Description { get; init; }
    public required string Category { get; init; }
    public required string[] Benefits { get; init; }
    public required string[] Eligibility { get; init; }
    public required string[] RequiredDocuments { get; init; }
    public string? InterestRate { get; init; }
    public bool IsActive { get; init; }
}
