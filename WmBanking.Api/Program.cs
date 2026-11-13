using Microsoft.AspNetCore.Identity;
using System.Text.Json.Serialization;
using Serilog;
using WmBanking.Api.Extensions;
using WmBanking.Api.Middleware;
using WmBanking.Api.Models;

// ----- Configure Serilog early -----
Log.Logger = new LoggerConfiguration()
    .MinimumLevel.Debug()
    .WriteTo.Console()
    .WriteTo.File("Logs/log-.txt", rollingInterval: RollingInterval.Day)
    .Enrich.FromLogContext()
    .CreateLogger();

try
{
    Log.Information("Starting OneJourney Banking API...");

    var builder = WebApplication.CreateBuilder(args);

    // Use Serilog as the logging provider
    builder.Host.UseSerilog();

    // ----- Register services via extension methods -----
    builder.Services.AddApplicationServices(builder.Configuration);
    builder.Services.AddSwaggerServices();
    builder.Services.AddControllers()
        .AddJsonOptions(options =>
            options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
    builder.Services.AddEndpointsApiExplorer();

    var allowedOrigins = builder.Configuration
        .GetSection("Cors:AllowedOrigins")
        .Get<string[]>()
        ?? throw new InvalidOperationException("Cors:AllowedOrigins is not configured.");

    builder.Services.AddCors(options =>
    {
        options.AddPolicy("ConfiguredOrigins", policy =>
        {
            policy.WithOrigins(allowedOrigins)
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        });
    });

    var app = builder.Build();

    // ----- Seed default roles on startup -----
    using (var scope = app.Services.CreateScope())
    {
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        var roles = app.Configuration
            .GetSection("Identity:SeedRoles")
            .Get<string[]>()
            ?? throw new InvalidOperationException("Identity:SeedRoles is not configured.");

        foreach (var role in roles)
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                await roleManager.CreateAsync(new IdentityRole(role));
                Log.Information("Seeded role: {Role}", role);
            }
        }

        var seedUsers = app.Configuration.GetSection("Identity:SeedUsers")
            .Get<List<SeedUserConfiguration>>() ?? [];
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        foreach (var seedUser in seedUsers)
        {
            if (string.IsNullOrWhiteSpace(seedUser.Email) ||
                string.IsNullOrWhiteSpace(seedUser.Password) ||
                !roles.Contains(seedUser.Role, StringComparer.OrdinalIgnoreCase))
                throw new InvalidOperationException("Each Identity:SeedUsers entry requires a valid email, password, and configured role.");

            var user = await userManager.FindByEmailAsync(seedUser.Email);
            if (user is null)
            {
                user = new ApplicationUser
                {
                    UserName = seedUser.Email,
                    Email = seedUser.Email,
                    FullName = string.IsNullOrWhiteSpace(seedUser.FullName) ? seedUser.Email : seedUser.FullName,
                    Role = seedUser.Role
                };
                var result = await userManager.CreateAsync(user, seedUser.Password);
                if (!result.Succeeded)
                    throw new InvalidOperationException(
                        $"Could not seed {seedUser.Role} user: {string.Join("; ", result.Errors.Select(error => error.Description))}");
            }

            if (!await userManager.IsInRoleAsync(user, seedUser.Role))
            {
                var roleResult = await userManager.AddToRoleAsync(user, seedUser.Role);
                if (!roleResult.Succeeded)
                    throw new InvalidOperationException(
                        $"Could not assign {seedUser.Role} role to {seedUser.Email}.");
            }
        }
    }

    // ----- Configure the HTTP request pipeline -----
    if (app.Environment.IsDevelopment())
    {
        app.UseSwagger();
        app.UseSwaggerUI(options =>
        {
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "OneJourney Banking API v1");
        });
    }

    app.UseMiddleware<ExceptionHandlingMiddleware>();

    app.UseHttpsRedirection();
    app.UseCors("ConfiguredOrigins");
    app.UseAuthentication();
    app.UseAuthorization();

    app.MapControllers();

    app.Run();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Application terminated unexpectedly");
}
finally
{
    Log.CloseAndFlush();
}
