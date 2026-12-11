# OrbitHire — Global, India & Middle East IT Job Radar

[![Live Demo](https://img.shields.io/badge/Live%20Demo-orbithire--three.vercel.app-2563eb?style=for-the-badge&logo=vercel)](https://orbithire-three.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3-38bdf8?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com)

**OrbitHire** is a full-stack IT job discovery and daily email alert platform that searches **10 live internet job sources and direct company ATS boards**, enforces a **strict ≤ 7-day freshness window**, automatically separates listings into **Entry Level (0–2 Years)** and **3+ Years Experience**, and delivers a nightly **9:00 PM US Timezone HTML email digest** ready to apply.

---

## Live Pages

| Page | URL | Focus |
| :--- | :--- | :--- |
| **Worldwide & US Remote** | [orbithire-three.vercel.app](https://orbithire-three.vercel.app) | Global & US remote IT jobs, Work-From-India filter, Fresh Today (`≤24h`) mode, Application Tracker, 9:00 PM US Email Digest & Preview |
| **India Tech & IT Services** | [orbithire-three.vercel.app/india-tech](https://orbithire-three.vercel.app/india-tech) | Hybrid, Remote & On-site IT openings across Bengaluru, Hyderabad, Pune, Chennai, Mumbai & NCR |
| **Middle East IT & MENA** | [orbithire-three.vercel.app/middle-east](https://orbithire-three.vercel.app/middle-east) | UAE (Dubai / Abu Dhabi), Saudi Arabia (Riyadh / Jeddah), Qatar (Doha), Bahrain, Kuwait, Oman, Egypt & Jordan |

---

## Key Features

- **Strict 7-Day Freshness Cutoff**: Automatically prunes stale postings older than 7 days (`168h`) and highlights jobs posted within the last 24 hours with a **NEW TODAY** badge.
- **Entry Level vs. 3+ Years Separation**: Every job card, dashboard view, and nightly email digest separates **Entry Level (0–2 Years)** and **Experienced (3+ Years)** roles into distinct sections.
- **All Major IT Tracks (Including EDI / MFT)**:
  - Software Engineering (Full-Stack, Backend, Frontend, Mobile, Systems)
  - Data Engineering (Snowflake, Databricks, Spark, Airflow, dbt, Kafka)
  - **EDI / MFT Integration** (`EDI`, `MFT`, `X12`, `EDIFACT`, `AS2`, `SFTP`, `IBM Sterling`, `Axway`, `Cleo`, `GoAnywhere`, `Boomi`, `MuleSoft`, `HL7/FHIR`)
  - DevOps & Cloud (AWS, Azure, GCP, Kubernetes, Terraform, SRE)
  - Data Analyst & BI (SQL, Power BI, Tableau, Looker)
  - AI / ML Engineering (LLMs, GenAI, PyTorch, RAG, MLOps, Agentic AI)
  - Other IT (Cybersecurity, QA / SDET, SysAdmin, Technical Support)
- **Daily 9:00 PM US Timezone Email Digest**:
  - Supports **Gmail SMTP** (App Password) and **Resend** (`RESEND_API_KEY`), plus a built-in **Live Email Preview & Delivery Logs** tab.
  - Runs automatically in production via **Vercel Cron** (`0 2 * * *` -> `/api/cron/daily-digest`) and locally via Next.js `instrumentation.ts`.
- **Multi-Board Live Job Launchpad**: One-click 7-day search links pre-filled with your active filters for **LinkedIn, Naukri, Wellfound, Levels.fyi, Indeed, Glassdoor, Instahyre, Cutshort, Foundit, Bayt, GulfTalent, and NaukriGulf**.
- **Built-in Application Tracker**: Save, mark Applied, copy direct apply links, or dismiss listings so you never receive duplicate alerts.

---

## Architecture

```mermaid
flowchart LR
    subgraph Sources["10 Live Internet & Direct ATS Sources"]
        S1["Global Remote Boards\n(Remotive, Jobicy, Himalayas,\nRemoteOK, Arbeitnow, WWR, WorkingNomads)"]
        S2["Direct Tech ATS\n(Greenhouse: 30+ Global,\nIndia & Middle East Hubs)"]
        S3["Fortune 500 & IT Services\n(SmartRecruiters: Bosch, Sutherland,\nEndava, DeliveryHero/Talabat, WD)"]
        S4["Top AI & Startups\n(Ashby: OpenAI, Perplexity,\nNotion, Cohere, ElevenLabs, Ramp)"]
    end

    subgraph Engine["Ingestion, Classification & Scoring"]
        C["Normalizer & 7-Day Freshness Filter"]
        T["IT Track + EDI/MFT + Experience Classifier\n(Entry 0-2 yrs vs 3+ yrs)"]
        R["Region Router\n(Worldwide / India / Middle East)"]
        D["Canonical Deduplicator & Match Scorer"]
    end

    Store[("Store\n(data/store.json / /tmp on Vercel)")]

    subgraph Delivery["Web App & 9 PM US Alert Engine"]
        UI["3-Page Next.js Dashboard\n(/ , /india-tech , /middle-east)"]
        Cron["9:00 PM US Cron\n(/api/cron/daily-digest)"]
        Mail["HTML Email Digest\n(Gmail SMTP / Resend)"]
    end

    S1 & S2 & S3 & S4 --> C --> T --> R --> D --> Store
    Store <--> UI
    Store --> Cron --> Mail
```

---

## Integrated Job Sources

| Category | Sources |
| :--- | :--- |
| **Global Remote Boards** | Remotive, Jobicy (Anywhere / USA / APAC / Europe / EMEA), Himalayas, RemoteOK, Arbeitnow, Working Nomads, We Work Remotely |
| **India Tech & IT Services** | Okta, MongoDB, Zscaler, Elastic, Twilio, Airbnb, Groww, Coinbase, Databricks, Stripe, Cloudflare, Datadog, Rubrik, Confluent, Razorpay, Postman, BrowserStack, PhonePe, Chargebee, Druva, InMobi, Zenoti, HighRadius, Bosch Global Software, Sutherland, Endava, Western Digital, Continental, Avery Dennison |
| **Middle East & MENA** | Bybit (Dubai HQ), Binance (MENA), Delivery Hero / Talabat, Tamara, Careem, Sutherland MENA, Elastic, MongoDB, Databricks, GitLab, Stripe, Datadog |
| **Top AI & Modern Tech** | OpenAI, Anthropic, Perplexity, Notion, Cohere, ElevenLabs, Ramp, LangChain, Supabase, Cognition AI, Modal, Replit, Vanta, Pinterest, Reddit, Dropbox, DoorDash, HubSpot, Rippling, Cleo (EDI/MFT), Boomi |
| **Optional Aggregators** | Adzuna API (`ADZUNA_APP_ID` + `ADZUNA_APP_KEY`), Google for Jobs via JSearch (`RAPIDAPI_KEY`) |

---

## Project Structure

```text
src/
├── app/
│   ├── page.tsx                       # Worldwide & US Remote IT Jobs + 9 PM Alert Dashboard
│   ├── india-tech/page.tsx            # India Tech Companies & IT Services (Hybrid / Remote)
│   ├── middle-east/page.tsx           # Middle East & MENA IT Jobs
│   └── api/
│       ├── jobs/route.ts              # GET jobs/settings, PATCH job status (saved/applied/dismissed)
│       ├── jobs/sync/route.ts         # POST live internet search across all connectors
│       ├── settings/route.ts          # GET/PUT 9 PM US email alert preferences
│       ├── digest/send/route.ts       # POST manual/test 9 PM HTML email digest
│       └── cron/daily-digest/route.ts # GET scheduled daily 9 PM US cron endpoint
├── components/
│   ├── DashboardClient.tsx            # Main dashboard, tracker, settings & email preview
│   ├── IndiaTechClient.tsx            # India Tech & IT Services UI
│   ├── MiddleEastClient.tsx           # Middle East IT UI
│   └── LinkedInQuickSearch.tsx        # Multi-Board 7-day Live Job Launchpad
├── lib/
│   ├── types.ts                       # Core types, IT tracks, experience & region models
│   ├── classifier.ts                  # IT/EDI-MFT, India-eligibility & Entry vs 3+ yrs classifier
│   ├── connectors.ts                  # 10 parallel internet & ATS connectors (<=7d filter)
│   ├── email.ts                       # HTML digest builder (SMTP + Resend)
│   ├── scheduler.ts                   # Daily 9 PM timezone-aware dispatcher & local runner
│   └── store.ts                       # JSON store with auto-migration & Vercel /tmp support
└── instrumentation.ts                 # Local background scheduler bootstrap
```

---

## Local Development

```bash
git clone https://github.com/NingarajMN/orbithire.git
cd orbithire
npm install
cp .env.example .env.local
npm run dev
```

Open **http://localhost:3010** in your browser.

---

## Environment Variables (`.env.local`)

Configure **either** Gmail SMTP or Resend to enable real 9:00 PM email delivery:

```env
# Option 1: Gmail SMTP (requires 2FA + Google App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-16-char-app-password
RECIPIENT_EMAIL=you@gmail.com

# Option 2: Resend (https://resend.com — free 3,000 emails/month)
RESEND_API_KEY=
EMAIL_FROM="OrbitHire <onboarding@resend.dev>"

# Optional: Extra job search APIs
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
RAPIDAPI_KEY=

# Optional: Protect /api/cron/daily-digest in production
CRON_SECRET=
```

---

## Deploying to Vercel

1. Import this repository at [vercel.com/new](https://vercel.com/new) (or run `vercel --prod`).
2. Add your `SMTP_*` (or `RESEND_API_KEY`) and `RECIPIENT_EMAIL` environment variables in **Vercel Project Settings → Environment Variables**.
3. Deploy — `vercel.json` automatically runs `/api/cron/daily-digest` every night at `0 2 * * *` (**9:00 PM US Eastern**) on Vercel's Free Hobby plan.

---

## License

MIT
