import { NextResponse } from "next/server";
import { syncJobsNow } from "@/lib/scheduler";
import { readStore } from "@/lib/store";

export async function POST() {
  try {
    const summary = await syncJobsNow();
    const store = await readStore();
    return NextResponse.json({
      ok: true,
      summary,
      jobs: store.jobs,
      lastSyncAt: store.lastSyncAt,
      lastSyncStats: store.lastSyncStats,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}
