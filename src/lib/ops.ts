import "server-only";
import { addDays, sydneyToday } from "@/lib/dates";
import { LIVE } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type DispatchJob = {
  id: string; date: string | null; region: string | null; customer: string | null; bookie: string | null; equipment: string | null;
  job_id: string | null; truck: string | null; driver: string | null; run_type: string | null; destination: string | null;
  trailer_a: string | null; trailer_b: string | null; carrier: string | null; prestart: string | null; departure: string | null;
  delivery: string | null; notes: string | null;
};
export type FuelEntry = {
  id: string; date: string | null; truck: string | null; driver: string | null; amount: number | null; location: string | null;
  litres: number | null; adblue: string | null; paid: number | null; balance: number | null;
};

/** Monday to Sunday week containing the given day (Velocity's weekly dispatch files run Sunday to Saturday, but Monday start reads better). */
export function weekOf(day?: string) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(day ?? "") ? day! : sydneyToday();
  const dow = (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = addDays(d, -dow);
  return { day: d, start, end: addDays(start, 6), prev: addDays(start, -7), next: addDays(start, 7) };
}

export async function loadDispatch(start: string, end: string) {
  if (!LIVE) return { live: false as const, jobs: [] as DispatchJob[], fuel: [] as FuelEntry[], files: 0 };
  const db = await createClient();
  const [jobs, fuel, files] = await Promise.all([
    db.from("dispatch_jobs").select("*").gte("date", start).lte("date", end).order("date").order("region").order("truck").limit(5000),
    db.from("fuel_entries").select("*").gte("date", start).lte("date", end).order("date").order("truck").limit(5000),
    db.from("source_files").select("item_id", { count: "exact", head: true }),
  ]);
  return { live: true as const, jobs: (jobs.data ?? []) as DispatchJob[], fuel: ((fuel.data ?? []) as FuelEntry[]).map((f) => ({ ...f, amount: num(f.amount), litres: num(f.litres), paid: num(f.paid), balance: num(f.balance) })), files: files.count ?? 0 };
}

const num = (v: unknown) => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
