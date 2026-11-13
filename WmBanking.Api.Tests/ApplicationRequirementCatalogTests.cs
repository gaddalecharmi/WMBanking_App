using Microsoft.Extensions.Configuration;
using WmBanking.Api.Services;
using Xunit;

namespace WmBanking.Api.Tests;

public sealed class ApplicationRequirementCatalogTests
{
    private static ApplicationRequirementCatalog CreateCatalog() =>
        new(new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ApplicationRequirements:everyday-banking:0"] = "Proof of identity",
                ["ApplicationRequirements:everyday-banking:1"] = "Proof of address",
                ["ApplicationRequirements:personal-loan:0"] = "Proof of identity",
                ["ApplicationRequirements:personal-loan:1"] = "Proof of address",
                ["ApplicationRequirements:personal-loan:2"] = "Proof of income",
                ["ApplicationRequirements:personal-loan:3"] = "Bank statements"
            })
            .Build());

    [Fact]
    public void ReturnsConfiguredDocumentsForProduct()
    {
        var catalog = CreateCatalog();

        var documents = catalog.RequiredDocuments("personal-loan");

        Assert.Equal(
            ["Proof of identity", "Proof of address", "Proof of income", "Bank statements"],
            documents);
    }

    [Fact]
    public void UnknownProductIsNotSupported()
    {
        var catalog = CreateCatalog();

        Assert.False(catalog.IsSupportedProduct("unknown-product"));
        Assert.Empty(catalog.RequiredDocuments("unknown-product"));
    }
}
