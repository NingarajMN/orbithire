import { NextResponse } from "next/server";
import { getConfiguredEmailProvider } from "@/lib/email";
import { readStore, writeStore } from "@/lib/store";
import { JobStatus } from "@/lib/types";

export async function GET() {
  const store = await readStore();
  return NextResponse.json({
    ...store,
    emailProvider: getConfiguredEmailProvider(),
    extraApis: {
      adzuna: Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
      jsearch: Boolean(process.env.RAPIDAPI_KEY),
    },
  });
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as { id?: string; status?: JobStatus };
    if (!body.id || !body.status) {
      return NextResponse.json({ error: "Missing id or status" }, { status: 400 });
    }
    const store = await readStore();
    store.jobs = store.jobs.map((j) =>
      j.id === body.id ? { ...j, status: body.status! } : j
    );
    await writeStore(store);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
