import {
  classifyExperienceLevel,
  classifyLocationAndRegion,
  classifyTracks,
  computeCanonicalHash,
  computeMatchScore,
  extractSkills,
  stripHtml,
} from "./classifier";
import { AlertSettings, ConnectorResult, JobListing } from "./types";

interface RawJob {
  title: string;
  company: string;
  companyLogo?: string;
  source: string;
  applyUrl: string;
  locationRaw: string;
  salaryText?: string;
  description: string;
  tags?: string[];
  postedAt: string;
  sourceIsRemoteBoard: boolean;
  isIndiaTechSource?: boolean;
  isMiddleEastSource?: boolean;
}

const FETCH_TIMEOUT_MS = 12000;

async function fetchJsonWithTimeout(url: string, headers: Record<string, string> = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "GlobalAndIndiaITJobsBot/1.0",
        Accept: "application/json",
        ...headers,
      },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// 1. Remotive API (Worldwide + US Remote IT)
async function fetchRemotive(): Promise<RawJob[]> {
  const categories = ["software-dev", "data", "devops", "qa"];
  const results = await Promise.allSettled(
    categories.map((cat) =>
      fetchJsonWithTimeout(`https://remotive.com/api/remote-jobs?category=${cat}&limit=80`)
    )
  );
  const jobs: RawJob[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && Array.isArray(r.value?.jobs)) {
      for (const j of r.value.jobs) {
        jobs.push({
          title: j.title || "",
          company: j.company_name || "Unknown",
          companyLogo: j.company_logo || undefined,
          source: "Remotive (Worldwide)",
          applyUrl: j.url || "",
          locationRaw: j.candidate_required_location || "Worldwide",
          salaryText: j.salary || undefined,
          description: j.description || "",
          tags: Array.isArray(j.tags) ? j.tags : [],
          postedAt: j.publication_date
            ? new Date(j.publication_date).toISOString()
            : new Date().toISOString(),
          sourceIsRemoteBoard: true,
        });
      }
    }
  }
  return jobs;
}

// 2. Jobicy API (Worldwide + USA + APAC + Europe)
async function fetchJobicyWorldwide(): Promise<RawJob[]> {
  const urls = [
    "https://jobicy.com/api/v2/remote-jobs?count=50&geo=anywhere",
    "https://jobicy.com/api/v2/remote-jobs?count=35&geo=usa",
    "https://jobicy.com/api/v2/remote-jobs?count=35&geo=apac",
    "https://jobicy.com/api/v2/remote-jobs?count=35&geo=europe",
    "https://jobicy.com/api/v2/remote-jobs?count=35&geo=emea",
  ];
  const results = await Promise.allSettled(urls.map((u) => fetchJsonWithTimeout(u)));
  const jobs: RawJob[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && Array.isArray(r.value?.jobs)) {
      for (const j of r.value.jobs as Array<Record<string, unknown>>) {
        const min = j.annualSalaryMin ? `$${Number(j.annualSalaryMin).toLocaleString()}` : "";
        const max = j.annualSalaryMax ? `$${Number(j.annualSalaryMax).toLocaleString()}` : "";
        const salaryText = min && max ? `${min} - ${max}` : min || max || undefined;
        jobs.push({
          title: String(j.jobTitle || ""),
          company: String(j.companyName || "Unknown"),
          companyLogo: j.companyLogo ? String(j.companyLogo) : undefined,
          source: "Jobicy (Global)",
          applyUrl: String(j.url || ""),
          locationRaw: String(j.jobGeo || "Worldwide"),
          salaryText,
          description: String(j.jobDescription || j.jobExcerpt || ""),
          tags: Array.isArray(j.jobIndustry) ? j.jobIndustry.map(String) : [],
          postedAt: j.pubDate
            ? new Date(String(j.pubDate)).toISOString()
            : new Date().toISOString(),
          sourceIsRemoteBoard: true,
        });
      }
    }
  }
  return jobs;
}

// 3. Himalayas Remote Jobs API (Global & India-friendly)
async function fetchHimalayas(): Promise<RawJob[]> {
  const data = await fetchJsonWithTimeout("https://himalayas.app/jobs/api?limit=100");
  if (!Array.isArray(data?.jobs)) return [];
  return data.jobs.map((j: Record<string, unknown>) => {
    const locs =
      Array.isArray(j.locationRestrictions) && j.locationRestrictions.length > 0
        ? j.locationRestrictions.map(String).join(", ")
        : "Worldwide";
    const min = j.minSalary ? `$${Number(j.minSalary).toLocaleString()}` : "";
    const max = j.maxSalary ? `$${Number(j.maxSalary).toLocaleString()}` : "";
    const salaryText = min && max ? `${min} - ${max}` : min || max || undefined;
    return {
      title: String(j.title || ""),
      company: String(j.companyName || "Unknown"),
      companyLogo: j.companyLogo ? String(j.companyLogo) : undefined,
      source: "Himalayas",
      applyUrl: String(j.applicationLink || j.guid || ""),
      locationRaw: locs,
      salaryText,
      description: String(j.description || j.excerpt || ""),
      tags: Array.isArray(j.categories) ? j.categories.map(String) : [],
      postedAt: j.pubDate
        ? new Date(Number(j.pubDate) * 1000).toISOString()
        : new Date().toISOString(),
      sourceIsRemoteBoard: true,
    };
  });
}

// 4. RemoteOK Public JSON API (Worldwide Remote)
async function fetchRemoteOk(): Promise<RawJob[]> {
  const data = await fetchJsonWithTimeout("https://remoteok.com/api");
  if (!Array.isArray(data)) return [];
  return data
    .slice(1, 70)
    .filter((j: Record<string, unknown>) => j && j.position && j.url)
    .map((j: Record<string, unknown>) => {
      const min = j.salary_min ? `$${Number(j.salary_min).toLocaleString()}` : "";
      const max = j.salary_max ? `$${Number(j.salary_max).toLocaleString()}` : "";
      const salaryText = min && max ? `${min} - ${max}` : undefined;
      return {
        title: String(j.position || ""),
        company: String(j.company || "Unknown"),
        companyLogo: j.company_logo ? String(j.company_logo) : undefined,
        source: "RemoteOK",
        applyUrl: String(j.apply_url || j.url || ""),
        locationRaw: String(j.location || "Worldwide"),
        salaryText,
        description: String(j.description || ""),
        tags: Array.isArray(j.tags) ? j.tags.map(String) : [],
        postedAt: j.date ? new Date(String(j.date)).toISOString() : new Date().toISOString(),
        sourceIsRemoteBoard: true,
      };
    });
}

// 5. Arbeitnow Public API (Global / Europe / Remote Tech Jobs)
async function fetchArbeitnow(): Promise<RawJob[]> {
  const data = await fetchJsonWithTimeout("https://www.arbeitnow.com/api/job-board-api");
  if (!Array.isArray(data?.data)) return [];
  return data.data
    .filter((j: Record<string, unknown>) => Boolean(j.remote))
    .slice(0, 50)
    .map((j: Record<string, unknown>) => ({
      title: String(j.title || ""),
      company: String(j.company_name || "Unknown"),
      source: "Arbeitnow (Global/EU)",
      applyUrl: String(j.url || ""),
      locationRaw: `${String(j.location || "Europe")} (Remote)`,
      description: String(j.description || ""),
      tags: Array.isArray(j.tags) ? j.tags.map(String) : [],
      postedAt: j.created_at
        ? new Date(Number(j.created_at) * 1000).toISOString()
        : new Date().toISOString(),
      sourceIsRemoteBoard: true,
    }));
}

// 5b. Working Nomads Public API (Worldwide Remote IT)
async function fetchWorkingNomads(): Promise<RawJob[]> {
  const data = await fetchJsonWithTimeout("https://www.workingnomads.com/api/exposed_jobs/");
  if (!Array.isArray(data)) return [];
  return data.slice(0, 60).map((j: Record<string, unknown>) => ({
    title: String(j.title || ""),
    company: String(j.company_name || "Unknown"),
    source: "Working Nomads",
    applyUrl: String(j.url || ""),
    locationRaw: String(j.location || "Worldwide (Remote)"),
    description: String(j.description || ""),
    tags: String(j.tags || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    postedAt: j.pub_date ? new Date(String(j.pub_date)).toISOString() : new Date().toISOString(),
    sourceIsRemoteBoard: true,
  }));
}

// 5c. We Work Remotely RSS Feeds (Programming + DevOps/SysAdmin)
async function fetchWeWorkRemotely(): Promise<RawJob[]> {
  const feeds = [
    "https://weworkremotely.com/categories/remote-programming-jobs.rss",
    "https://weworkremotely.com/categories/remote-devops-sysadmin-jobs.rss",
  ];

  const extractTag = (xml: string, tag: string) => {
    const m = xml.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, "i"));
    return m ? m[1].trim() : "";
  };

  const results = await Promise.allSettled(
    feeds.map(async (url) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { "User-Agent": "GlobalAndIndiaITJobsBot/1.0" },
          cache: "no-store",
        });
        if (!res.ok) return [];
        const xml = await res.text();
        const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
        return items.slice(0, 40).map((item) => {
          const rawTitle = extractTag(item, "title");
          const parts = rawTitle.split(":");
          const company = parts.length > 1 ? parts[0].trim() : "Remote Company";
          const title = parts.length > 1 ? parts.slice(1).join(":").trim() : rawTitle;
          const region = extractTag(item, "region") || "Anywhere in the World";
          const pubDate = extractTag(item, "pubDate");
          return {
            title,
            company,
            source: "We Work Remotely",
            applyUrl: extractTag(item, "link"),
            locationRaw: region,
            description: extractTag(item, "description"),
            tags: [],
            postedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
            sourceIsRemoteBoard: true,
          } as RawJob;
        });
      } finally {
        clearTimeout(timer);
      }
    })
  );

  const jobs: RawJob[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") jobs.push(...r.value);
  }
  return jobs;
}

// 6. Direct Company ATS (Greenhouse — Global Remote + India Tech Hubs + Middle East Tech Hubs)
const GREENHOUSE_COMPANIES: Array<{ slug: string; name: string; indiaHub?: boolean; meHub?: boolean }> = [
  // EDI/MFT & Global Remote Tech
  { slug: "cleo", name: "Cleo (EDI/MFT)" },
  { slug: "boomi", name: "Boomi" },
  { slug: "gitlab", name: "GitLab" },
  { slug: "dbtlabsinc", name: "dbt Labs" },
  { slug: "anthropic", name: "Anthropic" },
  { slug: "pinterest", name: "Pinterest" },
  { slug: "reddit", name: "Reddit" },
  { slug: "dropbox", name: "Dropbox" },
  { slug: "doordash", name: "DoorDash" },
  { slug: "hubspot", name: "HubSpot" },
  { slug: "rippling", name: "Rippling", indiaHub: true },
  // Major Tech Companies with Active India & Middle East Hubs
  { slug: "okta", name: "Okta", indiaHub: true },
  { slug: "mongodb", name: "MongoDB", indiaHub: true },
  { slug: "zscaler", name: "Zscaler", indiaHub: true },
  { slug: "elastic", name: "Elastic", indiaHub: true },
  { slug: "twilio", name: "Twilio", indiaHub: true },
  { slug: "airbnb", name: "Airbnb", indiaHub: true },
  { slug: "groww", name: "Groww", indiaHub: true },
  { slug: "coinbase", name: "Coinbase", indiaHub: true },
  { slug: "commvault", name: "Commvault", indiaHub: true },
  { slug: "braze", name: "Braze", indiaHub: true },
  { slug: "launchdarkly", name: "LaunchDarkly", indiaHub: true },
  { slug: "adyen", name: "Adyen", indiaHub: true },
  { slug: "razorpaysoftwareprivatelimited", name: "Razorpay", indiaHub: true },
  { slug: "postman", name: "Postman", indiaHub: true },
  { slug: "browserstack", name: "BrowserStack", indiaHub: true },
  { slug: "phonepe", name: "PhonePe", indiaHub: true },
  { slug: "databricks", name: "Databricks", indiaHub: true, meHub: true },
  { slug: "cloudflare", name: "Cloudflare", indiaHub: true, meHub: true },
  { slug: "stripe", name: "Stripe", indiaHub: true, meHub: true },
  { slug: "datadog", name: "Datadog", indiaHub: true, meHub: true },
  { slug: "rubrik", name: "Rubrik", indiaHub: true, meHub: true },
  { slug: "confluent", name: "Confluent", indiaHub: true, meHub: true },
  { slug: "chargebee", name: "Chargebee", indiaHub: true },
  { slug: "druva", name: "Druva", indiaHub: true },
  { slug: "inmobi", name: "InMobi", indiaHub: true },
  { slug: "zenoti", name: "Zenoti", indiaHub: true },
  { slug: "highradius", name: "HighRadius", indiaHub: true },
  // Middle East (UAE / Saudi Arabia / Qatar / MENA) Tech Companies
  { slug: "bybit", name: "Bybit (Dubai HQ)", meHub: true },
  { slug: "binance", name: "Binance (MENA)", meHub: true },
  { slug: "tamara", name: "Tamara", meHub: true },
  { slug: "careem", name: "Careem", meHub: true },
  { slug: "talabat", name: "Talabat", meHub: true },
  { slug: "tabby", name: "Tabby", meHub: true },
  { slug: "propertyfinder", name: "Property Finder", meHub: true },
  { slug: "kitopi", name: "Kitopi", meHub: true },
  { slug: "dubizzle", name: "Dubizzle Group", meHub: true },
  { slug: "checkoutcom", name: "Checkout.com", meHub: true },
];

const INDIA_LOC_REGEX =
  /\b(india|bengaluru|bangalore|hyderabad|pune|chennai|mumbai|gurugram|gurgaon|noida|delhi|kolkata|kochi|ahmedabad)\b/i;

const MIDDLE_EAST_LOC_REGEX =
  /\b(uae|u\.a\.e\.?|united arab emirates|dubai|abu dhabi|sharjah|saudi|ksa|riyadh|jeddah|dammam|neom|qatar|doha|bahrain|manama|kuwait|oman|muscat|jordan|amman|egypt|cairo|mena|middle east)\b/i;

async function fetchGreenhouseBoards(): Promise<RawJob[]> {
  const results = await Promise.allSettled(
    GREENHOUSE_COMPANIES.map(async (co) => {
      const data = await fetchJsonWithTimeout(
        `https://boards-api.greenhouse.io/v1/boards/${co.slug}/jobs?content=true`
      );
      if (!Array.isArray(data?.jobs)) return [];

      // Prioritize ALL India-located and Middle East-located jobs first, then Global Remote
      const meJobs: Array<Record<string, unknown>> = [];
      const inJobs: Array<Record<string, unknown>> = [];
      const remoteJobs: Array<Record<string, unknown>> = [];

      for (const j of data.jobs as Array<Record<string, unknown>>) {
        const loc = String((j.location as Record<string, unknown>)?.name || "");
        if (MIDDLE_EAST_LOC_REGEX.test(loc)) {
          meJobs.push(j);
        } else if (INDIA_LOC_REGEX.test(loc)) {
          inJobs.push(j);
        } else if (/remote|anywhere|global/i.test(loc)) {
          remoteJobs.push(j);
        }
      }

      const selected = [
        ...meJobs.slice(0, 75),
        ...inJobs.slice(0, 60),
        ...remoteJobs.slice(0, 15),
      ];

      return selected.map((j: Record<string, unknown>) => {
        const loc = String((j.location as Record<string, unknown>)?.name || "Remote");
        const isIndiaLoc = INDIA_LOC_REGEX.test(loc);
        const isMeLoc = MIDDLE_EAST_LOC_REGEX.test(loc);
        return {
          title: String(j.title || ""),
          company: co.name,
          source: `Greenhouse (${co.name})`,
          applyUrl: String(j.absolute_url || ""),
          locationRaw: loc,
          description: String(j.content || ""),
          tags: [],
          postedAt: j.updated_at
            ? new Date(String(j.updated_at)).toISOString()
            : new Date().toISOString(),
          sourceIsRemoteBoard: /remote/i.test(loc),
          isIndiaTechSource: isIndiaLoc,
          isMiddleEastSource: isMeLoc,
        };
      });
    })
  );

  const jobs: RawJob[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") {
      jobs.push(...r.value);
    }
  }
  return jobs;
}

// 6b. Fortune 500, Indian IT Services & Middle East Hubs (SmartRecruiters Public Boards)
const SMARTRECRUITERS_COMPANIES: Array<{
  slug: string;
  name: string;
  label: string;
  countries: Array<{ code: string; isIndia?: boolean; isMe?: boolean }>;
}> = [
  {
    slug: "BoschGroup",
    name: "Bosch Global Software (IT Services / F500)",
    label: "Bosch",
    countries: [
      { code: "in", isIndia: true },
      { code: "ae", isMe: true },
      { code: "sa", isMe: true },
      { code: "us" },
    ],
  },
  {
    slug: "Sutherland",
    name: "Sutherland (IT Services)",
    label: "Sutherland",
    countries: [
      { code: "in", isIndia: true },
      { code: "ae", isMe: true },
      { code: "eg", isMe: true },
      { code: "jo", isMe: true },
      { code: "us" },
    ],
  },
  {
    slug: "Endava",
    name: "Endava (IT Consulting & Services)",
    label: "Endava",
    countries: [
      { code: "in", isIndia: true },
      { code: "ae", isMe: true },
      { code: "sa", isMe: true },
      { code: "us" },
    ],
  },
  {
    slug: "DeliveryHero",
    name: "Delivery Hero / Talabat (MENA Tech)",
    label: "Talabat/DH",
    countries: [
      { code: "ae", isMe: true },
      { code: "sa", isMe: true },
      { code: "qa", isMe: true },
      { code: "eg", isMe: true },
      { code: "jo", isMe: true },
      { code: "kw", isMe: true },
    ],
  },
  {
    slug: "WesternDigital",
    name: "Western Digital (Fortune 500)",
    label: "WesternDigital",
    countries: [
      { code: "in", isIndia: true },
      { code: "us" },
    ],
  },
  {
    slug: "Continental",
    name: "Continental (Fortune 500)",
    label: "Continental",
    countries: [
      { code: "in", isIndia: true },
      { code: "us" },
    ],
  },
  {
    slug: "AveryDennison",
    name: "Avery Dennison (Fortune 500)",
    label: "AveryDennison",
    countries: [
      { code: "in", isIndia: true },
      { code: "ae", isMe: true },
      { code: "us" },
    ],
  },
];

async function fetchSmartRecruitersBoards(): Promise<RawJob[]> {
  const queries: Array<{
    slug: string;
    name: string;
    label: string;
    country: string;
    isIndia?: boolean;
    isMe?: boolean;
  }> = [];

  for (const co of SMARTRECRUITERS_COMPANIES) {
    for (const c of co.countries) {
      queries.push({
        slug: co.slug,
        name: co.name,
        label: co.label,
        country: c.code,
        isIndia: c.isIndia,
        isMe: c.isMe,
      });
    }
  }

  const results = await Promise.allSettled(
    queries.map(async (q) => {
      const limit = q.isIndia || q.isMe ? 80 : 50;
      const url = `https://api.smartrecruiters.com/v1/companies/${q.slug}/postings?limit=${limit}&country=${q.country}`;
      const data = await fetchJsonWithTimeout(url);
      if (!Array.isArray(data?.content)) return [];
      return data.content.map((p: Record<string, unknown>) => {
        const locObj = (p.location || {}) as Record<string, unknown>;
        const locParts = [locObj.city, locObj.region, locObj.country].filter(Boolean).map(String);
        const isRemote = Boolean(locObj.remote);
        const countryFallback =
          q.country === "in"
            ? "India"
            : q.country === "ae"
            ? "Dubai, UAE"
            : q.country === "sa"
            ? "Riyadh, Saudi Arabia"
            : q.country === "qa"
            ? "Doha, Qatar"
            : q.country === "eg"
            ? "Cairo, Egypt"
            : q.country === "jo"
            ? "Amman, Jordan"
            : q.country === "kw"
            ? "Kuwait"
            : "USA";
        const locationRaw =
          (locParts.join(", ") || countryFallback) + (isRemote ? " (Remote)" : "");
        return {
          title: String(p.name || ""),
          company: q.name,
          source: `Enterprise / IT Services (${q.label})`,
          applyUrl: `https://jobs.smartrecruiters.com/${q.slug}/${String(p.id || "")}`,
          locationRaw,
          description: `${String(p.name || "")} — ${String(
            ((p.department || {}) as Record<string, unknown>).label || ""
          )} — ${locationRaw}`,
          tags: [String(((p.department || {}) as Record<string, unknown>).label || "")].filter(
            Boolean
          ),
          postedAt: p.releasedDate
            ? new Date(String(p.releasedDate)).toISOString()
            : new Date().toISOString(),
          sourceIsRemoteBoard: isRemote,
          isIndiaTechSource: Boolean(q.isIndia),
          isMiddleEastSource: Boolean(q.isMe),
        } as RawJob;
      });
    })
  );

  const jobs: RawJob[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") {
      jobs.push(...r.value);
    }
  }
  return jobs;
}

// 6c. Top Global AI & Tech Ashby Boards (OpenAI, Perplexity, Notion, Cohere, ElevenLabs, Ramp, LangChain, Supabase)
const ASHBY_COMPANIES = [
  { slug: "openai", name: "OpenAI" },
  { slug: "perplexity", name: "Perplexity" },
  { slug: "notion", name: "Notion" },
  { slug: "cohere", name: "Cohere" },
  { slug: "elevenlabs", name: "ElevenLabs" },
  { slug: "ramp", name: "Ramp" },
  { slug: "langchain", name: "LangChain" },
  { slug: "supabase", name: "Supabase" },
  { slug: "cognition", name: "Cognition AI" },
  { slug: "modal", name: "Modal" },
  { slug: "replit", name: "Replit" },
  { slug: "vanta", name: "Vanta" },
];

async function fetchAshbyBoards(): Promise<RawJob[]> {
  const results = await Promise.allSettled(
    ASHBY_COMPANIES.map(async (co) => {
      const data = await fetchJsonWithTimeout(
        `https://api.ashbyhq.com/posting-api/job-board/${co.slug}`
      );
      if (!Array.isArray(data?.jobs)) return [];

      const relevant = (data.jobs as Array<Record<string, unknown>>)
        .filter((j) => {
          const loc = String(j.location || "");
          return (
            Boolean(j.isRemote) ||
            INDIA_LOC_REGEX.test(loc) ||
            MIDDLE_EAST_LOC_REGEX.test(loc) ||
            /remote|anywhere|global/i.test(loc)
          );
        })
        .slice(0, 30);

      return relevant.map((j) => {
        const loc = String(j.location || (j.isRemote ? "Remote" : "Global"));
        return {
          title: String(j.title || ""),
          company: co.name,
          source: `Top AI/Tech (${co.name})`,
          applyUrl: String(j.applyUrl || j.jobUrl || ""),
          locationRaw: j.isRemote && !/remote/i.test(loc) ? `${loc} (Remote)` : loc,
          description: String(j.descriptionPlain || j.department || ""),
          tags: j.department ? [String(j.department)] : [],
          postedAt: j.publishedAt
            ? new Date(String(j.publishedAt)).toISOString()
            : new Date().toISOString(),
          sourceIsRemoteBoard: Boolean(j.isRemote),
          isIndiaTechSource: INDIA_LOC_REGEX.test(loc),
          isMiddleEastSource: MIDDLE_EAST_LOC_REGEX.test(loc),
        } as RawJob;
      });
    })
  );

  const jobs: RawJob[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") {
      jobs.push(...r.value);
    }
  }
  return jobs;
}

// 7. Optional Adzuna India API (Hybrid / Remote IT jobs across India)
async function fetchAdzuna(): Promise<RawJob[]> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) return [];

  const queries = [
    "EDI MFT",
    "software engineer",
    "data engineer",
    "devops",
    "ai engineer",
    "data analyst",
  ];

  const results = await Promise.allSettled(
    queries.map((q) =>
      fetchJsonWithTimeout(
        `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${encodeURIComponent(
          appId
        )}&app_key=${encodeURIComponent(appKey)}&results_per_page=15&what=${encodeURIComponent(
          q
        )}&max_days_old=3&content-type=application/json`
      )
    )
  );

  const jobs: RawJob[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && Array.isArray(r.value?.results)) {
      for (const j of r.value.results) {
        jobs.push({
          title: j.title || "",
          company: j.company?.display_name || "Unknown",
          source: "Adzuna India",
          applyUrl: j.redirect_url || "",
          locationRaw: j.location?.display_name || "India",
          description: j.description || "",
          tags: j.category?.label ? [j.category.label] : [],
          postedAt: j.created ? new Date(j.created).toISOString() : new Date().toISOString(),
          sourceIsRemoteBoard: false,
          isIndiaTechSource: true,
        });
      }
    }
  }
  return jobs;
}

// 8. Optional JSearch / RapidAPI (Google for Jobs — Global & India Tech)
async function fetchJSearch(): Promise<RawJob[]> {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) return [];

  const queries = [
    "US remote EDI MFT India",
    "IT software data devops AI engineer India hybrid remote",
  ];

  const results = await Promise.allSettled(
    queries.map((q) =>
      fetchJsonWithTimeout(
        `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(
          q
        )}&page=1&num_pages=1&date_posted=3days`,
        {
          "x-rapidapi-key": apiKey,
          "x-rapidapi-host": "jsearch.p.rapidapi.com",
        }
      )
    )
  );

  const jobs: RawJob[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && Array.isArray(r.value?.data)) {
      for (const j of r.value.data) {
        const loc = [j.job_city, j.job_country].filter(Boolean).join(", ") || "Remote";
        jobs.push({
          title: j.job_title || "",
          company: j.employer_name || "Unknown",
          companyLogo: j.employer_logo || undefined,
          source: "Google Jobs (JSearch)",
          applyUrl: j.job_apply_link || "",
          locationRaw: loc,
          description: j.job_description || "",
          tags: [],
          postedAt: j.job_posted_at_datetime_utc || new Date().toISOString(),
          sourceIsRemoteBoard: Boolean(j.job_is_remote),
          isIndiaTechSource: INDIA_LOC_REGEX.test(loc),
        });
      }
    }
  }
  return jobs;
}

export async function runAllConnectors(
  settings: AlertSettings,
  existingByHash: Map<string, JobListing>
): Promise<{ jobs: JobListing[]; stats: ConnectorResult[] }> {
  const connectors: Array<{ name: string; fn: () => Promise<RawJob[]> }> = [
    { name: "Remotive (Worldwide)", fn: fetchRemotive },
    { name: "Jobicy (Global)", fn: fetchJobicyWorldwide },
    { name: "Himalayas", fn: fetchHimalayas },
    { name: "RemoteOK", fn: fetchRemoteOk },
    { name: "Arbeitnow (Global/EU)", fn: fetchArbeitnow },
    { name: "Working Nomads", fn: fetchWorkingNomads },
    { name: "We Work Remotely", fn: fetchWeWorkRemotely },
    { name: "Direct ATS (Global, India & Middle East)", fn: fetchGreenhouseBoards },
    { name: "IT Services & Fortune 500 (Bosch, Sutherland, Endava, Talabat)", fn: fetchSmartRecruitersBoards },
    { name: "Top AI & Tech (OpenAI, Notion, Cohere, etc.)", fn: fetchAshbyBoards },
  ];

  if (process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY) {
    connectors.push({ name: "Adzuna India", fn: fetchAdzuna });
  }
  if (process.env.RAPIDAPI_KEY) {
    connectors.push({ name: "Google Jobs (JSearch)", fn: fetchJSearch });
  }

  const settled = await Promise.allSettled(connectors.map((c) => c.fn()));
  const stats: ConnectorResult[] = [];
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  // Strict 7-day freshness cutoff (168 hours)
  const maxAgeHours = Math.min(Math.max(settings.maxJobAgeHours || 168, 24), 168);
  const cutoffMs = nowMs - maxAgeHours * 60 * 60 * 1000;

  // Prune existing jobs older than 7 days unless user saved/applied to them
  const deduped = new Map<string, JobListing>();
  for (const [hash, job] of existingByHash.entries()) {
    const postedMs = new Date(job.postedAt).getTime();
    if (
      job.status === "saved" ||
      job.status === "applied" ||
      (!Number.isNaN(postedMs) && postedMs >= cutoffMs)
    ) {
      deduped.set(hash, job);
    }
  }

  for (let i = 0; i < connectors.length; i++) {
    const conn = connectors[i];
    const outcome = settled[i];

    if (outcome.status === "rejected") {
      stats.push({
        source: conn.name,
        fetched: 0,
        accepted: 0,
        error: outcome.reason instanceof Error ? outcome.reason.message : "Fetch failed",
      });
      continue;
    }

    const rawJobs = outcome.value;
    let accepted = 0;

    for (const raw of rawJobs) {
      if (!raw.title || !raw.applyUrl) continue;

      const cleanDesc = stripHtml(raw.description || "");
      const tracks = classifyTracks(raw.title, cleanDesc, raw.tags || []);
      if (tracks.length === 0) continue;

      const lowerAll = `${raw.title} ${raw.company} ${cleanDesc.slice(0, 600)}`.toLowerCase();
      if (
        settings.excludeKeywords.some(
          (kw) => kw.trim() && lowerAll.includes(kw.trim().toLowerCase())
        )
      ) {
        continue;
      }

      const postedTime = new Date(raw.postedAt).getTime();
      if (Number.isNaN(postedTime) || postedTime < cutoffMs) {
        continue;
      }

      const locInfo = classifyLocationAndRegion({
        locationRaw: raw.locationRaw,
        title: raw.title,
        description: cleanDesc,
        sourceIsRemoteBoard: raw.sourceIsRemoteBoard,
        isIndiaTechSource: raw.isIndiaTechSource,
        isMiddleEastSource: raw.isMiddleEastSource,
      });

      const { level: experienceLevel, label: experienceLabel } = classifyExperienceLevel(
        raw.title,
        cleanDesc
      );

      const canonicalHash = computeCanonicalHash(raw.company, raw.title);
      const existing = deduped.get(canonicalHash);

      const skills = extractSkills(
        `${raw.title} ${(raw.tags || []).join(" ")} ${cleanDesc.slice(0, 1500)}`
      );
      const descriptionSnippet = cleanDesc.slice(0, 260) + (cleanDesc.length > 260 ? "..." : "");
      const matchScore = computeMatchScore(
        {
          title: raw.title,
          descriptionSnippet,
          tracks,
          remoteScope: locInfo.remoteScope,
          salaryText: raw.salaryText,
          source: raw.source,
          postedAt: raw.postedAt,
        },
        settings
      );

      if (existing) {
        if (raw.source.startsWith("Greenhouse") && !existing.source.startsWith("Greenhouse")) {
          deduped.set(canonicalHash, {
            ...existing,
            applyUrl: raw.applyUrl,
            source: raw.source,
            region: locInfo.region,
            workMode: locInfo.workMode,
            indiaCity: locInfo.indiaCity,
            middleEastHub: locInfo.middleEastHub,
            remoteScope: locInfo.remoteScope,
            experienceLevel,
            experienceLabel,
            matchScore,
          });
        }
        continue;
      }

      deduped.set(canonicalHash, {
        id: canonicalHash,
        canonicalHash,
        title: raw.title.trim(),
        company: raw.company.trim(),
        companyLogo: raw.companyLogo,
        source: raw.source,
        applyUrl: raw.applyUrl,
        locationRaw: raw.locationRaw || "Worldwide",
        remoteScope: locInfo.remoteScope,
        region: locInfo.region,
        workMode: locInfo.workMode,
        indiaCity: locInfo.indiaCity,
        middleEastHub: locInfo.middleEastHub,
        experienceLevel,
        experienceLabel,
        tracks,
        primaryTrack: tracks[0],
        skills,
        salaryText: raw.salaryText,
        descriptionSnippet,
        postedAt: Number.isNaN(postedTime) ? nowIso : new Date(postedTime).toISOString(),
        discoveredAt: nowIso,
        matchScore,
        status: "new",
      });
      accepted++;
    }

    stats.push({
      source: conn.name,
      fetched: rawJobs.length,
      accepted,
    });
  }

  const sortedJobs = Array.from(deduped.values()).sort((a, b) => {
    const timeDiff = new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
    if (Math.abs(timeDiff) > 6 * 60 * 60 * 1000) return timeDiff;
    return b.matchScore - a.matchScore;
  });

  return { jobs: sortedJobs, stats };
}
