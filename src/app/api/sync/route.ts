// Reads Velocity's live workbooks from SharePoint (read only) and rebuilds the tables.
// Called by Vercel Cron (vercel.json) with Authorization: Bearer $CRON_SECRET.
// Skips the download when no file's eTag has changed since the last good run.
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { fileContent, fileMeta } from "@/lib/sync/graph";
import { PARSERS, mergeSources } from "@/lib/sync/parse-sources";
import { sources } from "@/lib/sync/sources";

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
    const list = sources();
    const metas = await Promise.all(list.map((s) => fileMeta(s.site, s.path)));
    const fingerprint = metas.map((m) => m.eTag).join("|");
    if (!force && last?.source_etag === fingerprint) return NextResponse.json({ ok: true, skipped: "unchanged" });

    const parts = await Promise.all(list.map(async (s, i) => PARSERS[s.kind](await fileContent(s.site, s.path), metas[i].name)));
    const { warnings, ...payload } = mergeSources(parts);
    const newest = metas.map((m) => m.lastModified).sort().at(-1) ?? null;
    const { data: runId, error } = await db.rpc("replace_fleet_data", {
      payload, p_source: metas.map((m) => m.name).join(", "), p_etag: fingerprint, p_modified: newest, p_warnings: warnings,
      p_sources: metas.map((m, i) => ({ kind: list[i].kind, name: m.name, lastModified: m.lastModified, webUrl: m.webUrl, rows: parts[i].raw.length })),
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({
      ok: true, runId, warnings: warnings.length,
      counts: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, (v as unknown[]).length])),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.from("sync_runs").insert({ ok: false, finished_at: new Date().toISOString(), error: message.slice(0, 2000) });
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
