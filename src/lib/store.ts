import fs from "fs/promises";
import path from "path";
import {
  classifyExperienceLevel,
  classifyLocationAndRegion,
  stripHtml,
} from "./classifier";
import { AlertSettings, JobListing, StoreData } from "./types";

const DATA_DIR =
  process.env.VERCEL === "1" ? "/tmp/orbithire-data" : path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

export const DEFAULT_SETTINGS: AlertSettings = {
  recipientEmail: process.env.RECIPIENT_EMAIL || "",
  timezone: "America/New_York",
  alertHour: 21,
  alertMinute: 0,
  scheduleEnabled: true,
  indiaRemoteOnly: true,
  enabledExperienceLevels: ["entry-level", "experienced-3plus"],
  enabledTracks: [
    "software-engineering",
    "data-engineering",
    "edi-mft",
    "devops-cloud",
    "data-analyst",
    "ai-engineering",
    "other-it",
  ],
  includeKeywords: ["EDI", "MFT", "Python", "AWS", "Snowflake", "Kubernetes", "LLM"],
  excludeKeywords: ["unpaid", "commission only"],
  maxJobAgeHours: 168,
};

function createDefaultStore(): StoreData {
  return {
    settings: { ...DEFAULT_SETTINGS },
    jobs: [],
    alertLogs: [],
    lastSyncStats: [],
  };
}

function migrateJob(raw: Partial<JobListing>): JobListing {
  const cleanSnippet = stripHtml(raw.descriptionSnippet || "");
  const exp =
    raw.experienceLevel && raw.experienceLabel
      ? { level: raw.experienceLevel, label: raw.experienceLabel }
      : classifyExperienceLevel(raw.title || "", cleanSnippet);

  const locInfo =
    raw.region && raw.workMode && raw.remoteScope
      ? {
          region: raw.region,
          remoteScope: raw.remoteScope,
          workMode: raw.workMode,
          indiaCity: raw.indiaCity,
          middleEastHub: raw.middleEastHub,
        }
      : classifyLocationAndRegion({
          locationRaw: raw.locationRaw || "Remote",
          title: raw.title || "",
          description: cleanSnippet,
          sourceIsRemoteBoard: !(raw.source || "").startsWith("Greenhouse"),
        });

  return {
    id: raw.id || raw.canonicalHash || `${Date.now()}`,
    canonicalHash: raw.canonicalHash || raw.id || `${Date.now()}`,
    title: raw.title || "Untitled Role",
    company: raw.company || "Unknown",
    companyLogo: raw.companyLogo,
    source: raw.source || "Unknown",
    applyUrl: raw.applyUrl || "#",
    locationRaw: raw.locationRaw || "Remote",
    remoteScope: locInfo.remoteScope,
    region: locInfo.region,
    workMode: locInfo.workMode,
    indiaCity: locInfo.indiaCity,
    middleEastHub: locInfo.middleEastHub,
    experienceLevel: exp.level,
    experienceLabel: exp.label,
    tracks:
      Array.isArray(raw.tracks) && raw.tracks.length > 0 ? raw.tracks : ["software-engineering"],
    primaryTrack: raw.primaryTrack || "software-engineering",
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    salaryText: raw.salaryText,
    descriptionSnippet: cleanSnippet,
    postedAt: raw.postedAt || new Date().toISOString(),
    discoveredAt: raw.discoveredAt || new Date().toISOString(),
    matchScore: typeof raw.matchScore === "number" ? raw.matchScore : 60,
    status: raw.status || "new",
    notifiedInDigestDate: raw.notifiedInDigestDate,
  };
}

let writeQueue = Promise.resolve();

export async function readStore(): Promise<StoreData> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const settings = { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) };
    const maxAgeHours = Math.min(Math.max(settings.maxJobAgeHours || 168, 24), 168);
    const cutoffMs = Date.now() - maxAgeHours * 60 * 60 * 1000;
    const jobs = Array.isArray(parsed.jobs)
      ? parsed.jobs.map(migrateJob).filter((j) => {
          if (j.status === "saved" || j.status === "applied") return true;
          const postedMs = new Date(j.postedAt).getTime();
          return !Number.isNaN(postedMs) && postedMs >= cutoffMs;
        })
      : [];
    return {
      settings,
      jobs,
      alertLogs: Array.isArray(parsed.alertLogs) ? parsed.alertLogs : [],
      lastSyncAt: parsed.lastSyncAt,
      lastSyncStats: Array.isArray(parsed.lastSyncStats) ? parsed.lastSyncStats : [],
    };
  } catch {
    return createDefaultStore();
  }
}

export async function writeStore(data: StoreData): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf-8");
    await fs.rename(tmpPath, STORE_PATH);
  });
  return writeQueue;
}
