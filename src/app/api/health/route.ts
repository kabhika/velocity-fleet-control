import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** For an uptime monitor: database reachable and last sync age. No fleet data is returned. */
export async function GET() {
  try {
    const db = createAdminClient();
    const { data, error } = await db.from("sync_runs").select("finished_at, ok").eq("ok", true)
      .order("id", { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return NextResponse.json({ ok: true, lastGoodSync: data?.finished_at ?? null });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
