import { runAllConnectors } from "./connectors";
import { buildDigestEmailHtml, getZonedDateParts, sendDigestEmail } from "./email";
import { readStore, writeStore } from "./store";
import { AlertLog, AlertSettings, JobListing } from "./types";

export async function syncJobsNow() {
  const store = await readStore();
  const existingMap = new Map<string, JobListing>(
    store.jobs.map((j) => [j.canonicalHash, j])
  );

  const { jobs, stats } = await runAllConnectors(store.settings, existingMap);
  store.jobs = jobs;
  store.lastSyncAt = new Date().toISOString();
  store.lastSyncStats = stats;
  await writeStore(store);

  return {
    totalJobs: jobs.length,
    newAccepted: stats.reduce((sum, s) => sum + s.accepted, 0),
    stats,
    lastSyncAt: store.lastSyncAt,
  };
}

export function selectDigestJobs(
  jobs: JobListing[],
  settings: AlertSettings,
  includeAlreadySent = false
) {
  const trackSet = new Set(settings.enabledTracks);
  const expSet = new Set(settings.enabledExperienceLevels);
  return jobs
    .filter((j) => j.status !== "dismissed" && j.status !== "applied")
    .filter((j) => j.tracks.some((t) => trackSet.has(t)))
    .filter((j) => expSet.has(j.experienceLevel))
    .filter((j) => (settings.indiaRemoteOnly ? j.remoteScope === "india-confirmed" : true))
    .filter((j) => (includeAlreadySent ? true : !j.notifiedInDigestDate))
    .slice(0, 80);
}

export async function runDailyDigest(options: { force?: boolean; syncFirst?: boolean } = {}) {
  if (options.syncFirst !== false) {
    await syncJobsNow();
  }

  const store = await readStore();
  const { settings } = store;
  const now = new Date();
  const zoned = getZonedDateParts(now, settings.timezone);

  if (!options.force) {
    if (!settings.scheduleEnabled) {
      return { triggered: false, reason: "Schedule is disabled in settings." };
    }
    const alreadySentToday = store.alertLogs.some(
      (log) => log.digestDate === zoned.dateStr && log.status === "sent"
    );
    if (alreadySentToday) {
      return { triggered: false, reason: `Digest already sent for ${zoned.dateStr}.` };
    }

    const nowMinutes = zoned.hour * 60 + zoned.minute;
    const targetMinutes = settings.alertHour * 60 + settings.alertMinute;
    if (nowMinutes < targetMinutes || nowMinutes > targetMinutes + 20) {
      return {
        triggered: false,
        reason: `Current time in ${settings.timezone} is ${zoned.formattedTime}; scheduled for ${String(
          settings.alertHour
        ).padStart(2, "0")}:${String(settings.alertMinute).padStart(2, "0")}.`,
      };
    }
  }

  const digestJobs = selectDigestJobs(store.jobs, settings, Boolean(options.force));

  if (digestJobs.length === 0) {
    const log: AlertLog = {
      id: `${Date.now()}`,
      digestDate: zoned.dateStr,
      sentAt: now.toISOString(),
      recipientEmail: settings.recipientEmail || "(not configured)",
      jobCount: 0,
      deliveryMethod: "preview-only",
      status: "skipped-empty",
      message: "No matching open India-eligible US remote jobs available to include in digest.",
    };
    store.alertLogs = [log, ...store.alertLogs].slice(0, 30);
    await writeStore(store);
    return { triggered: true, log, html: "" };
  }

  const { subject, html } = buildDigestEmailHtml(digestJobs, settings, zoned.dateStr);

  if (!settings.recipientEmail && !options.force) {
    return { triggered: false, reason: "Recipient email is not set." };
  }

  try {
    const delivery = settings.recipientEmail
      ? await sendDigestEmail({ to: settings.recipientEmail, subject, html })
      : {
          method: "preview-only" as const,
          message: "Preview generated (add your recipient email in Settings to deliver).",
        };

    if (!options.force && delivery.method !== "preview-only") {
      const sentIds = new Set(digestJobs.map((j) => j.id));
      store.jobs = store.jobs.map((j) =>
        sentIds.has(j.id) ? { ...j, notifiedInDigestDate: zoned.dateStr } : j
      );
    }

    const log: AlertLog = {
      id: `${Date.now()}`,
      digestDate: zoned.dateStr,
      sentAt: now.toISOString(),
      recipientEmail: settings.recipientEmail || "(preview mode)",
      jobCount: digestJobs.length,
      deliveryMethod: delivery.method,
      status: "sent",
      message: delivery.message,
    };
    store.alertLogs = [log, ...store.alertLogs].slice(0, 30);
    await writeStore(store);

    return { triggered: true, log, subject, html };
  } catch (err) {
    const log: AlertLog = {
      id: `${Date.now()}`,
      digestDate: zoned.dateStr,
      sentAt: now.toISOString(),
      recipientEmail: settings.recipientEmail || "(not set)",
      jobCount: digestJobs.length,
      deliveryMethod: "resend",
      status: "failed",
      message: err instanceof Error ? err.message : "Email send failed",
    };
    store.alertLogs = [log, ...store.alertLogs].slice(0, 30);
    await writeStore(store);
    return { triggered: true, log, subject, html };
  }
}

const globalForScheduler = globalThis as unknown as { __usRemoteSchedulerStarted?: boolean };

export function startLocalScheduler() {
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (globalForScheduler.__usRemoteSchedulerStarted) return;
  globalForScheduler.__usRemoteSchedulerStarted = true;

  const timer = setInterval(async () => {
    try {
      const res = await runDailyDigest({ force: false, syncFirst: true });
      if (res.triggered) {
        console.log("[9PM Scheduler] Daily digest executed:", res.log?.message);
      }
    } catch (e) {
      console.error("[9PM Scheduler] Error:", e);
    }
  }, 5 * 60 * 1000);
  timer.unref?.();
}
