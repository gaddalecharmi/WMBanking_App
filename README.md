# EaseBanking — OneBank Digital Banking Platform

> **"Banking Made Simple. Every Step Clear."**

EaseBanking (**OneBank**) is a full-stack Indian digital banking onboarding, product application, KYC verification, and multi-agent AI customer support demonstration platform built with **React + TypeScript + Vite**, **ASP.NET Core 10 Web API**, **Entity Framework Core**, **SQL Server**, and **OpenRouter  AI**.

> **DEMO MODE NOTICE**: This is a student/assessment demonstration platform. It is **not** connected to real banking systems, UIDAI, or real payment rails. All accounts, balances, and transactions are fictional.

---

## Architecture & Multi-Agent Flowchart

```mermaid
flowchart TD
    subgraph Client["Frontend (React + TypeScript + Vite :5173)"]
        W["/welcome Entry Page"]
        EC["Existing Customer Flow\n(OTP -> Discovery -> Card Last-4 -> MPIN)"]
        NC["New Customer Video KYC\n(OTP -> Details -> Docs -> IST Slot)"]
        CP["Customer Portal\n(Dashboard, Action Center, Accounts, PDF Statement,\nProducts, Applications, KYC Vault, Support)"]
        SP["Staff Portal\n(Bank Reviewer, Video KYC, AI Copilot, Admin Audit)"]
    end

    subgraph API["Backend (ASP.NET Core 10 Web API :5038)"]
        AUTH["Auth & Security Service\n(Identity + JWT + PBKDF2 MPIN/OTP + Lockout)"]
        ONB["Onboarding & Product Apps\n(Loans, Cards, FD, RD + Status History)"]
        STORE["IDocumentStorageService\n(Magic-Byte + SHA-256 + Private App_Data)"]
        AI["Multi-Agent AI Orchestrator\n1. Context & Triage Agent\n2. Gemini Reasoning & Reply Agent\n3. Escalation & Policy Guard"]
    end

    subgraph Data["Data & External Services"]
        SQL[("SQL Server\n(EaseBanking DB)")]
        FS[("Private File Vault\n(App_Data/uploads)")]
        GEM["OpenRouter  API\n(with Local Context Fallback)"]
    end

    W --> EC & NC
    CP & SP -->|"Axios + JWT Bearer"| API
    AUTH & ONB --> SQL
    STORE --> FS
    AI -->|"x-goog-api-key"| GEM
    AI --> SQL
```

---

## Prerequisites & What Must Be Installed

| Tool | Required Version | Purpose | Download |
| :--- | :--- | :--- | :--- |
| **.NET SDK** | `10.0` or later | Runs ASP.NET Core Web API & EF Core CLI | [dotnet.microsoft.com](https://dotnet.microsoft.com/download) |
| **Node.js (LTS)** | `20.x` or `22.x` | Runs Vite dev server & React build tooling | [nodejs.org](https://nodejs.org/) |
| **SQL Server** | Express / LocalDB | Stores users, accounts, KYC metadata, tickets, audit logs | [SQL Server Express](https://www.microsoft.com/sql-server/sql-server-downloads) |
| **EF Core CLI** | `10.0.*` | Applies database migrations (`dotnet ef`) | `dotnet tool install --global dotnet-ef` |
| **Git** | Latest | Version control | [git-scm.com](https://git-scm.com/) |
| **AI Key** *(Optional)* | Free tier | Enables live OpenRouter (`openrouter/free`) replies in Support | [openrouter.ai/keys](https://openrouter.ai/keys) |

---

## Step-by-Step Local Setup Guide

### Step 1: Clone & Inspect Structure

```text
MiniProject/
├── WmBanking.Api/            # ASP.NET Core 10 Web API + EF Core + Multi-Agent AI
├── WmBanking.Api.Tests/      # xUnit Security, Document Validation & AI Tests
└── onejourney-frontend/      # React + TypeScript + Tailwind CSS + Vite
```

### Step 2: Configure Backend Secrets (`.env` or `user-secrets`)

Create `WmBanking.Api/.env` (gitignored) from `.env.example`:

```env
OPENROUTER_API_KEY=sk-or-v1-your_openrouter_api_key_here
AiSupport__Model=openrouter/free
```

*(Alternatively, use `dotnet user-secrets set "AiSupport:ApiKey" "your_key"` inside `WmBanking.Api/`.)*

### Step 3: Apply Database Migrations & Run Backend

```powershell
cd WmBanking.Api
dotnet ef database update
dotnet run
```

The API starts at **`http://localhost:5038`** (Swagger UI at `http://localhost:5038/swagger`) and automatically seeds all demo accounts, fictional balances, products, applications, and tickets.

### Step 4: Configure & Start Frontend

```powershell
cd onejourney-frontend
copy .env.example .env.local
npm install
npm run dev
```

Open **`http://localhost:5173/welcome`** in your browser.

### Step 5: Run Automated Security & AI Tests

```powershell
dotnet test WmBanking.Api.Tests
```

---

## Demo Accounts & Test Credentials

> **Demo OTP**: `123456` for all mobile verification screens.

| Role | Name | Login Identifier | Credential / MPIN | Portal Access |
| :--- | :--- | :--- | :--- | :--- |
| **Customer (Active)** | Kiran Verma | Mobile: `9988776655` | MPIN: `258046` | `/dashboard`, `/accounts`, `/products`, `/applications`, `/kyc-documents`, `/support`, `/profile` |
| **Existing Customer (Unlinked)** | Rahul Sharma | Mobile: `9876543210` | Card Last-4: `7891` or `3456` | Test `/existing-customer` registration flow |
| **KYC / Bank Reviewer** | Neha Kapoor | `reviewer@onebank.demo` | `Reviewer@123` | `/staff/applications`, `/staff/video-kyc`, `/staff/support` |
| **Video KYC Agent** | Priya Mehta | `agent@onebank.demo` | `Agent@123` | `/staff/applications`, `/staff/video-kyc`, `/staff/support` |
| **Admin** | Vikram Singh | `admin@onebank.demo` | `Admin@123` | Full Staff Portal + `/staff/audit` |

---

## Key Capabilities Implemented

| Module | Highlights |
| :--- | :--- |
| **Onboarding** | Existing customer OTP + Account Discovery + Debit Card Last-4 + MPIN + Terms; New customer 7-step Video KYC with `Asia/Kolkata` slot scheduler |
| **Customer Dashboard** | Time-based greeting, backend-derived **Action Center**, **Account Overview**, mock transactions, **PDF Statement** (`jsPDF`), and Recent Activity |
| **Products & Applications** | Personal Loan, Credit Card (Classic/Rewards/Travel), Fixed Deposit, Recurring Deposit + Calculators + Eligibility Simulator + Draft saving + Status Timeline |
| **KYC & Private Storage** | Individual KYC Updation Form + `IDocumentStorageService` with magic-byte (`%PDF`/JPG/PNG) inspection, SHA-256 deduplication, and rejection replacement |
| **Multi-Agent AI Support** | Automated backend AI reply on every ticket/message + Staff 3-panel **AI Copilot** (Summary, Sentiment, 4-Tone Response, Next-Best Actions) + Floating RAG Chatbot |
| **Security & Storage** | PBKDF2 salted hashing for MPIN/OTP, real-time random 6-digit OTPs, 5-attempt lockout, role-based `[Authorize]`, audit logging, and private `App_Data/uploads` |

---

## Production Deployment (MonsterASP.NET + Netlify)

### Step 1: Set Up Database on MonsterASP.NET
1. Sign up / log in at [MonsterASP.NET](https://www.monsterasp.net/).
2. Create an **MS SQL Server** database and note your **Server**, **Database**, **User Id**, and **Password**.
3. Open **SQL Manager / WebQuery** in MonsterASP.NET and execute [`WmBanking.Api/init_db.sql`](WmBanking.Api/init_db.sql) to create all tables.

### Step 2: Configure & Publish Backend to MonsterASP.NET
1. Edit `WmBanking.Api/appsettings.Production.json` (gitignored) and replace:
   - `YOUR_MONSTERASP_DB_PASSWORD` → your MS SQL Server password
   - `REPLACE_WITH_A_STRONG_32_PLUS_CHARACTER_SECRET_KEY` → a random 32+ character JWT secret
2. Ensure `WmBanking.Api/.env` contains your `OPENROUTER_API_KEY` (or configure `OPENROUTER_API_KEY` in MonsterASP.NET Website Environment Variables).
3. Publish a self-contained build from the repo root:
   ```powershell
   dotnet publish WmBanking.Api/WmBanking.Api.csproj -c Release -r win-x64 --self-contained true -o ./publish_api
   ```
4. Copy `WmBanking.Api/.env` and `WmBanking.Api/appsettings.Production.json` into `./publish_api/` if not already included, zip the contents of `./publish_api/`, upload to MonsterASP.NET `wwwroot`, and extract.
5. Note your live MonsterASP.NET domain (e.g., `https://your-site.runasp.net`) and verify `/swagger` or `/api/health` loads.

### Step 3: Update `_redirects`, Push to GitHub & Deploy Frontend on Netlify
1. Edit [`onejourney-frontend/public/_redirects`](onejourney-frontend/public/_redirects) and replace `YOUR-MONSTERASP-DOMAIN` with your live MonsterASP.NET domain (no trailing slash):
   ```text
   /api/*  https://YOUR-MONSTERASP-DOMAIN/api/:splat  200
   /*      /index.html                                200
   ```
2. **Now push your code to GitHub** (`git add .`, `git commit -m "Configure MonsterASP.NET and Netlify deployment"`, `git push`).
   *(Note: `.gitignore` automatically excludes `appsettings.Production.json`, `.env`, `bin/`, `obj/`, and `Logs/`.)*
3. Log in to [Netlify](https://app.netlify.com) → **Add new site** → **Import an existing project** → Connect your GitHub repository:
   - **Base directory**: `onejourney-frontend`
   - **Build command**: `npm run build`
   - **Publish directory**: `onejourney-frontend/dist`
4. Click **Deploy site** and open your live `https://<site>.netlify.app` URL.
