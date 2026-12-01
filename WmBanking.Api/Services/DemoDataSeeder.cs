using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using WmBanking.Api.Data;
using WmBanking.Api.Models;

namespace WmBanking.Api.Services;

/// <summary>
/// Seeds realistic Indian demo data for EaseBanking / OneBank:
/// staff users, existing customers with bank accounts, an MPIN-enabled customer,
/// and sample new-customer Video KYC applications.
/// </summary>
public static class DemoDataSeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        var security = scope.ServiceProvider.GetRequiredService<SecurityService>();

        if (db.Database.IsSqlServer())
        {
            await db.Database.ExecuteSqlRawAsync("""
                IF COL_LENGTH('KycDocuments', 'AiVerificationStatus') IS NULL
                    ALTER TABLE KycDocuments ADD AiVerificationStatus nvarchar(30) NULL;
                IF COL_LENGTH('KycDocuments', 'AiConfidenceScore') IS NULL
                    ALTER TABLE KycDocuments ADD AiConfidenceScore int NULL;
                IF COL_LENGTH('KycDocuments', 'AiVerificationSummary') IS NULL
                    ALTER TABLE KycDocuments ADD AiVerificationSummary nvarchar(600) NULL;
                """);
        }

        // 1. Seed Roles (All 4 Roles: Customer, KycReviewer, SupportAgent, Admin + KycAgent alias)
        string[] roles = ["Customer", "KycReviewer", "KycAgent", "SupportAgent", "Admin"];
        foreach (var role in roles)
        {
            if (!await roleManager.RoleExistsAsync(role))
                await roleManager.CreateAsync(new IdentityRole(role));
        }

        // 2. Seed Staff: KYC Reviewer, Video KYC Agent, Support Agent & Admin
        await EnsureUserAsync(userManager, "reviewer@onebank.demo", "Reviewer@123", "Neha Kapoor", "9000000003", "KycReviewer");
        await EnsureUserAsync(userManager, "agent@onebank.demo", "Agent@123", "Priya Mehta", "9000000001", "KycAgent");
        await EnsureUserAsync(userManager, "support@onebank.demo", "Support@123", "Rohan Das", "9000000004", "SupportAgent");
        await EnsureUserAsync(userManager, "admin@onebank.demo", "Admin@123", "Vikram Singh", "9000000002", "Admin");

        // 3. Seed Existing Customer 1: Rahul Sharma (9876543210)
        var rahulUser = await EnsureUserAsync(userManager, "rahul@demo.com", "Rahul@123", "Rahul Sharma", "9876543210", "Customer");
        if (!await db.Customers.AnyAsync(c => c.ApplicationUserId == rahulUser.Id))
        {
            var rahulCustomer = new Customer
            {
                ApplicationUserId = rahulUser.Id,
                FirstName = "Rahul",
                LastName = "Sharma",
                DateOfBirth = new DateTime(1995, 3, 15),
                Gender = "Male",
                Occupation = "Software Engineer",
                AddressLine1 = "12-3-456, Madhapur",
                City = "Hyderabad",
                State = "Telangana",
                PostalCode = "500081",
                Country = "India",
            };
            db.Customers.Add(rahulCustomer);
            await db.SaveChangesAsync();

            var rahulAccounts = new[]
            {
                new BankAccount
                {
                    CustomerId = rahulCustomer.CustomerId,
                    AccountReference = "OBK-SAV-4832",
                    MaskedAccountNumber = "XXXX XXXX 4832",
                    AccountType = "Savings",
                    Branch = "Hyderabad Main Branch",
                    AccountStatus = "Active",
                    DebitCardLast4 = "7891",
                    Balance = 128450.75m,
                    ActivatedAt = new DateTime(2022, 6, 10),
                },
                new BankAccount
                {
                    CustomerId = rahulCustomer.CustomerId,
                    AccountReference = "OBK-SAV-9271",
                    MaskedAccountNumber = "XXXX XXXX 9271",
                    AccountType = "Savings",
                    Branch = "Kukatpally Branch",
                    AccountStatus = "Active",
                    DebitCardLast4 = "3456",
                    Balance = 42190.00m,
                    ActivatedAt = new DateTime(2023, 1, 20),
                },
                new BankAccount
                {
                    CustomerId = rahulCustomer.CustomerId,
                    AccountReference = "OBK-CUR-1805",
                    MaskedAccountNumber = "XXXX XXXX 1805",
                    AccountType = "Current",
                    Branch = "Hyderabad Main Branch",
                    AccountStatus = "Active",
                    DebitCardLast4 = "6789",
                    Balance = 315000.00m,
                    ActivatedAt = new DateTime(2024, 4, 5),
                },
            };
            db.BankAccounts.AddRange(rahulAccounts);

            // Current account is already registered for digital banking
            db.DigitalBankingRegistrations.Add(new DigitalBankingRegistration
            {
                CustomerId = rahulCustomer.CustomerId,
                AccountId = rahulAccounts[2].AccountId,
                RegistrationStatus = "Active",
                MobileVerifiedAt = DateTime.UtcNow.AddMonths(-3),
                TermsVersion = "1.0",
                TermsAcceptedAt = DateTime.UtcNow.AddMonths(-3),
                ActivatedAt = DateTime.UtcNow.AddMonths(-3),
            });

            await db.SaveChangesAsync();
        }

        // 4. Seed Existing Customer 2: Anita Desai (9123456789)
        var anitaUser = await EnsureUserAsync(userManager, "anita@demo.com", "Anita@123", "Anita Desai", "9123456789", "Customer");
        if (!await db.Customers.AnyAsync(c => c.ApplicationUserId == anitaUser.Id))
        {
            var anitaCustomer = new Customer
            {
                ApplicationUserId = anitaUser.Id,
                FirstName = "Anita",
                LastName = "Desai",
                DateOfBirth = new DateTime(1990, 8, 22),
                Gender = "Female",
                Occupation = "Educator",
                AddressLine1 = "45, Gandhi Nagar",
                City = "Pune",
                State = "Maharashtra",
                PostalCode = "411001",
                Country = "India",
            };
            db.Customers.Add(anitaCustomer);
            await db.SaveChangesAsync();

            db.BankAccounts.Add(new BankAccount
            {
                CustomerId = anitaCustomer.CustomerId,
                AccountReference = "OBK-SAV-5567",
                MaskedAccountNumber = "XXXX XXXX 5567",
                AccountType = "Savings",
                Branch = "Pune Main Branch",
                AccountStatus = "Active",
                DebitCardLast4 = "2345",
                ActivatedAt = new DateTime(2023, 7, 15),
            });

            await db.SaveChangesAsync();
        }

        // 5. Seed Registered MPIN Customer: Kiran Verma (9988776655, MPIN: 258046)
        var kiranUser = await EnsureUserAsync(userManager, "kiran@demo.com", "Kiran@123", "Kiran Verma", "9988776655", "Customer");
        if (!await db.Customers.AnyAsync(c => c.ApplicationUserId == kiranUser.Id))
        {
            var kiranCustomer = new Customer
            {
                ApplicationUserId = kiranUser.Id,
                FirstName = "Kiran",
                LastName = "Verma",
                DateOfBirth = new DateTime(1992, 11, 5),
                Gender = "Male",
                Occupation = "Product Designer",
                AddressLine1 = "88, 4th Block Koramangala",
                City = "Bengaluru",
                State = "Karnataka",
                PostalCode = "560034",
                Country = "India",
            };
            db.Customers.Add(kiranCustomer);
            await db.SaveChangesAsync();

            var kiranAccount = new BankAccount
            {
                CustomerId = kiranCustomer.CustomerId,
                AccountReference = "OBK-SAV-6140",
                MaskedAccountNumber = "XXXX XXXX 6140",
                AccountType = "Savings",
                Branch = "Bengaluru Koramangala Branch",
                AccountStatus = "Active",
                DebitCardLast4 = "4321",
                Balance = 84320.50m,
                ActivatedAt = DateTime.UtcNow.AddMonths(-6),
            };
            db.BankAccounts.Add(kiranAccount);

            db.DigitalBankingRegistrations.Add(new DigitalBankingRegistration
            {
                CustomerId = kiranCustomer.CustomerId,
                AccountId = kiranAccount.AccountId,
                RegistrationStatus = "Active",
                MobileVerifiedAt = DateTime.UtcNow.AddMonths(-6),
                TermsVersion = "1.0",
                TermsAcceptedAt = DateTime.UtcNow.AddMonths(-6),
                ActivatedAt = DateTime.UtcNow.AddMonths(-6),
            });

            db.MpinCredentials.Add(new MpinCredential
            {
                ApplicationUserId = kiranUser.Id,
                MpinHash = security.HashSecret("258046"),
                IsActive = true,
            });

            db.Notifications.Add(new Notification
            {
                CustomerId = kiranCustomer.CustomerId,
                UserId = kiranUser.Id,
                Title = "Digital Banking Active",
                Message = "Your OneBank Savings account XXXX XXXX 6140 is active on EaseBanking.",
                NotificationType = "Welcome",
            });

            await db.SaveChangesAsync();
        }

        // 6. Seed Sample New-Customer Onboarding Applications & Video KYC Appointments
        if (!await db.AccountOpeningApplications.AnyAsync())
        {
            var snehaUser = await EnsureUserAsync(userManager, "sneha@demo.com", "Sneha@123", "Sneha Reddy", "9765432109", "Customer");
            var snehaCustomer = new Customer
            {
                ApplicationUserId = snehaUser.Id,
                FirstName = "Sneha",
                LastName = "Reddy",
                DateOfBirth = new DateTime(1997, 5, 18),
                Gender = "Female",
                Occupation = "Data Analyst",
                AddressLine1 = "22, Jubilee Hills Road No. 36",
                City = "Hyderabad",
                State = "Telangana",
                PostalCode = "500033",
                Country = "India",
            };
            db.Customers.Add(snehaCustomer);

            var arjunUser = await EnsureUserAsync(userManager, "arjun@demo.com", "Arjun@123", "Arjun Nair", "9654321098", "Customer");
            var arjunCustomer = new Customer
            {
                ApplicationUserId = arjunUser.Id,
                FirstName = "Arjun",
                LastName = "Nair",
                DateOfBirth = new DateTime(1994, 9, 12),
                Gender = "Male",
                Occupation = "Architect",
                AddressLine1 = "14, Marine Drive",
                City = "Kochi",
                State = "Kerala",
                PostalCode = "682031",
                Country = "India",
            };
            db.Customers.Add(arjunCustomer);
            await db.SaveChangesAsync();

            var app1 = new AccountOpeningApplication
            {
                ApplicationReference = "OBK-2026-000101",
                CustomerId = snehaCustomer.CustomerId,
                MobileNumber = "9765432109",
                AccountType = "Savings",
                ApplicationStatus = "AppointmentScheduled",
                PersonalDetailsJson = JsonSerializer.Serialize(new
                {
                    firstName = "Sneha",
                    lastName = "Reddy",
                    dateOfBirth = "1997-05-18",
                    gender = "Female",
                    email = "sneha@demo.com",
                    occupation = "Data Analyst",
                    addressLine1 = "22, Jubilee Hills Road No. 36",
                    city = "Hyderabad",
                    state = "Telangana",
                    postalCode = "500033",
                    country = "India"
                }),
                KycDetailsJson = JsonSerializer.Serialize(new
                {
                    panNumber = "ABCDE1234F",
                    identityDocType = "Passport",
                    identityDocNumber = "P9876543",
                    addressProofType = "Utility Bill",
                    addressProofNumber = "ELEC-992011"
                }),
                SubmittedAt = DateTime.UtcNow.AddHours(-6),
            };

            var app2 = new AccountOpeningApplication
            {
                ApplicationReference = "OBK-2026-000102",
                CustomerId = arjunCustomer.CustomerId,
                MobileNumber = "9654321098",
                AccountType = "Savings",
                ApplicationStatus = "VideoKycPending",
                PersonalDetailsJson = JsonSerializer.Serialize(new
                {
                    firstName = "Arjun",
                    lastName = "Nair",
                    dateOfBirth = "1994-09-12",
                    gender = "Male",
                    email = "arjun@demo.com",
                    occupation = "Architect",
                    addressLine1 = "14, Marine Drive",
                    city = "Kochi",
                    state = "Kerala",
                    postalCode = "682031",
                    country = "India"
                }),
                KycDetailsJson = JsonSerializer.Serialize(new
                {
                    panNumber = "FGHIJ5678K",
                    identityDocType = "Driving License",
                    identityDocNumber = "KL07-20201234",
                    addressProofType = "Bank Statement",
                    addressProofNumber = "STMT-441209"
                }),
                SubmittedAt = DateTime.UtcNow.AddDays(-1),
            };

            db.AccountOpeningApplications.AddRange(app1, app2);
            await db.SaveChangesAsync();

            db.KycDocuments.AddRange(
                new KycDocument { ApplicationId = app1.ApplicationId, DocumentType = "PAN Card", FileName = "sneha_pan_demo.pdf", FileSize = 245760, MimeType = "application/pdf", StorageKey = "demo/sneha_pan_demo.pdf", VerificationStatus = "Uploaded" },
                new KycDocument { ApplicationId = app1.ApplicationId, DocumentType = "Identity Proof", FileName = "sneha_passport_demo.pdf", FileSize = 412000, MimeType = "application/pdf", StorageKey = "demo/sneha_passport_demo.pdf", VerificationStatus = "Uploaded" },
                new KycDocument { ApplicationId = app2.ApplicationId, DocumentType = "PAN Card", FileName = "arjun_pan_demo.pdf", FileSize = 198400, MimeType = "application/pdf", StorageKey = "demo/arjun_pan_demo.pdf", VerificationStatus = "UnderReview" },
                new KycDocument { ApplicationId = app2.ApplicationId, DocumentType = "Identity Proof", FileName = "arjun_dl_demo.jpg", FileSize = 310200, MimeType = "image/jpeg", StorageKey = "demo/arjun_dl_demo.jpg", VerificationStatus = "UnderReview" }
            );

            var todayIst = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("India Standard Time")).Date;
            db.VideoKycAppointments.AddRange(
                new VideoKycAppointment
                {
                    ApplicationId = app1.ApplicationId,
                    AppointmentDate = todayIst.AddDays(1),
                    StartTime = "10:30",
                    EndTime = "11:00",
                    TimeZone = "Asia/Kolkata",
                    AppointmentStatus = "Scheduled",
                },
                new VideoKycAppointment
                {
                    ApplicationId = app2.ApplicationId,
                    AppointmentDate = todayIst,
                    StartTime = "15:00",
                    EndTime = "15:30",
                    TimeZone = "Asia/Kolkata",
                    AppointmentStatus = "Scheduled",
                }
            );

            db.Notifications.Add(new Notification
            {
                CustomerId = snehaCustomer.CustomerId,
                UserId = snehaUser.Id,
                Title = "Video KYC Appointment Scheduled",
                Message = $"Your Video KYC for application {app1.ApplicationReference} is scheduled for tomorrow at 10:30 AM IST.",
                NotificationType = "Appointment",
            });

            await db.SaveChangesAsync();
        }

        // 7. Backfill demo balances & seed MockTransactions if missing
        var seededBalances = new Dictionary<string, decimal>
        {
            ["OBK-SAV-4832"] = 128450.75m,
            ["OBK-SAV-9271"] = 42190.00m,
            ["OBK-CUR-1805"] = 315000.00m,
            ["OBK-SAV-5567"] = 67800.25m,
            ["OBK-SAV-6140"] = 84320.50m,
        };

        var allAccounts = await db.BankAccounts.ToListAsync();
        foreach (var acct in allAccounts)
        {
            if (acct.Balance == 0m && seededBalances.TryGetValue(acct.AccountReference, out var bal))
            {
                acct.Balance = bal;
            }
        }
        await db.SaveChangesAsync();

        if (!await db.MockTransactions.AnyAsync() && allAccounts.Count > 0)
        {
            foreach (var acct in allAccounts)
            {
                var b = acct.Balance;
                db.MockTransactions.AddRange(
                    new MockTransaction
                    {
                        AccountId = acct.AccountId,
                        Description = "Salary / Monthly Credit (Demo)",
                        TransactionType = "Credit",
                        Amount = 45000.00m,
                        BalanceAfter = b,
                        ReferenceNumber = $"TXN-{acct.AccountReference[^4..]}-001",
                        TransactionDate = DateTime.UtcNow.AddDays(-2),
                    },
                    new MockTransaction
                    {
                        AccountId = acct.AccountId,
                        Description = "Electricity Bill Payment (Demo)",
                        TransactionType = "Debit",
                        Amount = 2450.00m,
                        BalanceAfter = Math.Max(0, b - 45000.00m),
                        ReferenceNumber = $"TXN-{acct.AccountReference[^4..]}-002",
                        TransactionDate = DateTime.UtcNow.AddDays(-5),
                    },
                    new MockTransaction
                    {
                        AccountId = acct.AccountId,
                        Description = "UPI Merchant Payment (Demo)",
                        TransactionType = "Debit",
                        Amount = 1280.50m,
                        BalanceAfter = Math.Max(0, b - 42550.00m),
                        ReferenceNumber = $"TXN-{acct.AccountReference[^4..]}-003",
                        TransactionDate = DateTime.UtcNow.AddDays(-9),
                    }
                );
            }
            await db.SaveChangesAsync();
        }

        // 8. Seed Banking Products (Personal Loan, Credit Card, Fixed Deposit, Recurring Deposit)
        if (!await db.BankingProducts.AnyAsync())
        {
            db.BankingProducts.AddRange(
                new BankingProduct
                {
                    ProductId = "personal-loan",
                    Name = "OneBank Instant Personal Loan",
                    Category = "Loans",
                    Description = "Unsecured personal financing for medical needs, weddings, travel, or home renovation with transparent tracking.",
                    SimulatedRateLabel = "From 10.75% p.a. (Simulated Demo Rate)",
                    AmountRangeLabel = "₹50,000 – ₹25,00,000",
                    TenureLabel = "12 – 60 Months",
                    MinMonthlyIncome = 25000m,
                    MinAge = 21,
                    MaxAge = 60,
                    BenefitsJson = JsonSerializer.Serialize(new[]
                    {
                        "Zero collateral or guarantor required (Demo)",
                        "Flexible repayment tenure from 12 to 60 months",
                        "Simulated processing fee: Up to 1.50%",
                        "Real-time application & KYC status tracking"
                    }),
                    EligibilityJson = JsonSerializer.Serialize(new[]
                    {
                        "Indian resident aged 21 to 60 years",
                        "Salaried or self-employed with minimum ₹25,000 monthly income",
                        "Valid PAN & Address Proof (OVD)",
                        "Subject to demo eligibility & KYC verification"
                    }),
                    RequiredDocumentsJson = JsonSerializer.Serialize(new[]
                    {
                        "PAN Card",
                        "Identity Proof (Passport / Voter ID / Driving License)",
                        "Address Proof (Utility Bill / Bank Statement)",
                        "Latest 3 Months Salary Slips or ITR (Simulated)"
                    }),
                    VariantsJson = "[]"
                },
                new BankingProduct
                {
                    ProductId = "credit-card",
                    Name = "OneBank Credit Cards",
                    Category = "Cards",
                    Description = "Choose from OneBank Classic, Rewards, or Travel cards designed for everyday UPI/card spends and lifestyle perks.",
                    SimulatedRateLabel = "Simulated APR 36% p.a. | ₹0 – ₹1,499 Annual Fee",
                    AmountRangeLabel = "Demo Limit ₹25,000 – ₹5,00,000",
                    TenureLabel = "Revolving Monthly Billing",
                    MinMonthlyIncome = 20000m,
                    MinAge = 21,
                    MaxAge = 65,
                    BenefitsJson = JsonSerializer.Serialize(new[]
                    {
                        "Contactless tap-and-pay & online OTP security",
                        "Reward points on dining, groceries & utility bills (Demo)",
                        "Complimentary domestic lounge access on Travel tier (Demo)",
                        "Instant digital application progress tracking"
                    }),
                    EligibilityJson = JsonSerializer.Serialize(new[]
                    {
                        "Indian resident aged 21 to 65 years",
                        "Minimum monthly income ₹20,000 (Classic) / ₹45,000 (Travel)",
                        "Valid PAN & Proof of Address"
                    }),
                    RequiredDocumentsJson = JsonSerializer.Serialize(new[]
                    {
                        "PAN Card",
                        "Identity Proof",
                        "Address Proof",
                        "Income Proof (Salary Slip / Bank Statement)"
                    }),
                    VariantsJson = JsonSerializer.Serialize(new[]
                    {
                        new { id = "classic", name = "OneBank Classic", fee = "₹0 Lifetime Free (Simulated)", perk = "1% cashback on utility & grocery spends" },
                        new { id = "rewards", name = "OneBank Rewards", fee = "₹499/yr (Simulated)", perk = "5X reward points on dining & shopping" },
                        new { id = "travel", name = "OneBank Travel", fee = "₹1,499/yr (Simulated)", perk = "4 complimentary airport lounge visits/yr" }
                    })
                },
                new BankingProduct
                {
                    ProductId = "fixed-deposit",
                    Name = "OneBank Fixed Deposit (FD)",
                    Category = "Deposits",
                    Description = "Lock in a lump-sum deposit for guaranteed fictional demo returns with flexible tenures.",
                    SimulatedRateLabel = "6.85% – 7.40% p.a. (Simulated | +0.50% Senior Citizen)",
                    AmountRangeLabel = "₹10,000 – ₹1,00,00,000",
                    TenureLabel = "7 Days – 10 Years",
                    MinMonthlyIncome = 0m,
                    MinAge = 18,
                    MaxAge = 100,
                    BenefitsJson = JsonSerializer.Serialize(new[]
                    {
                        "Predictable simulated maturity returns",
                        "Additional +0.50% p.a. demo rate for senior citizens",
                        "Monthly, quarterly, or at-maturity payout options",
                        "Nominee facility supported"
                    }),
                    EligibilityJson = JsonSerializer.Serialize(new[]
                    {
                        "Individual Indian resident aged 18 years or above",
                        "Existing OneBank Savings Account or completed KYC"
                    }),
                    RequiredDocumentsJson = JsonSerializer.Serialize(new[]
                    {
                        "PAN Card (Mandatory for deposits above ₹50,000)",
                        "Identity & Address Proof (if KYC not already verified)"
                    }),
                    VariantsJson = "[]"
                },
                new BankingProduct
                {
                    ProductId = "recurring-deposit",
                    Name = "OneBank Recurring Deposit (RD)",
                    Category = "Deposits",
                    Description = "Build disciplined monthly savings starting at ₹1,000/month with simulated compounding returns.",
                    SimulatedRateLabel = "6.75% – 7.10% p.a. (Simulated Demo Rate)",
                    AmountRangeLabel = "₹1,000 – ₹1,00,000 / month",
                    TenureLabel = "6 – 120 Months",
                    MinMonthlyIncome = 0m,
                    MinAge = 18,
                    MaxAge = 100,
                    BenefitsJson = JsonSerializer.Serialize(new[]
                    {
                        "Start saving with just ₹1,000 per month",
                        "Flexible tenure from 6 months to 10 years",
                        "Ideal for planned short- and medium-term goals"
                    }),
                    EligibilityJson = JsonSerializer.Serialize(new[]
                    {
                        "Individual Indian resident aged 18 years or above",
                        "Active KYC profile"
                    }),
                    RequiredDocumentsJson = JsonSerializer.Serialize(new[]
                    {
                        "PAN Card",
                        "Identity & Address Proof (if KYC not already verified)"
                    }),
                    VariantsJson = "[]"
                }
            );
            await db.SaveChangesAsync();
        }

        // 9. Seed Sample Product Applications, Status History & KYC Documents for Kiran Verma
        var kiranCust = await db.Customers.FirstOrDefaultAsync(c => c.ApplicationUserId == kiranUser.Id);
        if (kiranCust is not null && !await db.ProductApplications.AnyAsync())
        {
            var loanApp = new ProductApplication
            {
                ApplicationReference = "OB-PL-2026-10482",
                CustomerId = kiranCust.CustomerId,
                ProductId = "personal-loan",
                ProductName = "OneBank Instant Personal Loan",
                Status = "UnderReview",
                RequestedAmount = 500000m,
                TenureMonths = 36,
                DetailsJson = JsonSerializer.Serialize(new
                {
                    employmentType = "Salaried",
                    employer = "TechNova India Pvt Ltd",
                    monthlyIncome = 85000,
                    existingEmi = 5000,
                    purpose = "Home Renovation"
                }),
                SubmittedAt = DateTime.UtcNow.AddDays(-2),
                LastUpdatedAt = DateTime.UtcNow.AddHours(-8),
            };

            var cardApp = new ProductApplication
            {
                ApplicationReference = "OB-CC-2026-10483",
                CustomerId = kiranCust.CustomerId,
                ProductId = "credit-card",
                ProductName = "OneBank Credit Cards",
                VariantName = "OneBank Rewards",
                Status = "DocumentsRequired",
                RequestedAmount = 150000m,
                StaffMessage = "Please upload a clearer copy of your Address Proof (Utility Bill or Bank Statement).",
                DetailsJson = JsonSerializer.Serialize(new
                {
                    variant = "OneBank Rewards",
                    employmentType = "Salaried",
                    monthlyIncome = 85000
                }),
                SubmittedAt = DateTime.UtcNow.AddDays(-4),
                LastUpdatedAt = DateTime.UtcNow.AddDays(-1),
            };

            var fdApp = new ProductApplication
            {
                ApplicationReference = "OB-FD-2026-10484",
                CustomerId = kiranCust.CustomerId,
                ProductId = "fixed-deposit",
                ProductName = "OneBank Fixed Deposit (FD)",
                Status = "Draft",
                RequestedAmount = 150000m,
                TenureMonths = 24,
                DetailsJson = JsonSerializer.Serialize(new
                {
                    payoutType = "At Maturity",
                    nomineeName = "Meera Verma",
                    nomineeRelation = "Spouse"
                }),
                LastUpdatedAt = DateTime.UtcNow.AddHours(-3),
            };

            db.ProductApplications.AddRange(loanApp, cardApp, fdApp);
            await db.SaveChangesAsync();

            db.ApplicationStatusHistories.AddRange(
                new ApplicationStatusHistory
                {
                    ApplicationId = loanApp.ApplicationId,
                    PreviousStatus = "Draft",
                    NewStatus = "Submitted",
                    ChangedByName = "Kiran Verma",
                    Reason = "Customer submitted Personal Loan application",
                    CustomerMessage = "Your Personal Loan application has been received.",
                    ChangedAt = DateTime.UtcNow.AddDays(-2),
                },
                new ApplicationStatusHistory
                {
                    ApplicationId = loanApp.ApplicationId,
                    PreviousStatus = "Submitted",
                    NewStatus = "UnderReview",
                    ChangedByName = "Priya Mehta (KYC Reviewer)",
                    Reason = "Initial eligibility check passed; assigned for underwriting review",
                    CustomerMessage = "We are reviewing your loan application and income details.",
                    ChangedAt = DateTime.UtcNow.AddHours(-8),
                },
                new ApplicationStatusHistory
                {
                    ApplicationId = cardApp.ApplicationId,
                    PreviousStatus = "Draft",
                    NewStatus = "Submitted",
                    ChangedByName = "Kiran Verma",
                    Reason = "Customer submitted Credit Card application",
                    ChangedAt = DateTime.UtcNow.AddDays(-4),
                },
                new ApplicationStatusHistory
                {
                    ApplicationId = cardApp.ApplicationId,
                    PreviousStatus = "Submitted",
                    NewStatus = "DocumentsRequired",
                    ChangedByName = "Priya Mehta (KYC Reviewer)",
                    Reason = "Address proof image was blurry",
                    CustomerMessage = "Please re-upload a clear copy of your Address Proof.",
                    ChangedAt = DateTime.UtcNow.AddDays(-1),
                }
            );

            db.KycDocuments.AddRange(
                new KycDocument
                {
                    CustomerId = kiranCust.CustomerId,
                    ProductApplicationId = loanApp.ApplicationId,
                    DocumentType = "PAN Card",
                    DocumentNumber = "ABCDV1234K",
                    FileName = "kiran_pan_demo.pdf",
                    FileSize = 184320,
                    MimeType = "application/pdf",
                    StorageKey = "demo/kiran_pan_demo.pdf",
                    VerificationStatus = "Verified",
                    ReviewedAt = DateTime.UtcNow.AddDays(-1),
                },
                new KycDocument
                {
                    CustomerId = kiranCust.CustomerId,
                    ProductApplicationId = cardApp.ApplicationId,
                    DocumentType = "Address Proof",
                    DocumentNumber = "BILL-88412",
                    FileName = "kiran_utility_blurry.jpg",
                    FileSize = 95400,
                    MimeType = "image/jpeg",
                    StorageKey = "demo/kiran_utility_blurry.jpg",
                    VerificationStatus = "Rejected",
                    RejectionReason = "Document text is blurred; please upload a clear PDF or photo.",
                    ReviewedAt = DateTime.UtcNow.AddDays(-1),
                }
            );

            db.CustomerKycProfiles.Add(new CustomerKycProfile
            {
                CustomerId = kiranCust.CustomerId,
                KycStatus = "ActionRequired",
                KycDataJson = JsonSerializer.Serialize(new
                {
                    prefix = "Mr",
                    firstName = "Kiran",
                    lastName = "Verma",
                    dateOfBirth = "1992-11-05",
                    gender = "Male",
                    maritalStatus = "Married",
                    relationType = "Father",
                    relationName = "Suresh Verma",
                    nationality = "In-Indian",
                    occupationType = "S-Service (Private Sector)",
                    monthlyIncome = "85000",
                    sourceOfIncome = new[] { "Salary" },
                    category = "General",
                    education = "Graduate",
                    pepStatus = "None",
                    taxResidentIndiaOnly = "Yes",
                    panNumber = "ABCDV1234K",
                    ovdType = "Passport",
                    ovdNumber = "M1234567",
                    addressLine1 = "88, 4th Block Koramangala",
                    city = "Bengaluru",
                    district = "Bengaluru Urban",
                    state = "Karnataka",
                    pinCode = "560034"
                })
            });

            await db.SaveChangesAsync();
        }

        // 10. Seed Sample Support Tickets for Kiran Verma
        if (kiranCust is not null && !await db.SupportTickets.AnyAsync())
        {
            var cardAppRef = await db.ProductApplications
                .FirstOrDefaultAsync(a => a.ApplicationReference == "OB-CC-2026-10483");
            var loanAppRef = await db.ProductApplications
                .FirstOrDefaultAsync(a => a.ApplicationReference == "OB-PL-2026-10482");

            var t1 = new SupportTicket
            {
                TicketNumber = "OB-SUP-2026-00641",
                CustomerId = kiranCust.CustomerId,
                UserId = kiranUser.Id,
                Subject = "Credit Card application showing Documents Required",
                Category = "KYC/Documents",
                Description = "Hi team, my OneBank Rewards Credit Card application OB-CC-2026-10483 is stuck on Documents Required. I am worried about the delay — please tell me which document needs replacement.",
                Priority = "High",
                Status = "Open",
                RelatedApplicationId = cardAppRef?.ApplicationId,
                CreatedAt = DateTime.UtcNow.AddHours(-5),
                UpdatedAt = DateTime.UtcNow.AddHours(-5),
            };

            var t2 = new SupportTicket
            {
                TicketNumber = "OB-SUP-2026-00642",
                CustomerId = kiranCust.CustomerId,
                UserId = kiranUser.Id,
                Subject = "Personal Loan status update request",
                Category = "Application Status",
                Description = "Hello, I submitted my Personal Loan application OB-PL-2026-10482 two days ago and it is still Under Review. Could you confirm if anything else is needed from my side?",
                Priority = "Medium",
                Status = "Open",
                RelatedApplicationId = loanAppRef?.ApplicationId,
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                UpdatedAt = DateTime.UtcNow.AddDays(-1),
            };

            db.SupportTickets.AddRange(t1, t2);
            await db.SaveChangesAsync();

            db.TicketMessages.AddRange(
                new TicketMessage
                {
                    TicketId = t1.TicketId,
                    SenderUserId = kiranUser.Id,
                    SenderName = "Kiran Verma",
                    SenderRole = "Customer",
                    Message = t1.Description,
                    SentAt = t1.CreatedAt,
                },
                new TicketMessage
                {
                    TicketId = t2.TicketId,
                    SenderUserId = kiranUser.Id,
                    SenderName = "Kiran Verma",
                    SenderRole = "Customer",
                    Message = t2.Description,
                    SentAt = t2.CreatedAt,
                }
            );
            await db.SaveChangesAsync();
        }
    }

    private static async Task<ApplicationUser> EnsureUserAsync(
        UserManager<ApplicationUser> userManager,
        string email,
        string password,
        string fullName,
        string phoneNumber,
        string role)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            user = new ApplicationUser
            {
                UserName = email,
                Email = email,
                FullName = fullName,
                PhoneNumber = phoneNumber,
                Role = role,
                EmailConfirmed = true,
            };
            var result = await userManager.CreateAsync(user, password);
            if (!result.Succeeded)
            {
                throw new InvalidOperationException(
                    $"Failed to seed user {email}: {string.Join("; ", result.Errors.Select(e => e.Description))}");
            }
        }

        if (!await userManager.IsInRoleAsync(user, role))
        {
            await userManager.AddToRoleAsync(user, role);
        }

        return user;
    }
}
