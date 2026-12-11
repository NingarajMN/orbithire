import { NextResponse } from "next/server";
import { runDailyDigest } from "@/lib/scheduler";
import { readStore } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { syncFirst?: boolean };
    const result = await runDailyDigest({
      force: true,
      syncFirst: body.syncFirst ?? false,
    });
    const store = await readStore();
    return NextResponse.json({
      ok: true,
      ...result,
      alertLogs: store.alertLogs,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run digest" },
      { status: 500 }
    );
  }
}
