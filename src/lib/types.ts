export type JobTrack =
  | "software-engineering"
  | "data-engineering"
  | "edi-mft"
  | "devops-cloud"
  | "data-analyst"
  | "ai-engineering"
  | "other-it";

export type ExperienceLevel = "entry-level" | "experienced-3plus";

export type RemoteEligibility =
  | "india-confirmed"
  | "global-us-remote"
  | "worldwide-other"
  | "india-local"
  | "middle-east-local";

export type JobRegion = "us-remote-india" | "worldwide-remote" | "india-tech" | "middle-east";

export type WorkMode = "remote" | "hybrid" | "onsite";

export type JobStatus = "new" | "saved" | "applied" | "dismissed";

export interface JobListing {
  id: string;
  canonicalHash: string;
  title: string;
  company: string;
  companyLogo?: string;
  source: string;
  applyUrl: string;
  locationRaw: string;
  remoteScope: RemoteEligibility;
  region: JobRegion;
  workMode: WorkMode;
  indiaCity?: string;
  middleEastHub?: string;
  experienceLevel: ExperienceLevel;
  experienceLabel: string;
  tracks: JobTrack[];
  primaryTrack: JobTrack;
  skills: string[];
  salaryText?: string;
  descriptionSnippet: string;
  postedAt: string;
  discoveredAt: string;
  matchScore: number;
  status: JobStatus;
  notifiedInDigestDate?: string;
}

export interface AlertSettings {
  recipientEmail: string;
  timezone: string;
  alertHour: number;
  alertMinute: number;
  scheduleEnabled: boolean;
  indiaRemoteOnly: boolean;
  enabledExperienceLevels: ExperienceLevel[];
  enabledTracks: JobTrack[];
  includeKeywords: string[];
  excludeKeywords: string[];
  maxJobAgeHours: number;
}

export interface AlertLog {
  id: string;
  digestDate: string;
  sentAt: string;
  recipientEmail: string;
  jobCount: number;
  deliveryMethod: "resend" | "smtp" | "preview-only";
  status: "sent" | "failed" | "skipped-empty";
  message: string;
}

export interface ConnectorResult {
  source: string;
  fetched: number;
  accepted: number;
  error?: string;
}

export interface StoreData {
  settings: AlertSettings;
  jobs: JobListing[];
  alertLogs: AlertLog[];
  lastSyncAt?: string;
  lastSyncStats: ConnectorResult[];
}

export const JOB_TRACK_LABELS: Record<JobTrack, string> = {
  "software-engineering": "Software Engineering",
  "data-engineering": "Data Engineering",
  "edi-mft": "EDI / MFT Integration",
  "devops-cloud": "DevOps & Cloud",
  "data-analyst": "Data Analyst / BI",
  "ai-engineering": "AI / ML Engineering",
  "other-it": "Other IT (Security / QA / SysAdmin)",
};

export const EXPERIENCE_LEVEL_LABELS: Record<ExperienceLevel, string> = {
  "entry-level": "Entry Level (0–2 Years)",
  "experienced-3plus": "3+ Years Experience",
};

export const US_TIMEZONES = [
  { value: "America/New_York", label: "US Eastern (ET — New York)" },
  { value: "America/Chicago", label: "US Central (CT — Chicago)" },
  { value: "America/Denver", label: "US Mountain (MT — Denver)" },
  { value: "America/Los_Angeles", label: "US Pacific (PT — Los Angeles)" },
  { value: "America/Phoenix", label: "US Arizona (MST — Phoenix)" },
  { value: "Asia/Kolkata", label: "India Standard Time (IST)" },
];
