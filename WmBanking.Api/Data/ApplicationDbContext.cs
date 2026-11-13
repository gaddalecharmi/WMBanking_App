using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Models;

namespace WmBanking.Api.Data;

/// <summary>
/// The Entity Framework Core database context for the OneJourney Banking application.
/// Extends IdentityDbContext to provide ASP.NET Core Identity support.
/// </summary>
public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
{
    /// <summary>
    /// Initializes a new instance of <see cref="ApplicationDbContext"/>.
    /// </summary>
    /// <param name="options">The database context options.</param>
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<BankingApplication> BankingApplications => Set<BankingApplication>();
    public DbSet<KycDocument> KycDocuments => Set<KycDocument>();
    public DbSet<SupportTicket> SupportTickets => Set<SupportTicket>();
    public DbSet<TicketMessage> TicketMessages => Set<TicketMessage>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<CallbackRequest> CallbackRequests => Set<CallbackRequest>();

    /// <summary>
    /// Configures the entity model and Identity table mappings.
    /// </summary>
    /// <param name="builder">The model builder instance.</param>
    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // Customize Identity table names to use a "Banking" schema feel
        builder.Entity<ApplicationUser>(entity =>
        {
            entity.Property(u => u.FullName).IsRequired().HasMaxLength(150);
            entity.Property(u => u.Role).HasMaxLength(50).HasDefaultValue("Customer");
            entity.Property(u => u.CreatedAt).HasDefaultValueSql("GETUTCDATE()");
            entity.Property(u => u.IsActive).HasDefaultValue(true);
        });

        builder.Entity<BankingApplication>(entity =>
        {
            entity.HasKey(application => application.Id);
            entity.HasIndex(application => application.ReferenceNumber).IsUnique();
            entity.Property(application => application.Status).HasConversion<string>().HasMaxLength(40);
        });
        builder.Entity<KycDocument>(entity =>
        {
            entity.HasKey(document => document.Id);
            entity.Property(document => document.Status).HasConversion<string>().HasMaxLength(40);
            entity.HasIndex(document => new { document.ApplicationId, document.UserId });
        });
        builder.Entity<SupportTicket>(entity =>
        {
            entity.HasKey(ticket => ticket.Id);
            entity.HasIndex(ticket => ticket.TicketNumber).IsUnique();
            entity.Property(ticket => ticket.Category).IsRequired().HasMaxLength(100);
            entity.Property(ticket => ticket.Status).HasConversion<string>().HasMaxLength(40);
            entity.Property(ticket => ticket.Priority).HasConversion<string>().HasMaxLength(20);
            entity.HasMany(ticket => ticket.Messages).WithOne().HasForeignKey(message => message.TicketId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<TicketMessage>(entity => entity.HasKey(message => message.Id));
        builder.Entity<Notification>(entity =>
        {
            entity.HasKey(notification => notification.Id);
            entity.HasIndex(notification => new { notification.UserId, notification.IsRead });
        });
        builder.Entity<CallbackRequest>(entity =>
        {
            entity.HasKey(callback => callback.Id);
            entity.Property(callback => callback.Status).HasConversion<string>().HasMaxLength(30);
            entity.Property(callback => callback.PhoneNumber).IsRequired().HasMaxLength(20);
            entity.Property(callback => callback.Topic).IsRequired().HasMaxLength(200);
            entity.HasIndex(callback => new { callback.Status, callback.PreferredAt });
        });
    }
}
