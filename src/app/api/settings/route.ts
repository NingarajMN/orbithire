import { NextResponse } from "next/server";
import { DEFAULT_SETTINGS, readStore, writeStore } from "@/lib/store";
import { AlertSettings } from "@/lib/types";

export async function GET() {
  const store = await readStore();
  return NextResponse.json(store.settings);
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Partial<AlertSettings>;
    const store = await readStore();
    store.settings = {
      ...DEFAULT_SETTINGS,
      ...store.settings,
      ...body,
    };
    await writeStore(store);
    return NextResponse.json({ ok: true, settings: store.settings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
