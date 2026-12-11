import nodemailer from "nodemailer";
import { Resend } from "resend";
import {
  AlertSettings,
  EXPERIENCE_LEVEL_LABELS,
  ExperienceLevel,
  JOB_TRACK_LABELS,
  JobListing,
  JobTrack,
} from "./types";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function getZonedDateParts(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  return {
    dateStr: `${year}-${month}-${day}`,
    hour,
    minute,
    formattedTime: new Intl.DateTimeFormat("en-US", {
      timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date),
  };
}

function renderTrackGroupsHtml(jobs: JobListing[]): string {
  const grouped = new Map<JobTrack, JobListing[]>();
  for (const job of jobs) {
    const list = grouped.get(job.primaryTrack) || [];
    list.push(job);
    grouped.set(job.primaryTrack, list);
  }

  const trackOrder: JobTrack[] = [
    "edi-mft",
    "ai-engineering",
    "data-engineering",
    "software-engineering",
    "devops-cloud",
    "data-analyst",
    "other-it",
  ];

  let sectionsHtml = "";
  for (const track of trackOrder) {
    const items = grouped.get(track);
    if (!items || items.length === 0) continue;

    const rows = items
      .slice(0, 12)
      .map((job) => {
        const skillsHtml = job.skills
          .slice(0, 5)
          .map(
            (s) =>
              `<span style="display:inline-block;background:#eff6ff;color:#1d4ed8;font-size:11px;padding:2px 8px;border-radius:999px;margin:0 4px 4px 0;">${escapeHtml(
                s
              )}</span>`
          )
          .join("");

        const expBadgeBg = job.experienceLevel === "entry-level" ? "#d1fae5" : "#e0e7ff";
        const expBadgeColor = job.experienceLevel === "entry-level" ? "#065f46" : "#3730a3";

        return `
        <tr>
          <td style="padding:14px 16px;border-bottom:1px solid #e2e8f0;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="vertical-align:top;">
                  <div style="margin-bottom:4px;">
                    <span style="display:inline-block;background:${expBadgeBg};color:${expBadgeColor};font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;margin-right:6px;">
                      ${escapeHtml(job.experienceLabel)}
                    </span>
                    <span style="display:inline-block;background:#f0fdf4;color:#15803d;font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;">
                      ${job.remoteScope === "india-confirmed" ? "Work from India Eligible" : "US Remote (Verify India)"}
                    </span>
                  </div>
                  <div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:3px;">
                    ${escapeHtml(job.title)}
                  </div>
                  <div style="font-size:13px;color:#475569;margin-bottom:6px;">
                    <strong>${escapeHtml(job.company)}</strong> &bull; ${escapeHtml(
          job.locationRaw
        )} ${
          job.salaryText
            ? `&bull; <span style="color:#047857;font-weight:600;">${escapeHtml(
                job.salaryText
              )}</span>`
            : ""
        }
                  </div>
                  <div style="margin-bottom:6px;">${skillsHtml}</div>
                  <div style="font-size:12px;color:#64748b;">
                    Source: ${escapeHtml(job.source)} &bull; Match Score: <strong>${job.matchScore}%</strong>
                  </div>
                </td>
                <td style="vertical-align:middle;text-align:right;width:120px;padding-left:12px;">
                  <a href="${escapeHtml(
                    job.applyUrl
                  )}" target="_blank" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:9px 14px;border-radius:8px;">
                    Apply Now &rarr;
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>`;
      })
      .join("");

    sectionsHtml += `
      <div style="margin-bottom:18px;">
        <div style="background:#1e293b;color:#ffffff;padding:8px 14px;border-radius:8px 8px 0 0;font-size:13px;font-weight:700;">
          ${escapeHtml(JOB_TRACK_LABELS[track])} (${items.length})
        </div>
        <table width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;">
          ${rows}
        </table>
      </div>`;
  }

  return sectionsHtml;
}

export function buildDigestEmailHtml(
  jobs: JobListing[],
  settings: AlertSettings,
  digestDate: string
): { subject: string; html: string } {
  const entryJobs = jobs.filter((j) => j.experienceLevel === "entry-level");
  const exp3PlusJobs = jobs.filter((j) => j.experienceLevel === "experienced-3plus");

  const subject = `[OrbitHire • 9 PM US Alert] ${entryJobs.length} Entry Level + ${exp3PlusJobs.length} (3+ Yrs) IT Jobs (${digestDate})`;

  const renderExperienceBlock = (
    level: ExperienceLevel,
    list: JobListing[],
    accentBg: string
  ) => {
    if (list.length === 0) return "";
    return `
      <div style="margin-bottom:28px;">
        <div style="background:${accentBg};color:#ffffff;padding:12px 16px;border-radius:10px;margin-bottom:12px;">
          <div style="font-size:16px;font-weight:800;">
            ${escapeHtml(EXPERIENCE_LEVEL_LABELS[level])} &mdash; ${list.length} Open Jobs
          </div>
        </div>
        ${renderTrackGroupsHtml(list)}
      </div>`;
  };

  const bodyHtml =
    renderExperienceBlock("entry-level", entryJobs, "#047857") +
    renderExperienceBlock("experienced-3plus", exp3PlusJobs, "#3730a3");

  const html = `
  <!DOCTYPE html>
  <html>
    <body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
      <div style="max-width:740px;margin:0 auto;padding:24px 16px;">
        <div style="background:linear-gradient(135deg,#0f172a,#1d4ed8);color:#ffffff;padding:24px;border-radius:12px;margin-bottom:22px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:1px;opacity:0.85;">
            OrbitHire &bull; Daily 9:00 PM US Timezone Alert &bull; Work From India Eligible
          </div>
          <h1 style="margin:6px 0 8px;font-size:22px;">${jobs.length} Open US Remote IT Jobs</h1>
          <div style="font-size:13px;opacity:0.95;">
            <strong>${entryJobs.length} Entry Level (0–2 yrs)</strong> &nbsp;|&nbsp;
            <strong>${exp3PlusJobs.length} Experienced (3+ yrs)</strong>
          </div>
          <div style="font-size:12px;opacity:0.8;margin-top:6px;">
            Digest Date: ${escapeHtml(digestDate)} &bull; Timezone: ${escapeHtml(settings.timezone)}
          </div>
        </div>
        ${
          bodyHtml ||
          `<div style="background:#ffffff;padding:24px;border-radius:10px;text-align:center;color:#475569;">No new open India-eligible US remote IT jobs matched your filters today.</div>`
        }
        <div style="text-align:center;font-size:12px;color:#64748b;margin-top:20px;">
          Sent automatically by <strong>OrbitHire</strong> — Global, India &amp; Middle East IT Job Radar.
        </div>
      </div>
    </body>
  </html>`;

  return { subject, html };
}

export function getConfiguredEmailProvider(): "resend" | "smtp" | "preview-only" {
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) return "smtp";
  return "preview-only";
}

export async function sendDigestEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ method: "resend" | "smtp" | "preview-only"; message: string }> {
  const provider = getConfiguredEmailProvider();

  if (provider === "resend") {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const from = process.env.EMAIL_FROM || "US Remote IT Jobs <onboarding@resend.dev>";
    const result = await resend.emails.send({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
    if (result.error) {
      throw new Error(result.error.message || "Resend delivery failed");
    }
    return { method: "resend", message: `Delivered via Resend (id: ${result.data?.id || "ok"})` };
  }

  if (provider === "smtp") {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    const from = process.env.EMAIL_FROM || process.env.SMTP_USER;
    const info = await transporter.sendMail({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
    return { method: "smtp", message: `Delivered via SMTP (${info.messageId})` };
  }

  return {
    method: "preview-only",
    message:
      "Email preview generated (no RESEND_API_KEY or SMTP credentials set in .env.local yet).",
  };
}
