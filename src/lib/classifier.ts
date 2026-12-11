import crypto from "crypto";
import {
  AlertSettings,
  ExperienceLevel,
  JobRegion,
  JobTrack,
  RemoteEligibility,
  WorkMode,
} from "./types";

const TRACK_PATTERNS: Record<JobTrack, RegExp[]> = {
  "edi-mft": [
    /\bedi\b/i,
    /\bmft\b/i,
    /managed file transfer/i,
    /electronic data interchange/i,
    /\bx12\b/i,
    /\bedifact\b/i,
    /\bas2\b/i,
    /ibm sterling/i,
    /sterling b2b/i,
    /\baxway\b/i,
    /\bcleo\b/i,
    /goanywhere/i,
    /\bboomi\b/i,
    /b2b integration/i,
    /\bhl7\b/i,
    /\bfhir\b/i,
    /\bsftp\b/i,
    /\bmulesoft\b/i,
    /biztalk/i,
    /seeburger/i,
    /opentext.*edi/i,
    /sps commerce/i,
  ],
  "ai-engineering": [
    /\bai engineer/i,
    /\bml engineer/i,
    /machine learning/i,
    /\bllm\b/i,
    /\bgenai\b/i,
    /generative ai/i,
    /artificial intelligence/i,
    /deep learning/i,
    /\bmlops\b/i,
    /applied ai/i,
    /agentic/i,
    /\bnlp\b/i,
    /computer vision/i,
    /data scientist/i,
    /ai researcher/i,
    /ai platform/i,
  ],
  "data-engineering": [
    /data engineer/i,
    /analytics engineer/i,
    /\betl\b/i,
    /\belt\b/i,
    /\bdatabricks\b/i,
    /\bsnowflake\b/i,
    /\bairflow\b/i,
    /\bspark\b/i,
    /\bkafka\b/i,
    /\bdbt\b/i,
    /data pipeline/i,
    /data platform/i,
    /data warehouse/i,
    /big data/i,
  ],
  "devops-cloud": [
    /\bdevops\b/i,
    /\bsre\b/i,
    /site reliability/i,
    /cloud engineer/i,
    /platform engineer/i,
    /infrastructure engineer/i,
    /\bkubernetes\b/i,
    /\bterraform\b/i,
    /aws engineer/i,
    /azure engineer/i,
    /gcp engineer/i,
    /devsecops/i,
    /release engineer/i,
    /ci\/cd/i,
  ],
  "data-analyst": [
    /data analyst/i,
    /business intelligence/i,
    /\bbi analyst/i,
    /\bbi developer/i,
    /analytics specialist/i,
    /product analyst/i,
    /reporting analyst/i,
    /sql analyst/i,
    /\btableau\b/i,
    /power bi/i,
    /\blooker\b/i,
  ],
  "software-engineering": [
    /software engineer/i,
    /software developer/i,
    /full[\s-]?stack/i,
    /front[\s-]?end/i,
    /back[\s-]?end/i,
    /web developer/i,
    /mobile engineer/i,
    /ios engineer/i,
    /android engineer/i,
    /react developer/i,
    /node\.?js/i,
    /python developer/i,
    /java developer/i,
    /\.net developer/i,
    /golang/i,
    /staff engineer/i,
    /principal engineer/i,
    /systems engineer/i,
    /application developer/i,
    /solutions engineer/i,
    /solutions architect/i,
    /integration engineer/i,
    /engineering manager/i,
    /blockchain engineer/i,
    /smart contract/i,
    /technical lead/i,
  ],
  "other-it": [
    /cybersecurity/i,
    /security engineer/i,
    /information security/i,
    /qa engineer/i,
    /quality assurance/i,
    /\bsdet\b/i,
    /test automation/i,
    /network engineer/i,
    /system administrator/i,
    /sysadmin/i,
    /it support/i,
    /technical support/i,
    /support engineer/i,
    /it manager/i,
    /help desk/i,
    /database administrator/i,
    /\bdba\b/i,
    /salesforce/i,
    /servicenow/i,
    /sap /i,
    /erp /i,
  ],
};

const SKILL_KEYWORDS = [
  "Python", "TypeScript", "JavaScript", "Java", "C#", ".NET", "Go", "Rust", "SQL",
  "React", "Next.js", "Node.js", "AWS", "Azure", "GCP", "Docker", "Kubernetes",
  "Terraform", "Snowflake", "Databricks", "Spark", "Kafka", "Airflow", "dbt",
  "Tableau", "Power BI", "PyTorch", "LLM", "LangChain", "RAG", "OpenAI",
  "EDI", "MFT", "X12", "EDIFACT", "AS2", "SFTP", "Sterling", "Axway", "Cleo",
  "Boomi", "MuleSoft", "HL7", "FHIR", "Linux", "CI/CD", "PostgreSQL", "GraphQL",
];

const INDIA_CITIES: Array<{ name: string; re: RegExp }> = [
  { name: "Bengaluru", re: /\b(bengaluru|bangalore)\b/i },
  { name: "Hyderabad", re: /\bhyderabad\b/i },
  { name: "Pune", re: /\bpune\b/i },
  { name: "Chennai", re: /\bchennai\b/i },
  { name: "Mumbai", re: /\b(mumbai|navi mumbai)\b/i },
  { name: "NCR (Gurugram/Noida)", re: /\b(gurugram|gurgaon|noida|new delhi|delhi ncr)\b/i },
  { name: "Kolkata", re: /\bkolkata\b/i },
  { name: "Ahmedabad", re: /\bahmedabad\b/i },
  { name: "Kochi", re: /\b(kochi|cochin)\b/i },
];

const INDIA_EXCLUDED_PATTERNS = [
  /\bus only\b/i,
  /\busa only\b/i,
  /\bunited states only\b/i,
  /\bmust (be located|reside|live) in the (us|u\.s\.|united states)\b/i,
  /\bus citizens? only\b/i,
  /\bu\.s\. citizenship required\b/i,
  /\bsecurity clearance\b/i,
  /\bno international\b/i,
  /\bnorth america only\b/i,
  /\bamericas only\b/i,
  /\buk only\b/i,
  /\beu only\b/i,
  /\beurope only\b/i,
  /\bemea only\b/i,
  /\bcanada only\b/i,
  /\blatam only\b/i,
];

const INDIA_CONFIRMED_PATTERNS = [
  /\bindia\b/i,
  /\bworldwide\b/i,
  /\banywhere\b/i,
  /\bglobal\b/i,
  /\bapac\b/i,
  /\basia\b/i,
  /\binternational\b/i,
  /\bist\b/i,
  /^remote$/i,
];

export function stripHtml(input: string): string {
  return input
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const MIDDLE_EAST_HUBS: Array<{ name: string; re: RegExp }> = [
  { name: "UAE (Dubai / Abu Dhabi)", re: /\b(uae|u\.a\.e\.?|united arab emirates|dubai|abu dhabi|sharjah)\b/i },
  { name: "Saudi Arabia (Riyadh / Jeddah)", re: /\b(saudi arabia|saudi|ksa|riyadh|jeddah|dammam|neom|khobar)\b/i },
  { name: "Qatar (Doha)", re: /\b(qatar|doha)\b/i },
  { name: "Bahrain / Kuwait / Oman", re: /\b(bahrain|manama|kuwait|oman|muscat)\b/i },
  { name: "Jordan / Egypt / MENA", re: /\b(jordan|amman|egypt|cairo|mena|middle east|gulf|gcc)\b/i },
];

export function detectMiddleEastHub(locationRaw: string): string | undefined {
  for (const h of MIDDLE_EAST_HUBS) {
    if (h.re.test(locationRaw)) return h.name;
  }
  return undefined;
}

export function detectIndiaCity(locationRaw: string): string | undefined {
  for (const c of INDIA_CITIES) {
    if (c.re.test(locationRaw)) return c.name;
  }
  if (/\bindia\b/i.test(locationRaw)) return "Remote / Pan-India";
  return undefined;
}

export function classifyWorkMode(
  locationRaw: string,
  title: string,
  description: string,
  sourceIsRemoteBoard: boolean
): WorkMode {
  const locTitle = `${locationRaw} ${title}`;
  if (/\bhybrid\b/i.test(locTitle)) return "hybrid";
  if (/\bremote\b/i.test(locTitle) || sourceIsRemoteBoard) return "remote";
  if (/\bhybrid\b/i.test(description.slice(0, 800))) return "hybrid";
  if (/\b(work from home|wfh|fully remote|100% remote)\b/i.test(description.slice(0, 800))) {
    return "remote";
  }
  return "onsite";
}

/**
 * Classifies every IT job across:
 * 1. "india-tech" — India tech companies / India hubs (Remote, Hybrid, or On-site in India)
 * 2. "us-remote-india" — US / Global remote roles workable from India
 * 3. "worldwide-remote" — Remote roles from anywhere else in the world (US, EU, UK, APAC, LATAM, etc.)
 */
export function classifyLocationAndRegion(params: {
  locationRaw: string;
  title: string;
  description: string;
  sourceIsRemoteBoard: boolean;
  isIndiaTechSource?: boolean;
  isMiddleEastSource?: boolean;
}): {
  region: JobRegion;
  remoteScope: RemoteEligibility;
  workMode: WorkMode;
  indiaCity?: string;
  middleEastHub?: string;
} {
  const {
    locationRaw,
    title,
    description,
    sourceIsRemoteBoard,
    isIndiaTechSource,
    isMiddleEastSource,
  } = params;
  const loc = (locationRaw || "").trim();
  const indiaCity = detectIndiaCity(loc);
  const middleEastHub = detectMiddleEastHub(loc);
  const workMode = classifyWorkMode(loc, title, description, sourceIsRemoteBoard);

  // 1. Middle East tech companies or Middle East locations (UAE, KSA, Qatar, Bahrain, Kuwait, Oman, MENA)
  if (isMiddleEastSource || middleEastHub) {
    return {
      region: "middle-east",
      remoteScope: "middle-east-local",
      workMode,
      middleEastHub: middleEastHub || "MENA / Middle East",
    };
  }

  // 2. India tech company or explicitly India location (Hybrid, Remote, or On-site)
  if (isIndiaTechSource || indiaCity) {
    return {
      region: "india-tech",
      remoteScope: workMode === "remote" ? "india-confirmed" : "india-local",
      workMode,
      indiaCity: indiaCity || "Remote / Pan-India",
    };
  }

  // 2. Check if US/Global remote job is workable from India
  const combined = `${loc} ${title} ${description.slice(0, 1200)}`;
  const blockedForIndia = INDIA_EXCLUDED_PATTERNS.some((re) => re.test(combined));

  if (!blockedForIndia && (!loc || INDIA_CONFIRMED_PATTERNS.some((re) => re.test(loc)))) {
    return {
      region: "us-remote-india",
      remoteScope: "india-confirmed",
      workMode: "remote",
    };
  }

  // 3. US-labeled remote without explicit residency block
  if (!blockedForIndia && /\b(usa|united states|u\.s\.|us remote)\b/i.test(loc)) {
    return {
      region: "us-remote-india",
      remoteScope: "global-us-remote",
      workMode: "remote",
    };
  }

  // 4. Worldwide remote (Europe, UK, Canada, APAC, US-only, Global, etc.)
  return {
    region: "worldwide-remote",
    remoteScope: "worldwide-other",
    workMode,
  };
}

const ENTRY_TITLE_PATTERNS = [
  /\bjunior\b/i,
  /\bjr\.?\b/i,
  /\bentry[\s-]?level\b/i,
  /\bassociate\b/i,
  /\bnew grad\b/i,
  /\bgraduate\b/i,
  /\bintern\b/i,
  /\binternship\b/i,
  /\btrainee\b/i,
  /\bfresher\b/i,
  /\bearly career\b/i,
  /\blevel\s*1\b/i,
  /\bl1\b/i,
  /\bsde[\s-]?1\b/i,
  /\bengineer\s+i\b/i,
  /\banalyst\s+i\b/i,
  /\bdeveloper\s+i\b/i,
];

const SENIOR_TITLE_PATTERNS = [
  /\bsenior\b/i,
  /\bsr\.?\b/i,
  /\bstaff\b/i,
  /\bprincipal\b/i,
  /\blead\b/i,
  /\barchitect\b/i,
  /\bmanager\b/i,
  /\bdirector\b/i,
  /\bhead of\b/i,
  /\bvp\b/i,
  /\bmid[\s-]?level\b/i,
  /\bsde[\s-]?[23]\b/i,
  /\b(ii|iii|iv|v)\b/,
  /\bl[34567]\b/i,
];

export function classifyExperienceLevel(
  title: string,
  description: string
): { level: ExperienceLevel; label: string } {
  if (ENTRY_TITLE_PATTERNS.some((re) => re.test(title))) {
    return { level: "entry-level", label: "Entry Level (0–2 yrs)" };
  }
  if (SENIOR_TITLE_PATTERNS.some((re) => re.test(title))) {
    return { level: "experienced-3plus", label: "3+ Years Exp" };
  }

  const desc = description.slice(0, 2500);
  const yearMatches = Array.from(
    desc.matchAll(
      /(\d{1,2})\s*(?:\+|to|-|–)?\s*(?:\d{1,2})?\s*\+?\s*years?\s+(?:of\s+)?(?:relevant\s+|professional\s+|industry\s+|hands-on\s+)?experience/gi
    )
  );

  if (yearMatches.length > 0) {
    const minYears = Math.min(
      ...yearMatches
        .map((m) => Number(m[1]))
        .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 20)
    );
    if (minYears <= 2) {
      return { level: "entry-level", label: `Entry Level (${minYears}–2 yrs)` };
    }
    return { level: "experienced-3plus", label: `${minYears}+ Years Exp` };
  }

  if (
    /\b(entry[\s-]?level|0-2 years|0–2 years|1-2 years|new grad|recent graduate|early career|fresher)\b/i.test(
      desc
    )
  ) {
    return { level: "entry-level", label: "Entry Level (0–2 yrs)" };
  }

  return { level: "experienced-3plus", label: "3+ Years Exp" };
}

export function classifyTracks(title: string, description: string, tags: string[] = []): JobTrack[] {
  const titleAndTags = `${title} ${tags.join(" ")}`;
  const fullText = `${titleAndTags} ${description.slice(0, 1200)}`;
  const matched: JobTrack[] = [];

  const order: JobTrack[] = [
    "edi-mft",
    "ai-engineering",
    "data-engineering",
    "devops-cloud",
    "data-analyst",
    "software-engineering",
    "other-it",
  ];

  for (const track of order) {
    const patterns = TRACK_PATTERNS[track];
    const targetText = track === "edi-mft" ? fullText : titleAndTags;
    if (patterns.some((re) => re.test(targetText))) {
      matched.push(track);
    }
  }

  if (
    matched.length === 0 &&
    /\b(engineer|developer|architect|analyst|administrator|devops|sre|sde)\b/i.test(title)
  ) {
    for (const track of order) {
      if (TRACK_PATTERNS[track].some((re) => re.test(fullText))) {
        matched.push(track);
        break;
      }
    }
  }

  return matched;
}

export function extractSkills(text: string): string[] {
  const found: string[] = [];
  for (const skill of SKILL_KEYWORDS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`, "i");
    if (re.test(text)) {
      found.push(skill);
    }
    if (found.length >= 8) break;
  }
  return found;
}

export function computeCanonicalHash(company: string, title: string): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  return crypto
    .createHash("sha256")
    .update(`${norm(company)}::${norm(title)}`)
    .digest("hex")
    .slice(0, 16);
}

export function computeMatchScore(
  job: {
    title: string;
    descriptionSnippet: string;
    tracks: JobTrack[];
    remoteScope: RemoteEligibility;
    salaryText?: string;
    source: string;
    postedAt: string;
  },
  settings: AlertSettings
): number {
  let score = 50;

  const enabledSet = new Set(settings.enabledTracks);
  if (job.tracks.some((t) => enabledSet.has(t))) {
    score += 20;
  }

  if (job.remoteScope === "india-confirmed" || job.remoteScope === "india-local") {
    score += 12;
  }

  if (job.source.startsWith("Greenhouse")) {
    score += 6;
  }

  if (job.salaryText) {
    score += 5;
  }

  const ageHours = (Date.now() - new Date(job.postedAt).getTime()) / (1000 * 60 * 60);
  if (ageHours <= 24) {
    score += 7;
  }

  const text = `${job.title} ${job.descriptionSnippet}`.toLowerCase();
  for (const kw of settings.includeKeywords) {
    if (kw.trim() && text.includes(kw.trim().toLowerCase())) {
      score += 5;
    }
  }

  return Math.min(100, Math.max(10, score));
}
