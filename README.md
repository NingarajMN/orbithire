# OrbitHire — Global, India & Middle East IT Job Radar

**OrbitHire** is a Next.js web application that aggregates fresh (strictly **≤ 7 days old**) IT job openings across **Worldwide & US Remote**, **India Tech & IT Services**, and **Middle East (UAE / Saudi Arabia / Qatar / MENA)**, separates every listing into **Entry Level (0–2 Years)** and **3+ Years Experience**, and sends a daily **9:00 PM US Timezone Email Digest**.

## Highlights
- **3 Dedicated Job Pages**:
  - `/` — **Worldwide & US Remote IT Jobs** (with Work-From-India eligibility, Fresh Today `≤ 24h` filter, Application Tracker, and 9:00 PM US Email Digest)
  - `/india-tech` — **India Tech & IT Services** (Hybrid, Remote & On-site across Bengaluru, Hyderabad, Pune, Chennai, Mumbai, NCR)
  - `/middle-east` — **Middle East IT Jobs** (UAE, Saudi Arabia, Qatar, Bahrain, Kuwait, Oman, MENA)
- **All IT Tracks**: Software Engineering, Data Engineering, **EDI / MFT Integration** (`X12`, `EDIFACT`, `AS2`, `Sterling`, `Axway`, `Cleo`, `Boomi`, `HL7/FHIR`), DevOps & Cloud, Data Analyst / BI, AI / ML Engineering, and Other IT.
- **10 Live Connectors**: Remotive, Jobicy, Himalayas, RemoteOK, Arbeitnow, Working Nomads, We Work Remotely, Direct ATS (Greenhouse — 30+ top global/India/ME tech companies), Fortune 500 & IT Services (SmartRecruiters — Bosch, Sutherland, Endava, Delivery Hero/Talabat, Western Digital, Continental, Avery Dennison), and Top AI/Tech (Ashby — OpenAI, Perplexity, Notion, Cohere, ElevenLabs, Ramp, LangChain, Supabase).
- **Multi-Board Live Launchpad**: One-click 7-day search links to **LinkedIn, Naukri, Wellfound, Levels.fyi, Indeed, Glassdoor, Instahyre, Cutshort, Bayt, GulfTalent, and NaukriGulf** pre-filled with your active filters.

## Local Development
```bash
npm install
npm run dev
```
Open `http://localhost:3010`.

## Deploying to Vercel (Free Hobby Plan)
1. Push this repo to GitHub and import it at [vercel.com/new](https://vercel.com/new).
2. Add Environment Variables in Vercel Project Settings:
   - `SMTP_HOST=smtp.gmail.com`
   - `SMTP_PORT=587`
   - `SMTP_USER=your@gmail.com`
   - `SMTP_PASS=your-16-char-google-app-password`
   - `RECIPIENT_EMAIL=your@gmail.com`
   - `CRON_SECRET=any-random-secret`
3. Deploy — `vercel.json` automatically schedules `/api/cron/daily-digest` daily at `0 2 * * *` (9:00 PM US Eastern).
