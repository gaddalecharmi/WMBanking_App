using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WmBanking.Api.DTOs;
using WmBanking.Api.Services;

namespace WmBanking.Api.Controllers;

[ApiController]
[Route("api/products")]
public sealed class ProductsController : ControllerBase
{
    private readonly IConfiguration _configuration;
    private readonly ApplicationRequirementCatalog _requirements;

    public ProductsController(IConfiguration configuration, ApplicationRequirementCatalog requirements)
    {
        _configuration = configuration;
        _requirements = requirements;
    }

    [AllowAnonymous]
    [HttpGet]
    public ActionResult<ApiResponse<ProductDto[]>> GetProducts()
    {
        var products = _configuration.GetSection("Products").Get<ProductDto[]>()
            ?? Array.Empty<ProductDto>();

        var activeProducts = products.Where(product => product.IsActive)
            .Select(product => new ProductDto
            {
                Id = product.Id,
                Name = product.Name,
                Description = product.Description,
                Category = product.Category,
                Benefits = product.Benefits,
                Eligibility = product.Eligibility,
                RequiredDocuments = _requirements.RequiredDocuments(product.Id).ToArray(),
                InterestRate = product.InterestRate,
                IsActive = product.IsActive
            })
            .ToArray();
        return Ok(ApiResponse<ProductDto[]>.SuccessResponse(activeProducts));
    }
}
