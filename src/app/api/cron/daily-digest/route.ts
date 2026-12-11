import { NextResponse } from "next/server";
import { runDailyDigest } from "@/lib/scheduler";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    // On Vercel Free Hobby plan (once-daily cron at 0 2 * * * = 9 PM EST), force send if not sent today
    const isVercelCron = request.headers.get("user-agent")?.includes("vercel-cron") || process.env.VERCEL === "1";
    const result = await runDailyDigest({ force: isVercelCron, syncFirst: true });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cron execution failed" },
      { status: 500 }
    );
  }
}
