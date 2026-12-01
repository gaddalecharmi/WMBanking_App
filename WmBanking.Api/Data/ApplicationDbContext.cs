using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Models;

namespace WmBanking.Api.Data;

public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options) { }

    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<BankAccount> BankAccounts => Set<BankAccount>();
    public DbSet<MockTransaction> MockTransactions => Set<MockTransaction>();
    public DbSet<BankingProduct> BankingProducts => Set<BankingProduct>();
    public DbSet<ProductApplication> ProductApplications => Set<ProductApplication>();
    public DbSet<ApplicationStatusHistory> ApplicationStatusHistories => Set<ApplicationStatusHistory>();
    public DbSet<CustomerKycProfile> CustomerKycProfiles => Set<CustomerKycProfile>();
    public DbSet<SupportTicket> SupportTickets => Set<SupportTicket>();
    public DbSet<TicketMessage> TicketMessages => Set<TicketMessage>();
    public DbSet<TicketAIAnalysis> TicketAIAnalyses => Set<TicketAIAnalysis>();
    public DbSet<DigitalBankingRegistration> DigitalBankingRegistrations => Set<DigitalBankingRegistration>();
    public DbSet<MpinCredential> MpinCredentials => Set<MpinCredential>();
    public DbSet<OtpVerification> OtpVerifications => Set<OtpVerification>();
    public DbSet<AccountOpeningApplication> AccountOpeningApplications => Set<AccountOpeningApplication>();
    public DbSet<KycDocument> KycDocuments => Set<KycDocument>();
    public DbSet<VideoKycAppointment> VideoKycAppointments => Set<VideoKycAppointment>();
    public DbSet<KycVerification> KycVerifications => Set<KycVerification>();
    public DbSet<ConsentRecord> ConsentRecords => Set<ConsentRecord>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);

        b.Entity<ApplicationUser>(e =>
        {
            e.Property(u => u.FullName).IsRequired().HasMaxLength(150);
            e.Property(u => u.Role).HasMaxLength(50).HasDefaultValue("Customer");
        });

        b.Entity<Customer>(e =>
        {
            e.HasKey(c => c.CustomerId);
            e.HasIndex(c => c.ApplicationUserId).IsUnique();
        });

        b.Entity<BankAccount>(e =>
        {
            e.HasKey(a => a.AccountId);
            e.HasIndex(a => a.AccountReference).IsUnique();
            e.HasIndex(a => a.CustomerId);
            e.Property(a => a.Balance).HasPrecision(18, 2);
        });

        b.Entity<MockTransaction>(e =>
        {
            e.HasKey(t => t.TransactionId);
            e.HasIndex(t => new { t.AccountId, t.TransactionDate });
            e.Property(t => t.Amount).HasPrecision(18, 2);
            e.Property(t => t.BalanceAfter).HasPrecision(18, 2);
        });

        b.Entity<BankingProduct>(e =>
        {
            e.HasKey(p => p.ProductId);
            e.Property(p => p.MinMonthlyIncome).HasPrecision(18, 2);
        });

        b.Entity<ProductApplication>(e =>
        {
            e.HasKey(a => a.ApplicationId);
            e.HasIndex(a => a.ApplicationReference).IsUnique();
            e.HasIndex(a => new { a.CustomerId, a.Status });
            e.Property(a => a.RequestedAmount).HasPrecision(18, 2);
        });

        b.Entity<ApplicationStatusHistory>(e =>
        {
            e.HasKey(h => h.HistoryId);
            e.HasIndex(h => new { h.ApplicationId, h.ChangedAt });
        });

        b.Entity<CustomerKycProfile>(e =>
        {
            e.HasKey(k => k.KycProfileId);
            e.HasIndex(k => k.CustomerId).IsUnique();
        });

        b.Entity<SupportTicket>(e =>
        {
            e.HasKey(t => t.TicketId);
            e.HasIndex(t => t.TicketNumber).IsUnique();
            e.HasIndex(t => new { t.CustomerId, t.Status });
        });

        b.Entity<TicketMessage>(e =>
        {
            e.HasKey(m => m.MessageId);
            e.HasIndex(m => new { m.TicketId, m.SentAt });
        });

        b.Entity<TicketAIAnalysis>(e =>
        {
            e.HasKey(a => a.AnalysisId);
            e.HasIndex(a => new { a.TicketId, a.GeneratedAt });
        });

        b.Entity<DigitalBankingRegistration>(e =>
        {
            e.HasKey(r => r.RegistrationId);
            e.HasIndex(r => new { r.CustomerId, r.AccountId }).IsUnique();
        });

        b.Entity<MpinCredential>(e =>
        {
            e.HasKey(m => m.CredentialId);
            e.HasIndex(m => m.ApplicationUserId).IsUnique();
        });

        b.Entity<OtpVerification>(e =>
        {
            e.HasKey(o => o.Id);
            e.HasIndex(o => new { o.MobileNumber, o.Purpose });
        });

        b.Entity<AccountOpeningApplication>(e =>
        {
            e.HasKey(a => a.ApplicationId);
            e.HasIndex(a => a.ApplicationReference).IsUnique();
            e.HasIndex(a => a.MobileNumber);
        });

        b.Entity<KycDocument>(e =>
        {
            e.HasKey(d => d.DocumentId);
            e.HasIndex(d => d.ApplicationId);
        });

        b.Entity<VideoKycAppointment>(e =>
        {
            e.HasKey(a => a.AppointmentId);
            e.HasIndex(a => new { a.AppointmentDate, a.StartTime });
            e.HasIndex(a => a.ApplicationId);
        });

        b.Entity<KycVerification>(e =>
        {
            e.HasKey(v => v.VerificationId);
            e.HasIndex(v => v.ApplicationId);
        });

        b.Entity<ConsentRecord>(e => e.HasKey(c => c.ConsentId));

        b.Entity<Notification>(e =>
        {
            e.HasKey(n => n.NotificationId);
            e.HasIndex(n => n.UserId);
        });

        b.Entity<AuditLog>(e =>
        {
            e.HasKey(a => a.AuditId);
            e.HasIndex(a => a.Timestamp);
        });
    }
}
