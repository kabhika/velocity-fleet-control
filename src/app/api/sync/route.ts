// Reads Velocity's live workbooks from SharePoint (read only) and rebuilds the tables.
// Called by Vercel Cron (vercel.json) with Authorization: Bearer $CRON_SECRET (GET),
// or by a signed in admin from the "Sync now" button (POST). Crons only run on production,
// so on preview deployments the button is the only way to sync.
// Skips the download when no file's eTag has changed since the last good run.
import { NextResponse, type NextRequest } from "next/server";
import { currentMember } from "@/lib/fleet-data";
import { createAdminClient } from "@/lib/supabase/server";
import { fileContent, fileMeta, itemContent, listWorkbooks } from "@/lib/sync/graph";
import { parseDispatch } from "@/lib/sync/parse-dispatch";
import { PARSERS, mergeSources } from "@/lib/sync/parse-sources";
import { dispatchSource, sources } from "@/lib/sync/sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  return runSync(request.nextUrl.searchParams.get("force") === "1");
}

export async function POST() {
  const { member } = await currentMember();
  if (member?.role !== "admin") return NextResponse.json({ error: "admins only" }, { status: 403 });
  return runSync(true);
}

async function runSync(force: boolean) {
  const db = createAdminClient();
  const { data: last } = await db.from("sync_runs").select("source_etag").eq("ok", true).not("source_etag", "is", null)
    .order("id", { ascending: false }).limit(1).maybeSingle();

  // Dispatch and fuel: weekly files, synced one by one so a large backlog spreads over several runs.
  const dispatch = await syncDispatch(db).catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));

  try {
    const list = sources();
    const metas = await Promise.all(list.map((s) => fileMeta(s.site, s.path, s.library)));
    const fingerprint = metas.map((m) => m.eTag).join("|");
    if (!force && last?.source_etag === fingerprint) return NextResponse.json({ ok: true, skipped: "unchanged", dispatch });

    const parts = await Promise.all(list.map(async (s, i) => PARSERS[s.kind](await fileContent(s.site, s.path, s.library), metas[i].name)));
    const { warnings, ...payload } = mergeSources(parts);
    const newest = metas.map((m) => m.lastModified).sort().at(-1) ?? null;
    const { data: runId, error } = await db.rpc("replace_fleet_data", {
      payload, p_source: metas.map((m) => m.name).join(", "), p_etag: fingerprint, p_modified: newest, p_warnings: warnings,
      p_sources: metas.map((m, i) => ({ kind: list[i].kind, name: m.name, lastModified: m.lastModified, webUrl: m.webUrl, rows: parts[i].raw.length })),
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({
      ok: true, runId, warnings: warnings.length, dispatch,
      counts: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, (v as unknown[]).length])),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.from("sync_runs").insert({ ok: false, finished_at: new Date().toISOString(), error: message.slice(0, 2000) });
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

const MAX_FILES_PER_RUN = 8;

async function syncDispatch(db: ReturnType<typeof createAdminClient>) {
  const src = dispatchSource();
  const files = await listWorkbooks(src.site, src.folder, src.library);
  const { data: known } = await db.from("source_files").select("item_id, etag").eq("kind", "dispatch");
  const etags = new Map((known ?? []).map((k) => [k.item_id as string, k.etag as string]));
  // Newest first, so this week's sheet is always current before the backlog.
  const changed = files.filter((f) => etags.get(f.id) !== f.eTag).sort((a, b) => b.lastModified.localeCompare(a.lastModified));
  let done = 0;
  for (const f of changed.slice(0, MAX_FILES_PER_RUN)) {
    const parsed = await parseDispatch(await itemContent(src.site, f.id, src.library), f.id, f.name);
    const { error } = await db.rpc("replace_source_file", {
      p_file: { item_id: f.id, kind: "dispatch", path: f.path, name: f.name, etag: f.eTag, last_modified: f.lastModified, rows: parsed.rows, warnings: parsed.warnings },
      p_jobs: parsed.jobs, p_fuel: parsed.fuel,
    });
    if (error) throw new Error(`${f.name}: ${error.message}`);
    done++;
  }
  // Files deleted from SharePoint drop their rows (cascade).
  const live = new Set(files.map((f) => f.id));
  const gone = [...etags.keys()].filter((id) => !live.has(id));
  if (gone.length) await db.from("source_files").delete().in("item_id", gone);
  if (done) await db.from("sync_runs").insert({ ok: true, finished_at: new Date().toISOString(), source: `dispatch: ${done} file(s)` });
  return { files: files.length, parsed: done, remaining: Math.max(changed.length - done, 0), removed: gone.length };
}
