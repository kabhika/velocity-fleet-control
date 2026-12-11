import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Defect, FleetData, Invoice } from "@/lib/types";

type R = Record<string, unknown>;
const n = (v: unknown) => (v == null ? null : Number(v));
const s = (v: unknown) => (v == null ? null : String(v));

export type LiveMeta = {
  lastSync: { at: string | null; sourceModified: string | null; ok: boolean; error: string | null; warnings: string[] } | null;
  handled: string[];
};

/** Loads everything the dashboard needs as the signed in user (RLS applies). */
export async function loadFleet(): Promise<{ data: FleetData; meta: LiveMeta }> {
  const db = await createClient();
  const all = (t: string) => db.from(t).select("*").limit(10000);
  const [assets, services, tyres, defects, invoices, runs, handled] = await Promise.all([
    all("assets").order("id"), all("services").order("date"), all("tyres").order("date"),
    all("defects").order("reported"), all("invoices").order("invoice_date"),
    db.from("sync_runs").select("*").order("id", { ascending: false }).limit(20),
    db.from("action_handled").select("action_id"),
  ]);
  const err = [assets, services, tyres, defects, invoices, runs, handled].find((x) => x.error)?.error;
  if (err) throw new Error(err.message);

  const good = (runs.data as R[]).find((r) => r.ok === true && r.counts != null);
  const latest = (runs.data as R[])[0];

  const data: FleetData = {
    source: s(good?.source) ?? "SharePoint workbook",
    exportedAt: s(good?.finished_at) ?? new Date().toISOString(),
    settings: { defaultIntervalMonths: 3 },
    assets: (assets.data as R[]).map((a) => ({
      id: String(a.id), rego: String(a.rego), type: String(a.type), make: s(a.make), model: s(a.model), year: s(a.year),
      vin: s(a.vin), unit: s(a.unit), depot: s(a.depot), inService: s(a.in_service), odometer: n(a.odometer),
      engineHours: n(a.engine_hours), intervalKm: n(a.interval_km), intervalMonths: n(a.interval_months),
      tyreSize: s(a.tyre_size), notes: s(a.notes),
    })),
    services: (services.data as R[]).map((j) => ({
      id: String(j.id), date: s(j.date), assetId: String(j.asset_id), odometer: n(j.odometer), jobType: String(j.job_type),
      description: s(j.description), workshop: s(j.workshop), labour: n(j.labour), parts: n(j.parts), other: n(j.other),
      total: n(j.total), ref: s(j.ref), notes: s(j.notes),
    })),
    tyres: (tyres.data as R[]).map((t) => ({
      id: String(t.id), date: s(t.date), assetId: String(t.asset_id), position: s(t.position), action: s(t.action),
      cost: n(t.cost), reason: s(t.reason), notes: s(t.notes),
    })),
    defects: (defects.data as R[]).map((d) => ({
      id: String(d.id), reported: s(d.reported) ?? "", assetId: s(d.asset_id) ?? "", reportedBy: s(d.reported_by),
      location: s(d.location), description: String(d.description), severity: (s(d.severity) ?? "Medium") as Defect["severity"],
      offRoad: Boolean(d.off_road), action: s(d.action), status: (s(d.status) ?? "Open") as Defect["status"],
      assignedTo: s(d.assigned_to), target: s(d.target), closed: s(d.closed), cost: n(d.cost), notes: s(d.notes),
    })),
    invoices: (invoices.data as R[]).map((i) => ({
      id: String(i.id), invoiceDate: s(i.invoice_date) ?? "", supplier: s(i.supplier) ?? "Unknown supplier",
      number: s(i.number) ?? "", assetId: s(i.asset_id), category: s(i.category) ?? "Other",
      description: s(i.description) ?? "", exGst: n(i.ex_gst) ?? 0, gst: n(i.gst) ?? 0,
      status: (s(i.status) ?? "Not Received") as Invoice["status"], due: s(i.due) ?? "", paid: s(i.paid),
      approvedBy: s(i.approved_by), notes: s(i.notes),
    })),
  };

  return {
    data,
    meta: {
      lastSync: latest ? {
        at: s(good?.finished_at), sourceModified: s(good?.source_modified), ok: latest.ok === true,
        error: latest.ok === false ? s(latest.error) : null, warnings: (good?.warnings as string[] | null) ?? [],
      } : null,
      handled: (handled.data as R[]).map((h) => String(h.action_id)),
    },
  };
}

export async function currentMember() {
  const db = await createClient();
  const { data: claims } = await db.auth.getClaims();
  const email = (claims?.claims?.email as string | undefined)?.toLowerCase() ?? null;
  if (!email) return { email: null, member: null };
  const { data } = await db.from("app_users").select("email, full_name, role, active").eq("email", email).maybeSingle();
  return { email, member: data?.active ? data : null };
}
