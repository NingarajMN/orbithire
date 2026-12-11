"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  Flame,
  Globe2,
  GraduationCap,
  Layers,
  MapPin,
  Orbit,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import {
  JOB_TRACK_LABELS,
  JobListing,
  JobStatus,
  JobTrack,
  WorkMode,
} from "@/lib/types";
import LinkedInQuickSearch from "./LinkedInQuickSearch";

interface ApiPayload {
  jobs: JobListing[];
  lastSyncAt?: string;
}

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

const HUB_FILTERS = [
  "All Middle East",
  "UAE (Dubai / Abu Dhabi)",
  "Saudi Arabia (Riyadh / Jeddah)",
  "Qatar (Doha)",
  "Bahrain / Kuwait / Oman",
  "Jordan / Egypt / MENA",
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const hrs = Math.floor(diffMs / (1000 * 60 * 60));
  if (hrs < 1) return "Just now";
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function MiddleEastClient() {
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [lastSyncAt, setLastSyncAt] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [workModeFilter, setWorkModeFilter] = useState<WorkMode | "all">("all");
  const [hubFilter, setHubFilter] = useState<string>("All Middle East");
  const [selectedTrack, setSelectedTrack] = useState<JobTrack | "all">("all");
  const [expFilter, setExpFilter] = useState<ExpFilter>("separated");
  const [searchQuery, setSearchQuery] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 5000);
  };

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/jobs", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as ApiPayload;
      setJobs(json.jobs || []);
      setLastSyncAt(json.lastSyncAt);
    } catch {
      showToast("Failed to load Middle East IT jobs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/jobs/sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Sync failed");
      await loadData();
      showToast(
        `Updated! ${json.summary.totalJobs} total IT jobs across Worldwide, India & Middle East.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: JobStatus) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status } : j)));
    await fetch("/api/jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
  };

  const middleEastJobs = useMemo(
    () => jobs.filter((j) => j.status !== "dismissed" && j.region === "middle-east"),
    [jobs]
  );

  const globalCount = useMemo(
    () =>
      jobs.filter(
        (j) => j.status !== "dismissed" && j.region !== "india-tech" && j.region !== "middle-east"
      ).length,
    [jobs]
  );

  const indiaCount = useMemo(
    () => jobs.filter((j) => j.status !== "dismissed" && j.region === "india-tech").length,
    [jobs]
  );

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return middleEastJobs.filter((j) => {
      if (workModeFilter !== "all" && j.workMode !== workModeFilter) return false;
      if (hubFilter !== "All Middle East" && j.middleEastHub !== hubFilter) return false;
      if (selectedTrack !== "all" && !j.tracks.includes(selectedTrack)) return false;
      if (q) {
        const hay = `${j.title} ${j.company} ${j.skills.join(" ")} ${j.locationRaw} ${
          j.descriptionSnippet
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [middleEastJobs, workModeFilter, hubFilter, selectedTrack, searchQuery]);

  const entryJobs = useMemo(
    () => filteredJobs.filter((j) => j.experienceLevel === "entry-level"),
    [filteredJobs]
  );

  const exp3PlusJobs = useMemo(
    () => filteredJobs.filter((j) => j.experienceLevel === "experienced-3plus"),
    [filteredJobs]
  );

  const modeCounts = useMemo(() => {
    const c = { remote: 0, hybrid: 0, onsite: 0 };
    for (const j of middleEastJobs) {
      c[j.workMode] = (c[j.workMode] || 0) + 1;
    }
    return c;
  }, [middleEastJobs]);

  const renderCard = (job: JobListing) => {
    const isFreshToday = Date.now() - new Date(job.postedAt).getTime() <= 24 * 60 * 60 * 1000;
    return (
    <div
      key={job.id}
      className={`bg-white border border-slate-200 hover:border-teal-300 border-l-4 ${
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
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
                job.workMode === "remote"
                  ? "bg-teal-100 text-teal-800"
                  : job.workMode === "hybrid"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-slate-200 text-slate-800"
              }`}
            >
              {job.workMode}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">
              {JOB_TRACK_LABELS[job.primaryTrack]}
            </span>
            <span className="text-xs text-slate-500">
              {formatRelativeTime(job.postedAt)} via {job.source}
            </span>
          </div>

          <h3 className="text-lg font-bold text-slate-900">{job.title}</h3>
          <div className="text-sm text-slate-600 flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-slate-900">{job.company}</span>
            <span>&bull;</span>
            <span className="inline-flex items-center gap-1 text-slate-700">
              <MapPin className="w-3.5 h-3.5 text-teal-600" />
              {job.locationRaw}
            </span>
            {job.salaryText && (
              <span className="font-semibold text-emerald-700">&bull; {job.salaryText}</span>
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
            className="inline-flex items-center justify-center gap-1.5 bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition"
          >
            Apply Now
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <div className="flex gap-1.5">
            <button
              onClick={() =>
                handleUpdateStatus(job.id, job.status === "saved" ? "new" : "saved")
              }
              className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium border transition ${
                job.status === "saved"
                  ? "bg-amber-50 border-amber-300 text-amber-800"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              {job.status === "saved" ? "Saved" : "Save"}
            </button>
            <button
              onClick={() =>
                handleUpdateStatus(job.id, job.status === "applied" ? "new" : "applied")
              }
              className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium border transition ${
                job.status === "applied"
                  ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {job.status === "applied" ? "Applied" : "Mark"}
            </button>
            <button
              onClick={() => handleUpdateStatus(job.id, "dismissed")}
              className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-red-600"
              title="Dismiss"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading Middle East IT Jobs...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
          {/* 3-Page Navigation Switcher + Brand */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 via-emerald-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-teal-500/20">
                <Orbit className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-tight text-white leading-none">
                  Orbit<span className="text-teal-400">Hire</span>
                </div>
                <div className="text-[11px] text-slate-400">Middle East IT &amp; MENA &bull; ≤7d</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                <Globe2 className="w-4 h-4 text-blue-400" />
                Worldwide &amp; US Remote ({globalCount})
              </Link>
              <Link
                href="/india-tech"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                <Building2 className="w-4 h-4 text-orange-400" />
                India Tech &amp; IT Services ({indiaCount})
              </Link>
              <Link
                href="/middle-east"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-semibold bg-teal-600 text-white"
              >
                <Compass className="w-4 h-4" />
                Middle East IT ({middleEastJobs.length})
              </Link>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="text-teal-400 text-xs font-semibold uppercase tracking-wider">
                UAE &bull; Saudi Arabia &bull; Qatar &bull; Bahrain &bull; Kuwait &bull; Oman &bull; MENA
              </div>
              <h1 className="text-2xl font-bold mt-1">
                Middle East Tech &amp; IT Jobs — Remote, Hybrid &amp; On-site
              </h1>
              <p className="text-slate-400 text-sm mt-0.5">
                Dubai, Abu Dhabi, Riyadh, Jeddah, Doha, Cairo &amp; Amman hubs (Bybit, Binance,
                Delivery Hero / Talabat, Elastic, Tamara, Careem, Sutherland, MongoDB, Databricks,
                GitLab, Stripe, Datadog &amp; more)
              </p>
            </div>

            <button
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition self-start lg:self-auto"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Scanning Middle East Boards..." : "Search Middle East Jobs Now"}
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-4">
          <div className="bg-teal-50 border border-teal-200 text-teal-900 px-4 py-3 rounded-lg text-sm flex items-center justify-between">
            <span>{toast}</span>
            <button onClick={() => setToast(null)} className="font-semibold ml-4">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-semibold text-emerald-700 uppercase">Entry Level (0–2 Yrs)</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{entryJobs.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-semibold text-indigo-700 uppercase">3+ Years Exp</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{exp3PlusJobs.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-semibold text-teal-700 uppercase">Remote MENA</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{modeCounts.remote}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-semibold text-amber-700 uppercase">Hybrid / Office MENA</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {modeCounts.hybrid + modeCounts.onsite}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Dubai, Riyadh, Doha, Careem, Talabat, Tabby, EDI, Python, AI, DevOps..."
                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(["all", "remote", "hybrid", "onsite"] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setWorkModeFilter(mode)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold capitalize transition ${
                    workModeFilter === mode
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {mode === "all" ? "All Modes" : mode}
                </button>
              ))}
            </div>
          </div>

          {/* Country / Hub Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
            <span className="text-xs font-semibold uppercase text-slate-500 mr-1">Country / Hub:</span>
            {HUB_FILTERS.map((hub) => (
              <button
                key={hub}
                onClick={() => setHubFilter(hub)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                  hubFilter === hub
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {hub}
              </button>
            ))}
          </div>

          {/* Experience Level Switcher */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
            <span className="text-xs font-semibold uppercase text-slate-500 mr-1">Experience:</span>
            <button
              onClick={() => setExpFilter("separated")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                expFilter === "separated"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              Separated: Entry Level &amp; 3+ Yrs ({filteredJobs.length})
            </button>
            <button
              onClick={() => setExpFilter("entry-level")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                expFilter === "entry-level"
                  ? "bg-emerald-600 text-white"
                  : "bg-emerald-50 text-emerald-800"
              }`}
            >
              Entry Level (0–2 Yrs) ({entryJobs.length})
            </button>
            <button
              onClick={() => setExpFilter("experienced-3plus")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                expFilter === "experienced-3plus"
                  ? "bg-indigo-600 text-white"
                  : "bg-indigo-50 text-indigo-800"
              }`}
            >
              3+ Years Exp ({exp3PlusJobs.length})
            </button>
          </div>

          {/* IT Track Pills */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedTrack("all")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                selectedTrack === "all"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              All IT Tracks
            </button>
            {TRACK_KEYS.map((track) => (
              <button
                key={track}
                onClick={() => setSelectedTrack(track)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                  selectedTrack === track
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {JOB_TRACK_LABELS[track]}
              </button>
            ))}
          </div>
        </div>

        {/* Live LinkedIn Quick Search (Past 7 Days) */}
        <LinkedInQuickSearch
          pageScope="middle-east"
          selectedTrack={selectedTrack}
          expFilter={expFilter}
          searchQuery={searchQuery}
          workMode={workModeFilter}
          locationLabel={hubFilter}
        />

        {/* Job Sections */}
        {filteredJobs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-slate-800">
              {middleEastJobs.length === 0
                ? "Click 'Search Middle East Jobs Now' to pull live openings"
                : "No Middle East IT jobs match this filter"}
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Fetches live IT roles across UAE (Dubai, Abu Dhabi), Saudi Arabia (Riyadh, Jeddah),
              Qatar (Doha), Bahrain, Kuwait, Oman, and MENA tech companies.
            </p>
            <button
              onClick={handleSync}
              disabled={syncing}
              className="mt-4 inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold px-5 py-2.5 rounded-lg"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
              Search Middle East Jobs Now
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {(expFilter === "separated" || expFilter === "entry-level") && (
              <section>
                <div className="flex items-center justify-between bg-emerald-700 text-white px-5 py-3 rounded-xl mb-3">
                  <div className="flex items-center gap-2 font-bold">
                    <GraduationCap className="w-5 h-5" />
                    Middle East — Entry Level (0–2 Years)
                  </div>
                  <span className="bg-emerald-800/80 text-xs font-semibold px-3 py-1 rounded-full">
                    {entryJobs.length} Open
                  </span>
                </div>
                {entryJobs.length === 0 ? (
                  <div className="bg-white border border-dashed border-slate-300 rounded-xl p-6 text-sm text-slate-500 text-center">
                    No Entry Level Middle East jobs match this filter.
                  </div>
                ) : (
                  <div className="space-y-3">{entryJobs.map(renderCard)}</div>
                )}
              </section>
            )}

            {(expFilter === "separated" || expFilter === "experienced-3plus") && (
              <section>
                <div className="flex items-center justify-between bg-indigo-700 text-white px-5 py-3 rounded-xl mb-3">
                  <div className="flex items-center gap-2 font-bold">
                    <Layers className="w-5 h-5" />
                    Middle East — Experienced (3+ Years)
                  </div>
                  <span className="bg-indigo-800/80 text-xs font-semibold px-3 py-1 rounded-full">
                    {exp3PlusJobs.length} Open
                  </span>
                </div>
                {exp3PlusJobs.length === 0 ? (
                  <div className="bg-white border border-dashed border-slate-300 rounded-xl p-6 text-sm text-slate-500 text-center">
                    No 3+ Years Middle East jobs match this filter.
                  </div>
                ) : (
                  <div className="space-y-3">{exp3PlusJobs.map(renderCard)}</div>
                )}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
