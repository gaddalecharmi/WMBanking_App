namespace WmBanking.Api.Services;

public sealed class ApplicationRequirementCatalog(IConfiguration configuration)
{
    private readonly IReadOnlyDictionary<string, string[]> _documentsByProduct =
        configuration.GetSection("ApplicationRequirements")
            .Get<Dictionary<string, string[]>>()
        ?? throw new InvalidOperationException("ApplicationRequirements is not configured.");

    public bool IsSupportedProduct(string productId) =>
        _documentsByProduct.ContainsKey(productId);

    public IReadOnlyList<string> RequiredDocuments(string productId) =>
        _documentsByProduct.TryGetValue(productId, out var documents) ? documents : [];
}
