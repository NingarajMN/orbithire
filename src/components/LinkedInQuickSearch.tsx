"use client";

import React from "react";
import { Compass, ExternalLink, Linkedin } from "lucide-react";
import { JobTrack, WorkMode } from "@/lib/types";

interface LinkedInQuickSearchProps {
  pageScope: "worldwide" | "india" | "middle-east";
  selectedTrack: JobTrack | "all";
  expFilter: "separated" | "entry-level" | "experienced-3plus";
  searchQuery: string;
  workMode?: WorkMode | "all";
  locationLabel?: string;
}

const TRACK_LINKEDIN_KEYWORDS: Record<JobTrack | "all", string> = {
  all: '("Software Engineer" OR "Data Engineer" OR "DevOps" OR "AI Engineer" OR "Data Analyst" OR "EDI" OR "MFT")',
  "software-engineering": '"Software Engineer" OR "Full Stack" OR "Backend Engineer"',
  "data-engineering": '"Data Engineer" OR "Snowflake" OR "Databricks" OR "PySpark"',
  "edi-mft": '"EDI" OR "MFT" OR "Managed File Transfer" OR "Sterling" OR "X12" OR "Axway" OR "Boomi"',
  "devops-cloud": '"DevOps" OR "Cloud Engineer" OR "Kubernetes" OR "SRE"',
  "data-analyst": '"Data Analyst" OR "Power BI" OR "Tableau" OR "SQL Analyst"',
  "ai-engineering": '"AI Engineer" OR "Machine Learning" OR "LLM" OR "GenAI"',
  "other-it": '"Cybersecurity" OR "QA Automation" OR "SDET" OR "Cloud Security"',
};

const TRACK_SIMPLE_QUERY: Record<JobTrack | "all", string> = {
  all: "software engineer",
  "software-engineering": "software engineer",
  "data-engineering": "data engineer",
  "edi-mft": "EDI MFT",
  "devops-cloud": "devops cloud engineer",
  "data-analyst": "data analyst",
  "ai-engineering": "AI engineer",
  "other-it": "cybersecurity QA engineer",
};

function buildLinkedInUrl(params: {
  keywords: string;
  location: string;
  workType?: string;
  expLevel?: string;
}) {
  const sp = new URLSearchParams();
  sp.set("keywords", params.keywords);
  sp.set("location", params.location);
  sp.set("f_TPR", "r604800"); // Past 7 Days
  sp.set("sortBy", "DD");
  if (params.workType) sp.set("f_WT", params.workType);
  if (params.expLevel) sp.set("f_E", params.expLevel);
  return `https://www.linkedin.com/jobs/search/?${sp.toString()}`;
}

export default function LinkedInQuickSearch({
  pageScope,
  selectedTrack,
  expFilter,
  searchQuery,
  workMode = "all",
  locationLabel,
}: LinkedInQuickSearchProps) {
  const resolvedLocation = (() => {
    if (locationLabel && !locationLabel.startsWith("All ") && !locationLabel.includes("Remote /")) {
      if (pageScope === "india") return `${locationLabel.split(" ")[0]}, India`;
      if (pageScope === "middle-east") {
        if (locationLabel.startsWith("UAE")) return "United Arab Emirates";
        if (locationLabel.startsWith("Saudi")) return "Saudi Arabia";
        if (locationLabel.startsWith("Qatar")) return "Qatar";
        if (locationLabel.startsWith("Bahrain")) return "Bahrain";
        return "United Arab Emirates";
      }
    }
    if (pageScope === "india") return "India";
    if (pageScope === "middle-east") return "United Arab Emirates";
    return "United States";
  })();

  const resolvedWorkType = (() => {
    if (pageScope === "worldwide") return "2";
    if (workMode === "remote") return "2";
    if (workMode === "hybrid") return "3";
    if (workMode === "onsite") return "1";
    return "2,3";
  })();

  const resolvedExp =
    expFilter === "entry-level"
      ? "1,2"
      : expFilter === "experienced-3plus"
      ? "3,4"
      : undefined;

  const activeKeywords = searchQuery.trim()
    ? searchQuery.trim()
    : TRACK_LINKEDIN_KEYWORDS[selectedTrack];

  const simpleQ = searchQuery.trim() || TRACK_SIMPLE_QUERY[selectedTrack];
  const encodedQ = encodeURIComponent(simpleQ);
  const slugQ = simpleQ.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const primaryUrl = buildLinkedInUrl({
    keywords: activeKeywords,
    location: resolvedLocation,
    workType: resolvedWorkType,
    expLevel: resolvedExp,
  });

  const otherBoards =
    pageScope === "india"
      ? [
          {
            name: "Naukri (7d)",
            url: `https://www.naukri.com/${slugQ}-jobs?jobAge=7`,
            badge: "bg-blue-50 text-blue-700 border-blue-200",
          },
          {
            name: "Indeed India (7d)",
            url: `https://in.indeed.com/jobs?q=${encodedQ}&l=India&fromage=7`,
            badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
          },
          {
            name: "Wellfound India",
            url: `https://wellfound.com/role/r/${slugQ}`,
            badge: "bg-rose-50 text-rose-700 border-rose-200",
          },
          {
            name: "Instahyre",
            url: `https://www.instahyre.com/search-jobs/?q=${encodedQ}`,
            badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
          },
          {
            name: "Cutshort",
            url: `https://cutshort.io/jobs?q=${encodedQ}`,
            badge: "bg-purple-50 text-purple-700 border-purple-200",
          },
          {
            name: "Foundit",
            url: `https://www.foundit.in/srp/results?query=${encodedQ}`,
            badge: "bg-amber-50 text-amber-800 border-amber-200",
          },
        ]
      : pageScope === "middle-east"
      ? [
          {
            name: "Bayt.com",
            url: `https://www.bayt.com/en/uae/jobs/${slugQ}-jobs/`,
            badge: "bg-teal-50 text-teal-800 border-teal-200",
          },
          {
            name: "GulfTalent",
            url: `https://www.gulftalent.com/jobs/search?search=${encodedQ}`,
            badge: "bg-sky-50 text-sky-800 border-sky-200",
          },
          {
            name: "NaukriGulf",
            url: `https://www.naukrigulf.com/${slugQ}-jobs`,
            badge: "bg-blue-50 text-blue-700 border-blue-200",
          },
          {
            name: "Indeed UAE (7d)",
            url: `https://ae.indeed.com/jobs?q=${encodedQ}&fromage=7`,
            badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
          },
          {
            name: "Indeed Saudi (7d)",
            url: `https://sa.indeed.com/jobs?q=${encodedQ}&fromage=7`,
            badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
          },
        ]
      : [
          {
            name: "Wellfound Remote",
            url: `https://wellfound.com/role/r/${slugQ}`,
            badge: "bg-rose-50 text-rose-700 border-rose-200",
          },
          {
            name: "Levels.fyi Jobs",
            url: `https://www.levels.fyi/jobs?searchText=${encodedQ}`,
            badge: "bg-violet-50 text-violet-700 border-violet-200",
          },
          {
            name: "Indeed US Remote (7d)",
            url: `https://www.indeed.com/jobs?q=${encodedQ}&l=Remote&fromage=7`,
            badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
          },
          {
            name: "Glassdoor Remote",
            url: `https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${encodedQ}&remoteWorkType=1`,
            badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
          },
          {
            name: "BuiltIn Remote",
            url: `https://builtin.com/jobs/remote?search=${encodedQ}`,
            badge: "bg-sky-50 text-sky-800 border-sky-200",
          },
          {
            name: "Himalayas",
            url: `https://himalayas.app/jobs/${slugQ}`,
            badge: "bg-amber-50 text-amber-800 border-amber-200",
          },
        ];

  const presets = [
    {
      label: "Entry Level (0–2 yrs)",
      url: buildLinkedInUrl({
        keywords: activeKeywords,
        location: resolvedLocation,
        workType: resolvedWorkType,
        expLevel: "1,2",
      }),
    },
    {
      label: "3+ Years Exp",
      url: buildLinkedInUrl({
        keywords: activeKeywords,
        location: resolvedLocation,
        workType: resolvedWorkType,
        expLevel: "3,4",
      }),
    },
    {
      label: "EDI / MFT",
      url: buildLinkedInUrl({
        keywords: TRACK_LINKEDIN_KEYWORDS["edi-mft"],
        location: resolvedLocation,
        workType: resolvedWorkType,
        expLevel: resolvedExp,
      }),
    },
    {
      label: "AI / ML Eng",
      url: buildLinkedInUrl({
        keywords: TRACK_LINKEDIN_KEYWORDS["ai-engineering"],
        location: resolvedLocation,
        workType: resolvedWorkType,
        expLevel: resolvedExp,
      }),
    },
    {
      label: "Data Eng",
      url: buildLinkedInUrl({
        keywords: TRACK_LINKEDIN_KEYWORDS["data-engineering"],
        location: resolvedLocation,
        workType: resolvedWorkType,
        expLevel: resolvedExp,
      }),
    },
    {
      label: "DevOps / Cloud",
      url: buildLinkedInUrl({
        keywords: TRACK_LINKEDIN_KEYWORDS["devops-cloud"],
        location: resolvedLocation,
        workType: resolvedWorkType,
        expLevel: resolvedExp,
      }),
    },
    {
      label: "Data Analyst",
      url: buildLinkedInUrl({
        keywords: TRACK_LINKEDIN_KEYWORDS["data-analyst"],
        location: resolvedLocation,
        workType: resolvedWorkType,
        expLevel: resolvedExp,
      }),
    },
    ...(pageScope === "india"
      ? [
          {
            label: "Indian IT Services (TCS / Infosys / Wipro / HCL / Cognizant / Accenture)",
            url: buildLinkedInUrl({
              keywords:
                '("TCS" OR "Infosys" OR "Wipro" OR "HCLTech" OR "Cognizant" OR "Capgemini" OR "Accenture" OR "Tech Mahindra" OR "LTIMindtree") AND ("Engineer" OR "Developer" OR "DevOps" OR "Data" OR "EDI" OR "MFT" OR "AI")',
              location: resolvedLocation,
              workType: resolvedWorkType,
              expLevel: resolvedExp,
            }),
          },
        ]
      : []),
  ];

  return (
    <div className="bg-gradient-to-r from-[#0a66c2]/5 via-white to-indigo-50/60 border border-[#0a66c2]/20 rounded-xl p-4 mb-5 space-y-3 shadow-sm">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0a66c2] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Linkedin className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">
              Multi-Board Live Job Launchpad (Past 7 Days &bull; {resolvedLocation})
            </div>
            <div className="text-xs text-slate-600">
              Jump straight into live 7-day search results on LinkedIn &amp; top external job boards with your active filters.
            </div>
          </div>
        </div>

        <a
          href={primaryUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 bg-[#0a66c2] hover:bg-[#004182] text-white text-xs font-semibold px-4 py-2 rounded-lg transition shrink-0 shadow-sm"
        >
          Open Active Filter on LinkedIn
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* 1-Click LinkedIn Presets */}
      <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-200/70">
        <span className="text-[11px] font-semibold uppercase text-slate-500 mr-1">
          LinkedIn (7d):
        </span>
        {presets.map((p) => (
          <a
            key={p.label}
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#0a66c2]/30 text-[#0a66c2] hover:bg-[#0a66c2] hover:text-white text-xs font-semibold transition"
          >
            {p.label}
            <ExternalLink className="w-3 h-3" />
          </a>
        ))}
      </div>

      {/* Other Top Job Boards */}
      <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-200/70">
        <span className="text-[11px] font-semibold uppercase text-slate-500 mr-1 inline-flex items-center gap-1">
          <Compass className="w-3 h-3" /> Also Search On:
        </span>
        {otherBoards.map((b) => (
          <a
            key={b.name}
            href={b.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-semibold hover:opacity-80 transition ${b.badge}`}
          >
            {b.name}
            <ExternalLink className="w-3 h-3" />
          </a>
        ))}
      </div>
    </div>
  );
}
