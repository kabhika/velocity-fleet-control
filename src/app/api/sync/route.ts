// Pulls the workbook from SharePoint and replaces the register tables.
// Called by Vercel Cron (see vercel.json) with Authorization: Bearer $CRON_SECRET.
// Skips the download when the file's eTag has not changed since the last good run.
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { fetchWorkbook } from "@/lib/sync/graph";
import { parseWorkbook } from "@/lib/sync/parse-workbook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const force = request.nextUrl.searchParams.get("force") === "1";
  const db = createAdminClient();

  const { data: last } = await db.from("sync_runs").select("source_etag").eq("ok", true)
    .order("id", { ascending: false }).limit(1).maybeSingle();

  try {
    const { meta, buffer } = await fetchWorkbook({ ifNotETag: force ? null : last?.source_etag });
    if (!buffer) return NextResponse.json({ ok: true, skipped: "unchanged", lastModified: meta.lastModified });

    const parsed = await parseWorkbook(buffer);
    const { warnings, ...payload } = parsed;
    const { data: runId, error } = await db.rpc("replace_fleet_data", {
      payload, p_source: meta.name, p_etag: meta.eTag, p_modified: meta.lastModified, p_warnings: warnings,
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({
      ok: true, runId, lastModified: meta.lastModified, warnings: warnings.length,
      counts: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, v.length])),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    // Keep the last good data; record the failure so the app can show a banner.
    await db.from("sync_runs").insert({ ok: false, finished_at: new Date().toISOString(), error: message.slice(0, 2000) });
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
