# OneJourney Banking

OneJourney Banking is a React frontend and ASP.NET Core Web API for a banking application journey.

## Requirements

- .NET 10 SDK
- Node.js 22 LTS
- SQL Server Express (the current development configuration uses `localhost\SQLEXPRESS`)

## Configuration

### Backend secret

The JWT signing key is intentionally not stored in source control. Configure it once for this machine:

```powershell
cd WmBanking.Api
dotnet user-secrets set "JwtSettings:SecretKey" "<development-secret-at-least-32-characters>"
```

For CI or production, provide `JwtSettings__SecretKey` through the environment instead.

### Frontend

Copy the example environment file and change values only when your ports differ:

```powershell
cd onejourney-frontend
Copy-Item .env.example .env.local
```

## Run locally

Start the backend:

```powershell
cd WmBanking.Api
dotnet ef database update
dotnet run --launch-profile http
```

The backend runs at `http://localhost:5038`.

Start the frontend in a second terminal:

```powershell
cd onejourney-frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`.

## Available routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Landing page |
| `/customer/products` | Public | Configured product catalog |
| `/login` | Public | Sign in |
| `/register` | Public | Create an account |
| `/help` | Public | Help information |
| `/customer/dashboard` | Authenticated | Customer overview |
| `/customer/profile` | Authenticated | Current user profile |

The backend exposes `/api/health`, `/api/products`, `/api/auth/register`, `/api/auth/login`, and `/api/auth/me`.
Authenticated journey APIs are available for `/api/applications`, application document uploads at
`/api/applications/{applicationId}/documents`, `/api/support/tickets`, and `/api/notifications`.
Application requirements are served from `/api/applications/requirements/{productId}`. Customers can
withdraw eligible applications through `/api/applications/{applicationId}/withdraw` and request a
representative callback through `/api/callbacks`; support agents can manage `/api/callbacks/queue`.
Support agents and admins can request provider-free AI triage suggestions at
`/api/support/tickets/{ticketId}/ai-assistance`.

The frontend includes customer application/document pages at `/customer/apply/{productId}`,
`/customer/applications`, and `/customer/support`. Support agents and admins use `/agent`
to manage the ticket queue, update ticket status, and generate AI assistance. Agent accounts
must be assigned the `SupportAgent` or `Admin` Identity role by an administrator; public
registration always creates the safer `Customer` role.

### Create development role accounts

Public registration intentionally cannot choose a privileged role. To create local
development accounts, set the credentials as user secrets (never commit these values):

```powershell
cd WmBanking.Api
dotnet user-secrets set "Identity:SeedUsers:0:Email" "agent@onejourney.local"
dotnet user-secrets set "Identity:SeedUsers:0:FullName" "Support Agent"
dotnet user-secrets set "Identity:SeedUsers:0:Role" "SupportAgent"
dotnet user-secrets set "Identity:SeedUsers:0:Password" "AgentPass1!"

dotnet user-secrets set "Identity:SeedUsers:1:Email" "admin@onejourney.local"
dotnet user-secrets set "Identity:SeedUsers:1:FullName" "Bank Administrator"
dotnet user-secrets set "Identity:SeedUsers:1:Role" "Admin"
dotnet user-secrets set "Identity:SeedUsers:1:Password" "AdminPass1!"
dotnet run --launch-profile http
```

Then open `/login` and use either seeded account. The customer registration page
always creates a `Customer`; this prevents users from granting themselves agent or
administrator access.

Application forms now vary by product and use Indian-oriented onboarding fields:

- Everyday Banking and Smart Saver collect identity, address history, nationality,
  residency status, PAN, KYC consent, Indian state/city, PIN code, residential status, income, source of funds, and
  account/savings purpose.
- Personal Loan collects loan purpose, amount, term, employment, income, household costs,
  dependants, and existing debt commitments.
- Credit Card collects card purpose, requested limit, repayment plan, employment, income,
  household costs, dependants, and existing credit commitments.

Mandatory document types are configured once in `appsettings.json`, exposed by the API, rendered
by the frontend, and enforced before submission. Account and saver applications require proof of
identity and address. Loans and credit cards additionally require proof of income and bank
statements. PAN, PIN code, and Indian mobile number formats are validated server-side.

These are application workflow controls, not a production KYC approval. A production launch still
requires a regulated KYC/CKYC provider, PAN verification, document/OCR checks, credit bureau,
SMS/email, cloud object storage, and a telephony provider. Those credentials must be supplied
through environment variables or a secret manager; none are hardcoded.

Indian compliance references to review before production approval:

- [RBI Master Direction - Know Your Customer](https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=11566)
- [RBI Digital Lending Guidelines](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12385)
- [Digital Personal Data Protection Act, 2023](https://www.meity.gov.in/content/digital-personal-data-protection-act-2023)

Registration passwords must be at least eight characters and include an uppercase letter,
lowercase letter, number, and special character (for example `ValidPass1!`).

## Validation

```powershell
cd WmBanking.Api
dotnet build
dotnet ef migrations list

cd ..\onejourney-frontend
npm run build
npm run lint

cd ..
dotnet test WmBanking.Api.Tests\WmBanking.Api.Tests.csproj --configuration Release
```

## Project structure

```text
MiniProject/
├── .github/
│   └── workflows/ci.yml
├── WmBanking.Api/
│   ├── Controllers/
│   ├── Data/
│   ├── DTOs/
│   ├── Extensions/
│   ├── Middleware/
│   ├── Migrations/
│   └── Models/
├── WmBanking.Api.Tests/
└── onejourney-frontend/
    └── src/
        ├── components/
        ├── config/
        ├── context/
        ├── lib/
        ├── pages/
        ├── services/
        └── types/
```

Generated output (`bin`, `obj`, `dist`, logs, and dependencies) is excluded from source control.
