"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Flame,
  Globe2,
  GraduationCap,
  Layers,
  Mail,
  Orbit,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  AlertLog,
  AlertSettings,
  ConnectorResult,
  EXPERIENCE_LEVEL_LABELS,
  ExperienceLevel,
  JOB_TRACK_LABELS,
  JobListing,
  JobStatus,
  JobTrack,
  US_TIMEZONES,
} from "@/lib/types";
import LinkedInQuickSearch from "./LinkedInQuickSearch";

interface ApiPayload {
  settings: AlertSettings;
  jobs: JobListing[];
  alertLogs: AlertLog[];
  lastSyncAt?: string;
  lastSyncStats: ConnectorResult[];
  emailProvider: "resend" | "smtp" | "preview-only";
  extraApis: { adzuna: boolean; jsearch: boolean };
}

type TabKey = "jobs" | "tracker" | "schedule" | "preview";
type ExpFilter = "separated" | "entry-level" | "experienced-3plus";

const TRACK_KEYS: JobTrack[] = [
  "software-engineering",
  "data-engineering",
  "edi-mft",
  "devops-cloud",
  "data-analyst",
  "ai-engineering",
  "other-it",
];

const EXP_KEYS: ExperienceLevel[] = ["entry-level", "experienced-3plus"];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const hrs = Math.floor(diffMs / (1000 * 60 * 60));
  if (hrs < 1) return "Just now";
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function DashboardClient() {
  const [data, setData] = useState<ApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("jobs");

  // Filters
  const [selectedTrack, setSelectedTrack] = useState<JobTrack | "all">("all");
  const [expFilter, setExpFilter] = useState<ExpFilter>("separated");
  const [regionFilter, setRegionFilter] = useState<"all-worldwide" | "india-eligible" | "worldwide-other">("all-worldwide");
  const [freshTodayOnly, setFreshTodayOnly] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Settings form state
  const [formSettings, setFormSettings] = useState<AlertSettings | null>(null);
  const [includeKwText, setIncludeKwText] = useState("");
  const [excludeKwText, setExcludeKwText] = useState("");

  // Digest preview & toast
  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [previewSubject, setPreviewSubject] = useState<string>("");
  const [toast, setToast] = useState<string | null>(null);
  const [usClock, setUsClock] = useState<string>("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 5000);
  };

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch("/api/jobs", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`API returned HTTP ${res.status}`);
      }
      const json = (await res.json()) as ApiPayload;
      setData(json);
      setFormSettings(json.settings);
      setIncludeKwText((json.settings?.includeKeywords || []).join(", "));
      setExcludeKwText((json.settings?.excludeKeywords || []).join(", "));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load dashboard data.";
      setLoadError(msg);
      showToast(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const tz = data?.settings.timezone || "America/New_York";
    const updateClock = () => {
      try {
        const formatted = new Intl.DateTimeFormat("en-US", {
          timeZone: tz,
          weekday: "short",
          hour: "numeric",
          minute: "2-digit",
          second: "2-digit",
          timeZoneName: "short",
        }).format(new Date());
        setUsClock(formatted);
      } catch {
        setUsClock("");
      }
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, [data?.settings.timezone]);

  const handleSyncJobs = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/jobs/sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Sync failed");
      await loadData();
      showToast(
        `Search complete: ${json.summary.totalJobs} India-eligible US remote IT jobs (${json.summary.newAccepted} newly found).`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Job search failed");
    } finally {
      setSyncing(false);
    }
  };

  const handleSendOrPreviewDigest = async () => {
    setSendingDigest(true);
    try {
      const res = await fetch("/api/digest/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ syncFirst: false }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Digest failed");
      if (json.html) {
        setPreviewHtml(json.html);
        setPreviewSubject(json.subject || "");
        setActiveTab("preview");
      }
      await loadData();
      showToast(json.log?.message || "9 PM Email Digest generated.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to send digest");
    } finally {
      setSendingDigest(false);
    }
  };

  const handleUpdateJobStatus = async (id: string, status: JobStatus) => {
    if (!data) return;
    setData({
      ...data,
      jobs: data.jobs.map((j) => (j.id === id ? { ...j, status } : j)),
    });
    await fetch("/api/jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSettings) return;
    setSavingSettings(true);
    try {
      const updated: AlertSettings = {
        ...formSettings,
        includeKeywords: includeKwText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        excludeKeywords: excludeKwText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
      if (!res.ok) throw new Error("Failed to save settings");
      await loadData();
      showToast("9:00 PM US Email Alert settings saved.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingSettings(false);
    }
  };

  const activeJobs = useMemo(() => {
    if (!data) return [];
    return data.jobs.filter(
      (j) => j.status !== "dismissed" && j.region !== "india-tech" && j.region !== "middle-east"
    );
  }, [data]);

  const indiaTechCount = useMemo(() => {
    if (!data) return 0;
    return data.jobs.filter((j) => j.status !== "dismissed" && j.region === "india-tech").length;
  }, [data]);

  const middleEastCount = useMemo(() => {
    if (!data) return 0;
    return data.jobs.filter((j) => j.status !== "dismissed" && j.region === "middle-east").length;
  }, [data]);

  const trackCounts = useMemo(() => {
    const counts: Record<string, number> = { all: activeJobs.length };
    for (const t of TRACK_KEYS) counts[t] = 0;
    for (const j of activeJobs) {
      for (const t of j.tracks) {
        counts[t] = (counts[t] || 0) + 1;
      }
    }
    return counts;
  }, [activeJobs]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
    return activeJobs.filter((j) => {
      if (selectedTrack !== "all" && !j.tracks.includes(selectedTrack)) return false;
      if (regionFilter === "india-eligible" && j.remoteScope !== "india-confirmed") return false;
      if (regionFilter === "worldwide-other" && j.remoteScope === "india-confirmed") return false;
      if (freshTodayOnly && new Date(j.postedAt).getTime() < cutoff24h) return false;
      if (q) {
        const hay = `${j.title} ${j.company} ${j.skills.join(" ")} ${j.descriptionSnippet} ${
          j.locationRaw
        } ${j.experienceLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeJobs, selectedTrack, regionFilter, freshTodayOnly, searchQuery]);

  const entryLevelJobs = useMemo(
    () => filteredJobs.filter((j) => j.experienceLevel === "entry-level"),
    [filteredJobs]
  );

  const experienced3PlusJobs = useMemo(
    () => filteredJobs.filter((j) => j.experienceLevel === "experienced-3plus"),
    [filteredJobs]
  );

  const trackedJobs = useMemo(() => {
    if (!data) return [];
    return data.jobs.filter((j) => j.status === "saved" || j.status === "applied");
  }, [data]);

  const renderJobCard = (job: JobListing) => {
    const isFreshToday = Date.now() - new Date(job.postedAt).getTime() <= 24 * 60 * 60 * 1000;
    return (
    <div
      key={job.id}
      className={`bg-white border border-slate-200 hover:border-blue-300 border-l-4 ${
        job.experienceLevel === "entry-level" ? "border-l-emerald-500" : "border-l-indigo-500"
      } rounded-xl p-5 transition shadow-sm hover:shadow-md`}
    >
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div className="space-y-2 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {isFreshToday && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-100 text-orange-700 inline-flex items-center gap-1">
                <Flame className="w-3 h-3" /> NEW TODAY
              </span>
            )}
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                job.experienceLevel === "entry-level"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-indigo-100 text-indigo-800"
              }`}
            >
              {job.experienceLabel}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">
              {JOB_TRACK_LABELS[job.primaryTrack]}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-medium inline-flex items-center gap-1 ${
                job.remoteScope === "india-confirmed"
                  ? "bg-teal-50 text-teal-800"
                  : job.remoteScope === "global-us-remote"
                  ? "bg-amber-50 text-amber-800"
                  : "bg-sky-50 text-sky-800"
              }`}
            >
              <Globe2 className="w-3 h-3" />
              {job.remoteScope === "india-confirmed"
                ? "Work from India Eligible"
                : job.remoteScope === "global-us-remote"
                ? "US Remote (Verify India)"
                : "Worldwide Remote"}
            </span>
            <span className="text-xs text-slate-500">
              Match: <strong className="text-slate-700">{job.matchScore}%</strong>
            </span>
            <span className="text-xs text-slate-400">&bull;</span>
            <span className="text-xs text-slate-500">
              {formatRelativeTime(job.postedAt)} via {job.source}
            </span>
          </div>

          <h3 className="text-lg font-bold text-slate-900">{job.title}</h3>
          <div className="text-sm text-slate-600">
            <span className="font-semibold text-slate-800">{job.company}</span> &bull;{" "}
            {job.locationRaw}
            {job.salaryText && (
              <span className="ml-2 font-semibold text-emerald-700">&bull; {job.salaryText}</span>
            )}
          </div>

          <p className="text-sm text-slate-600 line-clamp-2">{job.descriptionSnippet}</p>

          {job.skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {job.skills.map((skill) => (
                <span
                  key={skill}
                  className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs font-medium"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex md:flex-col items-stretch gap-2 md:w-40 shrink-0">
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition"
          >
            Apply Now
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <div className="flex gap-1.5">
            <button
              onClick={() =>
                handleUpdateJobStatus(job.id, job.status === "saved" ? "new" : "saved")
              }
              className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium border transition ${
                job.status === "saved"
                  ? "bg-amber-50 border-amber-300 text-amber-800"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
              title="Save job"
            >
              <Bookmark className="w-3.5 h-3.5" />
              {job.status === "saved" ? "Saved" : "Save"}
            </button>

            <button
              onClick={() =>
                handleUpdateJobStatus(job.id, job.status === "applied" ? "new" : "applied")
              }
              className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium border transition ${
                job.status === "applied"
                  ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
              title="Mark applied"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {job.status === "applied" ? "Applied" : "Mark"}
            </button>

            <button
              onClick={() => {
                navigator.clipboard?.writeText(job.applyUrl);
                setCopiedId(job.id);
                setTimeout(() => setCopiedId((prev) => (prev === job.id ? null : prev)), 2000);
              }}
              className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-200"
              title="Copy apply link"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => handleUpdateJobStatus(job.id, "dismissed")}
              className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200"
              title="Dismiss job"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          {copiedId === job.id && (
            <div className="text-[11px] text-center font-semibold text-blue-600">Link copied!</div>
          )}
        </div>
      </div>
    </div>
  );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading US Remote (Work From India) IT
        Jobs...
      </div>
    );
  }

  if (loadError || !data || !formSettings) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white border border-red-200 rounded-xl p-6 max-w-md shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Could not load dashboard</h2>
          <p className="text-sm text-red-600 mt-1">
            {loadError || "Server returned an unexpected response."}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            If you just updated the code while <code>npm run dev</code> was running, restart{" "}
            <code>npm run dev</code> and click Retry.
          </p>
          <button
            onClick={() => {
              setLoading(true);
              loadData();
            }}
            className="mt-4 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-4 py-2 rounded-lg"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
          {/* Page Switcher + Brand */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-blue-500/20">
                <Orbit className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-tight text-white leading-none">
                  Orbit<span className="text-blue-400">Hire</span>
                </div>
                <div className="text-[11px] text-slate-400">Global IT Job Radar &bull; ≤7d Fresh</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-semibold bg-blue-600 text-white"
              >
                <Globe2 className="w-4 h-4" />
                Worldwide &amp; US Remote ({activeJobs.length})
              </Link>
              <Link
                href="/india-tech"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                <Building2 className="w-4 h-4 text-orange-400" />
                India Tech &amp; IT Services ({indiaTechCount})
              </Link>
              <Link
                href="/middle-east"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                <Compass className="w-4 h-4 text-teal-400" />
                Middle East IT ({middleEastCount})
              </Link>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                OrbitHire &bull; Daily 9:00 PM US Email Alert
              </div>
              <h1 className="text-2xl font-bold mt-1">
                Worldwide &amp; US Remote IT Jobs — Entry Level &amp; 3+ Yrs
              </h1>
              <p className="text-slate-400 text-sm mt-0.5">
                Software Eng &bull; Data Eng &bull; EDI / MFT &bull; DevOps &bull; Data Analyst
                &bull; AI Eng
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-slate-800/80 border border-slate-700 rounded-lg px-3.5 py-2 text-xs">
                <div className="text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-blue-400" />
                  US Alert Clock
                </div>
                <div className="font-mono font-semibold text-white mt-0.5">
                  {usClock || "Loading..."}
                </div>
              </div>

              <button
                onClick={handleSyncJobs}
                disabled={syncing}
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Searching Internet..." : "Search Internet Now"}
              </button>

              <button
                onClick={handleSendOrPreviewDigest}
                disabled={sendingDigest}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition"
              >
                <Mail className="w-4 h-4" />
                {sendingDigest ? "Building Digest..." : "Send / Preview 9 PM Email"}
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-slate-800">
            {[
              { key: "jobs", label: `Open IT Jobs (${activeJobs.length})`, icon: Briefcase },
              { key: "tracker", label: `Saved & Applied (${trackedJobs.length})`, icon: Bookmark },
              { key: "schedule", label: "9 PM US Email Settings", icon: Settings },
              {
                key: "preview",
                label: `Email Preview & Logs (${data.alertLogs.length})`,
                icon: Bell,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as TabKey)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition ${
                    active
                      ? "bg-white text-slate-900"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-4">
          <div className="bg-blue-50 border border-blue-200 text-blue-900 px-4 py-3 rounded-lg text-sm flex items-center justify-between">
            <span>{toast}</span>
            <button onClick={() => setToast(null)} className="text-blue-600 font-semibold ml-4">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Status Bar */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-emerald-700 uppercase flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5" /> Entry Level (0–2 Yrs)
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{entryLevelJobs.length}</div>
            <div className="text-xs text-slate-500 mt-0.5">Matching current filter</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-indigo-700 uppercase flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" /> 3+ Years Experience
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {experienced3PlusJobs.length}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Matching current filter</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500 uppercase">Scheduled Daily Alert</div>
            <div className="text-lg font-bold text-slate-900 mt-1">
              {String(
                data.settings.alertHour > 12 ? data.settings.alertHour - 12 : data.settings.alertHour
              )}
              :{String(data.settings.alertMinute).padStart(2, "0")}{" "}
              {data.settings.alertHour >= 12 ? "PM" : "AM"} (
              {data.settings.timezone.split("/")[1]?.replace("_", " ")})
            </div>
            <div className="text-xs text-slate-500 mt-1 truncate">
              To: {data.settings.recipientEmail || "Set email in Settings"}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500 uppercase">Last Internet Search</div>
            <div className="text-lg font-bold text-slate-900 mt-1">
              {data.lastSyncAt ? formatRelativeTime(data.lastSyncAt) : "Never synced yet"}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Email:{" "}
              <span className="font-semibold capitalize">
                {data.emailProvider === "preview-only" ? "Preview Mode" : data.emailProvider}
              </span>
            </div>
          </div>
        </div>

        {/* TAB 1: OPEN IT JOBS */}
        {activeTab === "jobs" && (
          <div>
            {/* Search & Filter Controls */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 mb-5 space-y-4">
              <div className="flex flex-col lg:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title, company, or skill (e.g., EDI, MFT, Sterling, X12, Python, DevOps, AI, Snowflake)..."
                    className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setRegionFilter("all-worldwide")}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition ${
                      regionFilter === "all-worldwide"
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    All Worldwide ({activeJobs.length})
                  </button>
                  <button
                    onClick={() => setRegionFilter("india-eligible")}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition ${
                      regionFilter === "india-eligible"
                        ? "bg-teal-600 text-white"
                        : "bg-teal-50 text-teal-800 hover:bg-teal-100"
                    }`}
                  >
                    Work From India Eligible
                  </button>
                  <button
                    onClick={() => setRegionFilter("worldwide-other")}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition ${
                      regionFilter === "worldwide-other"
                        ? "bg-sky-600 text-white"
                        : "bg-sky-50 text-sky-800 hover:bg-sky-100"
                    }`}
                  >
                    Global / EU / UK / US
                  </button>
                  <button
                    onClick={() => setFreshTodayOnly((v) => !v)}
                    className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                      freshTodayOnly
                        ? "bg-orange-600 text-white"
                        : "bg-orange-50 text-orange-700 hover:bg-orange-100"
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    Fresh Today (≤24h)
                  </button>
                </div>
              </div>

              {/* Experience Level Switcher */}
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                <span className="text-xs font-semibold uppercase text-slate-500 mr-1">
                  Experience View:
                </span>
                <button
                  onClick={() => setExpFilter("separated")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    expFilter === "separated"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  Separated: Entry Level &amp; 3+ Yrs ({filteredJobs.length})
                </button>
                <button
                  onClick={() => setExpFilter("entry-level")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    expFilter === "entry-level"
                      ? "bg-emerald-600 text-white"
                      : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  }`}
                >
                  Entry Level (0–2 Yrs) ({entryLevelJobs.length})
                </button>
                <button
                  onClick={() => setExpFilter("experienced-3plus")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    expFilter === "experienced-3plus"
                      ? "bg-indigo-600 text-white"
                      : "bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                  }`}
                >
                  3+ Years Experience ({experienced3PlusJobs.length})
                </button>
              </div>

              {/* Track Filter Pills */}
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setSelectedTrack("all")}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                    selectedTrack === "all"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  All IT ({trackCounts.all || 0})
                </button>
                {TRACK_KEYS.map((track) => (
                  <button
                    key={track}
                    onClick={() => setSelectedTrack(track)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                      selectedTrack === track
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {JOB_TRACK_LABELS[track]} ({trackCounts[track] || 0})
                  </button>
                ))}
              </div>
            </div>

            {/* Live LinkedIn Quick Search (Past 7 Days) */}
            <LinkedInQuickSearch
              pageScope="worldwide"
              selectedTrack={selectedTrack}
              expFilter={expFilter}
              searchQuery={searchQuery}
            />

            {/* Connector Stats */}
            {data.lastSyncStats.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4 text-xs text-slate-600">
                {data.lastSyncStats.map((s) => (
                  <span
                    key={s.source}
                    className={`px-2.5 py-1 rounded-md border ${
                      s.error
                        ? "bg-amber-50 border-amber-200 text-amber-800"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <strong>{s.source}</strong>:{" "}
                    {s.error ? `Error (${s.error})` : `${s.fetched} fetched, +${s.accepted} new`}
                  </span>
                ))}
              </div>
            )}

            {/* Jobs List — Separated by Experience Level */}
            {filteredJobs.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-slate-800">
                  {activeJobs.length === 0
                    ? "No jobs fetched yet"
                    : "No jobs match your current filter"}
                </h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  {activeJobs.length === 0
                    ? 'Click "Search Internet Now" above to scan live US/Global remote IT job boards for roles you can do from India.'
                    : "Try clearing the search box, switching tracks, or unchecking Work From India Confirmed Only."}
                </p>
                {activeJobs.length === 0 && (
                  <button
                    onClick={handleSyncJobs}
                    disabled={syncing}
                    className="mt-4 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-5 py-2.5 rounded-lg"
                  >
                    <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
                    Search Internet Now
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-8">
                {/* SECTION 1: ENTRY LEVEL (0-2 YEARS) */}
                {(expFilter === "separated" || expFilter === "entry-level") && (
                  <section>
                    <div className="flex items-center justify-between bg-emerald-700 text-white px-5 py-3 rounded-xl mb-3">
                      <div className="flex items-center gap-2 font-bold text-base">
                        <GraduationCap className="w-5 h-5" />
                        Entry Level IT Jobs (0–2 Years Experience)
                      </div>
                      <span className="bg-emerald-800/80 text-xs font-semibold px-3 py-1 rounded-full">
                        {entryLevelJobs.length} Open
                      </span>
                    </div>
                    {entryLevelJobs.length === 0 ? (
                      <div className="bg-white border border-dashed border-slate-300 rounded-xl p-6 text-sm text-slate-500 text-center">
                        No Entry Level (0–2 yrs) jobs match this filter right now.
                      </div>
                    ) : (
                      <div className="space-y-3">{entryLevelJobs.map(renderJobCard)}</div>
                    )}
                  </section>
                )}

                {/* SECTION 2: 3+ YEARS EXPERIENCE */}
                {(expFilter === "separated" || expFilter === "experienced-3plus") && (
                  <section>
                    <div className="flex items-center justify-between bg-indigo-700 text-white px-5 py-3 rounded-xl mb-3">
                      <div className="flex items-center gap-2 font-bold text-base">
                        <Layers className="w-5 h-5" />
                        Experienced IT Jobs (3+ Years Experience)
                      </div>
                      <span className="bg-indigo-800/80 text-xs font-semibold px-3 py-1 rounded-full">
                        {experienced3PlusJobs.length} Open
                      </span>
                    </div>
                    {experienced3PlusJobs.length === 0 ? (
                      <div className="bg-white border border-dashed border-slate-300 rounded-xl p-6 text-sm text-slate-500 text-center">
                        No 3+ Years Experience jobs match this filter right now.
                      </div>
                    ) : (
                      <div className="space-y-3">{experienced3PlusJobs.map(renderJobCard)}</div>
                    )}
                  </section>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SAVED & APPLIED TRACKER */}
        {activeTab === "tracker" && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              Saved &amp; Applied Jobs ({trackedJobs.length})
            </h2>
            {trackedJobs.length === 0 ? (
              <p className="text-sm text-slate-500">
                Jobs you save or mark as Applied will appear here for easy tracking.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {trackedJobs.map((job) => (
                  <div
                    key={job.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{job.title}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                          {job.experienceLabel}
                        </span>
                      </div>
                      <div className="text-sm text-slate-600">
                        {job.company} &bull; {JOB_TRACK_LABELS[job.primaryTrack]} &bull;{" "}
                        {job.locationRaw}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${
                          job.status === "applied"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {job.status}
                      </span>
                      <a
                        href={job.applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                      >
                        Open Link <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: 9 PM US EMAIL SETTINGS */}
        {activeTab === "schedule" && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl space-y-6"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Daily 9:00 PM US Timezone Email Alert Settings
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Every night at 9:00 PM in your selected US timezone, the app searches for US remote
                IT jobs that can be done from India and emails them separated into Entry Level (0–2
                yrs) and 3+ Years Experience.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Recipient Email Address
                </label>
                <input
                  type="email"
                  value={formSettings.recipientEmail}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, recipientEmail: e.target.value })
                  }
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  US Alert Timezone
                </label>
                <select
                  value={formSettings.timezone}
                  onChange={(e) => setFormSettings({ ...formSettings, timezone: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {US_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Alert Hour (24h, 21 = 9 PM)
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={formSettings.alertHour}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, alertHour: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Alert Minute
                </label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={formSettings.alertMinute}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, alertMinute: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSettings.scheduleEnabled}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, scheduleEnabled: e.target.checked })
                  }
                  className="rounded text-blue-600"
                />
                Enable Daily 9 PM Alert
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Experience Levels Included in 9 PM Email (Separated Sections)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {EXP_KEYS.map((level) => {
                  const checked = formSettings.enabledExperienceLevels.includes(level);
                  return (
                    <label
                      key={level}
                      className="flex items-center gap-2 p-2.5 border border-slate-200 rounded-lg text-sm cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...formSettings.enabledExperienceLevels, level]
                            : formSettings.enabledExperienceLevels.filter((l) => l !== level);
                          setFormSettings({ ...formSettings, enabledExperienceLevels: next });
                        }}
                      />
                      {EXPERIENCE_LEVEL_LABELS[level]}
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                IT Job Tracks Included in Daily Email
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {TRACK_KEYS.map((track) => {
                  const checked = formSettings.enabledTracks.includes(track);
                  return (
                    <label
                      key={track}
                      className="flex items-center gap-2 p-2.5 border border-slate-200 rounded-lg text-sm cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...formSettings.enabledTracks, track]
                            : formSettings.enabledTracks.filter((t) => t !== track);
                          setFormSettings({ ...formSettings, enabledTracks: next });
                        }}
                      />
                      {JOB_TRACK_LABELS[track]}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Priority Boost Keywords (comma-separated)
                </label>
                <input
                  type="text"
                  value={includeKwText}
                  onChange={(e) => setIncludeKwText(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Exclude Keywords (comma-separated)
                </label>
                <input
                  type="text"
                  value={excludeKwText}
                  onChange={(e) => setExcludeKwText(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSettings.indiaRemoteOnly}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, indiaRemoteOnly: e.target.checked })
                  }
                />
                Only US/Global remote jobs confirmed workable from India
              </label>

              <button
                type="submit"
                disabled={savingSettings}
                className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-5 py-2.5 rounded-lg disabled:opacity-60"
              >
                {savingSettings ? "Saving..." : "Save Alert Settings"}
              </button>
            </div>
          </form>
        )}

        {/* TAB 4: EMAIL PREVIEW & DELIVERY LOGS */}
        {activeTab === "preview" && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    9:00 PM Daily Email Digest Preview
                  </h2>
                  {previewSubject && (
                    <p className="text-xs text-slate-500 mt-0.5">Subject: {previewSubject}</p>
                  )}
                </div>
                <button
                  onClick={handleSendOrPreviewDigest}
                  disabled={sendingDigest}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold px-4 py-2 rounded-lg"
                >
                  <Mail className="w-4 h-4" />
                  {sendingDigest ? "Generating..." : "Refresh / Send Digest Now"}
                </button>
              </div>

              {previewHtml ? (
                <iframe
                  title="9 PM Email Digest Preview"
                  srcDoc={previewHtml}
                  className="w-full h-[640px] border border-slate-200 rounded-lg bg-slate-100"
                />
              ) : (
                <div className="p-10 text-center text-sm text-slate-500 border border-dashed border-slate-300 rounded-lg">
                  Click &ldquo;Refresh / Send Digest Now&rdquo; to render or send your 9:00 PM
                  India-eligible US Remote IT job email digest (separated by Entry Level and 3+
                  Years Experience).
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-bold text-slate-900 mb-3">Alert Delivery Logs</h3>
              {data.alertLogs.length === 0 ? (
                <p className="text-sm text-slate-500">No digest runs recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2 pr-4">Digest Date</th>
                        <th className="py-2 pr-4">Recipient</th>
                        <th className="py-2 pr-4">Jobs</th>
                        <th className="py-2 pr-4">Method</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.alertLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 pr-4 font-medium">{log.digestDate}</td>
                          <td className="py-2.5 pr-4">{log.recipientEmail}</td>
                          <td className="py-2.5 pr-4">{log.jobCount}</td>
                          <td className="py-2.5 pr-4 capitalize">{log.deliveryMethod}</td>
                          <td className="py-2.5 pr-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                                log.status === "sent"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : log.status === "failed"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {log.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-600">{log.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
