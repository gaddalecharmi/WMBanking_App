IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [AccountOpeningApplications] (
        [ApplicationId] uniqueidentifier NOT NULL,
        [ApplicationReference] nvarchar(20) NOT NULL,
        [CustomerId] uniqueidentifier NULL,
        [MobileNumber] nvarchar(15) NOT NULL,
        [AccountType] nvarchar(50) NOT NULL,
        [ApplicationStatus] nvarchar(40) NOT NULL,
        [PersonalDetailsJson] nvarchar(max) NULL,
        [KycDetailsJson] nvarchar(max) NULL,
        [SubmittedAt] datetime2 NULL,
        [LastUpdatedAt] datetime2 NOT NULL,
        [ApprovedAt] datetime2 NULL,
        [RejectedAt] datetime2 NULL,
        [RejectionReason] nvarchar(500) NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_AccountOpeningApplications] PRIMARY KEY ([ApplicationId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [AspNetRoles] (
        [Id] nvarchar(450) NOT NULL,
        [Name] nvarchar(256) NULL,
        [NormalizedName] nvarchar(256) NULL,
        [ConcurrencyStamp] nvarchar(max) NULL,
        CONSTRAINT [PK_AspNetRoles] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [AspNetUsers] (
        [Id] nvarchar(450) NOT NULL,
        [FullName] nvarchar(150) NOT NULL,
        [Role] nvarchar(50) NOT NULL DEFAULT N'Customer',
        [CreatedAt] datetime2 NOT NULL,
        [IsActive] bit NOT NULL,
        [UserName] nvarchar(256) NULL,
        [NormalizedUserName] nvarchar(256) NULL,
        [Email] nvarchar(256) NULL,
        [NormalizedEmail] nvarchar(256) NULL,
        [EmailConfirmed] bit NOT NULL,
        [PasswordHash] nvarchar(max) NULL,
        [SecurityStamp] nvarchar(max) NULL,
        [ConcurrencyStamp] nvarchar(max) NULL,
        [PhoneNumber] nvarchar(max) NULL,
        [PhoneNumberConfirmed] bit NOT NULL,
        [TwoFactorEnabled] bit NOT NULL,
        [LockoutEnd] datetimeoffset NULL,
        [LockoutEnabled] bit NOT NULL,
        [AccessFailedCount] int NOT NULL,
        CONSTRAINT [PK_AspNetUsers] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [AuditLogs] (
        [AuditId] uniqueidentifier NOT NULL,
        [ActorUserId] nvarchar(max) NULL,
        [Action] nvarchar(100) NOT NULL,
        [EntityType] nvarchar(100) NULL,
        [EntityId] nvarchar(100) NULL,
        [Timestamp] datetime2 NOT NULL,
        [Metadata] nvarchar(2000) NULL,
        CONSTRAINT [PK_AuditLogs] PRIMARY KEY ([AuditId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [BankAccounts] (
        [AccountId] uniqueidentifier NOT NULL,
        [CustomerId] uniqueidentifier NOT NULL,
        [AccountReference] nvarchar(30) NOT NULL,
        [MaskedAccountNumber] nvarchar(30) NOT NULL,
        [AccountType] nvarchar(50) NOT NULL,
        [Branch] nvarchar(200) NOT NULL,
        [AccountStatus] nvarchar(30) NOT NULL,
        [DebitCardLast4] nvarchar(4) NULL,
        [CreatedAt] datetime2 NOT NULL,
        [ActivatedAt] datetime2 NULL,
        CONSTRAINT [PK_BankAccounts] PRIMARY KEY ([AccountId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [ConsentRecords] (
        [ConsentId] uniqueidentifier NOT NULL,
        [CustomerId] uniqueidentifier NULL,
        [ApplicationId] uniqueidentifier NULL,
        [ConsentType] nvarchar(50) NOT NULL,
        [TermsVersion] nvarchar(20) NULL,
        [Accepted] bit NOT NULL,
        [AcceptedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_ConsentRecords] PRIMARY KEY ([ConsentId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [Customers] (
        [CustomerId] uniqueidentifier NOT NULL,
        [ApplicationUserId] nvarchar(450) NOT NULL,
        [FirstName] nvarchar(100) NOT NULL,
        [MiddleName] nvarchar(100) NULL,
        [LastName] nvarchar(100) NOT NULL,
        [DateOfBirth] datetime2 NULL,
        [Gender] nvarchar(20) NULL,
        [Occupation] nvarchar(200) NULL,
        [AddressLine1] nvarchar(500) NULL,
        [AddressLine2] nvarchar(500) NULL,
        [City] nvarchar(100) NULL,
        [State] nvarchar(100) NULL,
        [PostalCode] nvarchar(10) NULL,
        [Country] nvarchar(50) NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_Customers] PRIMARY KEY ([CustomerId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [DigitalBankingRegistrations] (
        [RegistrationId] uniqueidentifier NOT NULL,
        [CustomerId] uniqueidentifier NOT NULL,
        [AccountId] uniqueidentifier NOT NULL,
        [RegistrationStatus] nvarchar(30) NOT NULL,
        [MobileVerifiedAt] datetime2 NULL,
        [TermsVersion] nvarchar(20) NULL,
        [TermsAcceptedAt] datetime2 NULL,
        [CreatedAt] datetime2 NOT NULL,
        [ActivatedAt] datetime2 NULL,
        CONSTRAINT [PK_DigitalBankingRegistrations] PRIMARY KEY ([RegistrationId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [KycDocuments] (
        [DocumentId] uniqueidentifier NOT NULL,
        [ApplicationId] uniqueidentifier NOT NULL,
        [DocumentType] nvarchar(50) NOT NULL,
        [StorageKey] nvarchar(500) NOT NULL,
        [FileName] nvarchar(255) NOT NULL,
        [FileSize] bigint NOT NULL,
        [MimeType] nvarchar(100) NOT NULL,
        [VerificationStatus] nvarchar(30) NOT NULL,
        [RejectionReason] nvarchar(500) NULL,
        [UploadedAt] datetime2 NOT NULL,
        [ReviewedAt] datetime2 NULL,
        CONSTRAINT [PK_KycDocuments] PRIMARY KEY ([DocumentId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [KycVerifications] (
        [VerificationId] uniqueidentifier NOT NULL,
        [ApplicationId] uniqueidentifier NOT NULL,
        [AgentId] nvarchar(max) NULL,
        [VerificationStatus] nvarchar(30) NOT NULL,
        [ChecklistDataJson] nvarchar(max) NULL,
        [Comments] nvarchar(1000) NULL,
        [CompletedAt] datetime2 NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_KycVerifications] PRIMARY KEY ([VerificationId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [MpinCredentials] (
        [CredentialId] uniqueidentifier NOT NULL,
        [ApplicationUserId] nvarchar(450) NOT NULL,
        [MpinHash] nvarchar(max) NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [LastChangedAt] datetime2 NULL,
        [IsActive] bit NOT NULL,
        [FailedAttempts] int NOT NULL,
        [LockedUntil] datetime2 NULL,
        CONSTRAINT [PK_MpinCredentials] PRIMARY KEY ([CredentialId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [Notifications] (
        [NotificationId] uniqueidentifier NOT NULL,
        [CustomerId] uniqueidentifier NULL,
        [UserId] nvarchar(450) NULL,
        [Title] nvarchar(200) NOT NULL,
        [Message] nvarchar(1000) NOT NULL,
        [NotificationType] nvarchar(50) NOT NULL,
        [ReadAt] datetime2 NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_Notifications] PRIMARY KEY ([NotificationId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [OtpVerifications] (
        [Id] uniqueidentifier NOT NULL,
        [MobileNumber] nvarchar(15) NOT NULL,
        [OtpHash] nvarchar(max) NOT NULL,
        [Purpose] nvarchar(50) NOT NULL,
        [ExpiresAt] datetime2 NOT NULL,
        [Attempts] int NOT NULL,
        [MaxAttempts] int NOT NULL,
        [VerifiedAt] datetime2 NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_OtpVerifications] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [VideoKycAppointments] (
        [AppointmentId] uniqueidentifier NOT NULL,
        [ApplicationId] uniqueidentifier NOT NULL,
        [AgentId] nvarchar(max) NULL,
        [AppointmentDate] datetime2 NOT NULL,
        [StartTime] nvarchar(10) NOT NULL,
        [EndTime] nvarchar(10) NOT NULL,
        [TimeZone] nvarchar(50) NOT NULL,
        [AppointmentStatus] nvarchar(30) NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_VideoKycAppointments] PRIMARY KEY ([AppointmentId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [AspNetRoleClaims] (
        [Id] int NOT NULL IDENTITY,
        [RoleId] nvarchar(450) NOT NULL,
        [ClaimType] nvarchar(max) NULL,
        [ClaimValue] nvarchar(max) NULL,
        CONSTRAINT [PK_AspNetRoleClaims] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_AspNetRoleClaims_AspNetRoles_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [AspNetUserClaims] (
        [Id] int NOT NULL IDENTITY,
        [UserId] nvarchar(450) NOT NULL,
        [ClaimType] nvarchar(max) NULL,
        [ClaimValue] nvarchar(max) NULL,
        CONSTRAINT [PK_AspNetUserClaims] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_AspNetUserClaims_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [AspNetUserLogins] (
        [LoginProvider] nvarchar(450) NOT NULL,
        [ProviderKey] nvarchar(450) NOT NULL,
        [ProviderDisplayName] nvarchar(max) NULL,
        [UserId] nvarchar(450) NOT NULL,
        CONSTRAINT [PK_AspNetUserLogins] PRIMARY KEY ([LoginProvider], [ProviderKey]),
        CONSTRAINT [FK_AspNetUserLogins_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [AspNetUserRoles] (
        [UserId] nvarchar(450) NOT NULL,
        [RoleId] nvarchar(450) NOT NULL,
        CONSTRAINT [PK_AspNetUserRoles] PRIMARY KEY ([UserId], [RoleId]),
        CONSTRAINT [FK_AspNetUserRoles_AspNetRoles_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE,
        CONSTRAINT [FK_AspNetUserRoles_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE TABLE [AspNetUserTokens] (
        [UserId] nvarchar(450) NOT NULL,
        [LoginProvider] nvarchar(450) NOT NULL,
        [Name] nvarchar(450) NOT NULL,
        [Value] nvarchar(max) NULL,
        CONSTRAINT [PK_AspNetUserTokens] PRIMARY KEY ([UserId], [LoginProvider], [Name]),
        CONSTRAINT [FK_AspNetUserTokens_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE UNIQUE INDEX [IX_AccountOpeningApplications_ApplicationReference] ON [AccountOpeningApplications] ([ApplicationReference]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_AccountOpeningApplications_MobileNumber] ON [AccountOpeningApplications] ([MobileNumber]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_AspNetRoleClaims_RoleId] ON [AspNetRoleClaims] ([RoleId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [RoleNameIndex] ON [AspNetRoles] ([NormalizedName]) WHERE [NormalizedName] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_AspNetUserClaims_UserId] ON [AspNetUserClaims] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_AspNetUserLogins_UserId] ON [AspNetUserLogins] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_AspNetUserRoles_RoleId] ON [AspNetUserRoles] ([RoleId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [EmailIndex] ON [AspNetUsers] ([NormalizedEmail]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [UserNameIndex] ON [AspNetUsers] ([NormalizedUserName]) WHERE [NormalizedUserName] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_AuditLogs_Timestamp] ON [AuditLogs] ([Timestamp]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE UNIQUE INDEX [IX_BankAccounts_AccountReference] ON [BankAccounts] ([AccountReference]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_BankAccounts_CustomerId] ON [BankAccounts] ([CustomerId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Customers_ApplicationUserId] ON [Customers] ([ApplicationUserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE UNIQUE INDEX [IX_DigitalBankingRegistrations_CustomerId_AccountId] ON [DigitalBankingRegistrations] ([CustomerId], [AccountId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_KycDocuments_ApplicationId] ON [KycDocuments] ([ApplicationId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_KycVerifications_ApplicationId] ON [KycVerifications] ([ApplicationId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE UNIQUE INDEX [IX_MpinCredentials_ApplicationUserId] ON [MpinCredentials] ([ApplicationUserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_Notifications_UserId] ON [Notifications] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_OtpVerifications_MobileNumber_Purpose] ON [OtpVerifications] ([MobileNumber], [Purpose]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_VideoKycAppointments_ApplicationId] ON [VideoKycAppointments] ([ApplicationId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    CREATE INDEX [IX_VideoKycAppointments_AppointmentDate_StartTime] ON [VideoKycAppointments] ([AppointmentDate], [StartTime]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130194907_InitialEaseBanking'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261130194907_InitialEaseBanking', N'10.0.15');
END;

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130202911_AddAccountBalanceAndTransactions'
)
BEGIN
    ALTER TABLE [BankAccounts] ADD [Balance] decimal(18,2) NOT NULL DEFAULT 0.0;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130202911_AddAccountBalanceAndTransactions'
)
BEGIN
    CREATE TABLE [MockTransactions] (
        [TransactionId] uniqueidentifier NOT NULL,
        [AccountId] uniqueidentifier NOT NULL,
        [Description] nvarchar(200) NOT NULL,
        [TransactionType] nvarchar(20) NOT NULL,
        [Amount] decimal(18,2) NOT NULL,
        [BalanceAfter] decimal(18,2) NOT NULL,
        [ReferenceNumber] nvarchar(50) NOT NULL,
        [TransactionDate] datetime2 NOT NULL,
        CONSTRAINT [PK_MockTransactions] PRIMARY KEY ([TransactionId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130202911_AddAccountBalanceAndTransactions'
)
BEGIN
    CREATE INDEX [IX_MockTransactions_AccountId_TransactionDate] ON [MockTransactions] ([AccountId], [TransactionDate]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130202911_AddAccountBalanceAndTransactions'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261130202911_AddAccountBalanceAndTransactions', N'10.0.15');
END;

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    DECLARE @var nvarchar(max);
    SELECT @var = QUOTENAME([d].[name])
    FROM [sys].[default_constraints] [d]
    INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
    WHERE ([d].[parent_object_id] = OBJECT_ID(N'[KycDocuments]') AND [c].[name] = N'ApplicationId');
    IF @var IS NOT NULL EXEC(N'ALTER TABLE [KycDocuments] DROP CONSTRAINT ' + @var + ';');
    ALTER TABLE [KycDocuments] ALTER COLUMN [ApplicationId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    ALTER TABLE [KycDocuments] ADD [CustomerId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    ALTER TABLE [KycDocuments] ADD [DocumentNumber] nvarchar(100) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    ALTER TABLE [KycDocuments] ADD [ExpiryDate] datetime2 NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    ALTER TABLE [KycDocuments] ADD [IssueDate] datetime2 NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    ALTER TABLE [KycDocuments] ADD [ProductApplicationId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    ALTER TABLE [KycDocuments] ADD [ReviewedByUserId] nvarchar(max) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    CREATE TABLE [ApplicationStatusHistories] (
        [HistoryId] uniqueidentifier NOT NULL,
        [ApplicationId] uniqueidentifier NOT NULL,
        [PreviousStatus] nvarchar(40) NULL,
        [NewStatus] nvarchar(40) NOT NULL,
        [ChangedByUserId] nvarchar(max) NULL,
        [ChangedByName] nvarchar(150) NOT NULL,
        [Reason] nvarchar(500) NULL,
        [CustomerMessage] nvarchar(500) NULL,
        [ChangedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_ApplicationStatusHistories] PRIMARY KEY ([HistoryId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    CREATE TABLE [BankingProducts] (
        [ProductId] nvarchar(50) NOT NULL,
        [Name] nvarchar(120) NOT NULL,
        [Category] nvarchar(50) NOT NULL,
        [Description] nvarchar(500) NOT NULL,
        [SimulatedRateLabel] nvarchar(120) NOT NULL,
        [AmountRangeLabel] nvarchar(120) NOT NULL,
        [TenureLabel] nvarchar(120) NOT NULL,
        [BenefitsJson] nvarchar(max) NOT NULL,
        [EligibilityJson] nvarchar(max) NOT NULL,
        [RequiredDocumentsJson] nvarchar(max) NOT NULL,
        [VariantsJson] nvarchar(max) NOT NULL,
        [MinMonthlyIncome] decimal(18,2) NOT NULL,
        [MinAge] int NOT NULL,
        [MaxAge] int NOT NULL,
        [IsActive] bit NOT NULL,
        CONSTRAINT [PK_BankingProducts] PRIMARY KEY ([ProductId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    CREATE TABLE [CustomerKycProfiles] (
        [KycProfileId] uniqueidentifier NOT NULL,
        [CustomerId] uniqueidentifier NOT NULL,
        [KycDataJson] nvarchar(max) NOT NULL,
        [KycStatus] nvarchar(30) NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_CustomerKycProfiles] PRIMARY KEY ([KycProfileId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    CREATE TABLE [ProductApplications] (
        [ApplicationId] uniqueidentifier NOT NULL,
        [ApplicationReference] nvarchar(30) NOT NULL,
        [CustomerId] uniqueidentifier NOT NULL,
        [ProductId] nvarchar(50) NOT NULL,
        [ProductName] nvarchar(120) NOT NULL,
        [Status] nvarchar(40) NOT NULL,
        [RequestedAmount] decimal(18,2) NOT NULL,
        [TenureMonths] int NULL,
        [VariantName] nvarchar(100) NULL,
        [DetailsJson] nvarchar(max) NOT NULL,
        [KycFormJson] nvarchar(max) NULL,
        [RejectionReason] nvarchar(500) NULL,
        [StaffMessage] nvarchar(500) NULL,
        [AssignedReviewerId] nvarchar(max) NULL,
        [SubmittedAt] datetime2 NULL,
        [LastUpdatedAt] datetime2 NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_ProductApplications] PRIMARY KEY ([ApplicationId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    CREATE INDEX [IX_ApplicationStatusHistories_ApplicationId_ChangedAt] ON [ApplicationStatusHistories] ([ApplicationId], [ChangedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    CREATE UNIQUE INDEX [IX_CustomerKycProfiles_CustomerId] ON [CustomerKycProfiles] ([CustomerId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    CREATE UNIQUE INDEX [IX_ProductApplications_ApplicationReference] ON [ProductApplications] ([ApplicationReference]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    CREATE INDEX [IX_ProductApplications_CustomerId_Status] ON [ProductApplications] ([CustomerId], [Status]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130210132_AddProductsApplicationsAndKyc'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261130210132_AddProductsApplicationsAndKyc', N'10.0.15');
END;

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130213545_AddSupportAiAndRoles'
)
BEGIN
    ALTER TABLE [KycDocuments] ADD [FileHash] nvarchar(64) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130213545_AddSupportAiAndRoles'
)
BEGIN
    CREATE TABLE [SupportTickets] (
        [TicketId] uniqueidentifier NOT NULL,
        [TicketNumber] nvarchar(30) NOT NULL,
        [CustomerId] uniqueidentifier NOT NULL,
        [UserId] nvarchar(max) NOT NULL,
        [Subject] nvarchar(150) NOT NULL,
        [Category] nvarchar(50) NOT NULL,
        [Description] nvarchar(2000) NOT NULL,
        [Priority] nvarchar(20) NOT NULL,
        [Status] nvarchar(30) NOT NULL,
        [RelatedApplicationId] uniqueidentifier NULL,
        [AssignedAgentId] nvarchar(max) NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_SupportTickets] PRIMARY KEY ([TicketId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130213545_AddSupportAiAndRoles'
)
BEGIN
    CREATE TABLE [TicketAIAnalyses] (
        [AnalysisId] uniqueidentifier NOT NULL,
        [TicketId] uniqueidentifier NOT NULL,
        [SummaryJson] nvarchar(max) NOT NULL,
        [Sentiment] nvarchar(30) NOT NULL,
        [SentimentConfidence] int NOT NULL,
        [SentimentReason] nvarchar(300) NOT NULL,
        [Urgency] nvarchar(20) NOT NULL,
        [Tone] nvarchar(30) NOT NULL,
        [SuggestedResponse] nvarchar(max) NOT NULL,
        [NextBestActionsJson] nvarchar(max) NOT NULL,
        [RequestedByAgentId] nvarchar(max) NULL,
        [GeneratedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_TicketAIAnalyses] PRIMARY KEY ([AnalysisId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130213545_AddSupportAiAndRoles'
)
BEGIN
    CREATE TABLE [TicketMessages] (
        [MessageId] uniqueidentifier NOT NULL,
        [TicketId] uniqueidentifier NOT NULL,
        [SenderUserId] nvarchar(max) NOT NULL,
        [SenderName] nvarchar(150) NOT NULL,
        [SenderRole] nvarchar(30) NOT NULL,
        [Message] nvarchar(4000) NOT NULL,
        [IsInternalNote] bit NOT NULL,
        [SentAt] datetime2 NOT NULL,
        CONSTRAINT [PK_TicketMessages] PRIMARY KEY ([MessageId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130213545_AddSupportAiAndRoles'
)
BEGIN
    CREATE INDEX [IX_SupportTickets_CustomerId_Status] ON [SupportTickets] ([CustomerId], [Status]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130213545_AddSupportAiAndRoles'
)
BEGIN
    CREATE UNIQUE INDEX [IX_SupportTickets_TicketNumber] ON [SupportTickets] ([TicketNumber]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130213545_AddSupportAiAndRoles'
)
BEGIN
    CREATE INDEX [IX_TicketAIAnalyses_TicketId_GeneratedAt] ON [TicketAIAnalyses] ([TicketId], [GeneratedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130213545_AddSupportAiAndRoles'
)
BEGIN
    CREATE INDEX [IX_TicketMessages_TicketId_SentAt] ON [TicketMessages] ([TicketId], [SentAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261130213545_AddSupportAiAndRoles'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261130213545_AddSupportAiAndRoles', N'10.0.15');
END;

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261203202910_AddAiDocumentVerificationFields'
)
BEGIN
    ALTER TABLE [KycDocuments] ADD [AiConfidenceScore] int NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261203202910_AddAiDocumentVerificationFields'
)
BEGIN
    ALTER TABLE [KycDocuments] ADD [AiVerificationStatus] nvarchar(30) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261203202910_AddAiDocumentVerificationFields'
)
BEGIN
    ALTER TABLE [KycDocuments] ADD [AiVerificationSummary] nvarchar(600) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261203202910_AddAiDocumentVerificationFields'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261203202910_AddAiDocumentVerificationFields', N'10.0.15');
END;

COMMIT;
GO

