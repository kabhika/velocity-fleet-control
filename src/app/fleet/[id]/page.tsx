"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useFleet } from "@/components/fleet-provider";
import { ActionRow, Empty, Field, PageHeader, Plate, ServicePill } from "@/components/fleet-ui";
import { DefectTable, InvoiceTable, JobTable, TyreTable } from "@/components/tables";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtDate, money, relDays } from "@/lib/dates";
import { invoiceTotal } from "@/lib/engine";
import { cn } from "@/lib/utils";

export default function AssetDetail() {
  const { id } = useParams<{ id: string }>();
  const f = useFleet();
  const s = f.statusById.get(decodeURIComponent(id));
  if (!s) return <Empty>Asset not found. <Link href="/fleet" className="underline">Back to fleet</Link></Empty>;
  const a = s.asset;
  const actions = f.allActions.filter((x) => x.assetId === a.id);
  const defects = f.data.defects.filter((d) => d.assetId === a.id).sort((x, y) => y.reported.localeCompare(x.reported));
  const invoices = f.data.invoices.filter((i) => i.assetId === a.id).sort((x, y) => y.invoiceDate.localeCompare(x.invoiceDate));
  const tyres = f.data.tyres.filter((t) => t.assetId === a.id);
  const spend = invoices.reduce((t, i) => t + invoiceTotal(i), 0);
  return (
    <div className="space-y-6">
      <PageHeader back={{ href: "/fleet", label: "Fleet" }} eyebrow={a.type}
        title={<span className="flex flex-wrap items-center gap-3"><Plate rego={a.rego} size="lg" />{s.offRoad && <Badge tone="red" className="text-xs">Off road</Badge>}{s.flaggedNotInUse && <Badge tone="grey">Marked not in use in Oct sheet</Badge>}</span>} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Next service" value={s.nextDue ? fmtDate(s.nextDue) : "Unknown"} sub={s.nextDue ? relDays(s.daysToDue) : "No scheduled service on record"} tone={s.serviceState === "overdue" ? "text-signal-red" : s.serviceState === "due7" ? "text-[#9a6400]" : "text-ink"} extra={<ServicePill state={s.serviceState} />} />
        <Stat label="Open defects" value={String(s.openDefects.length)} sub={s.openDefects[0]?.description ?? "None open"} tone={s.openDefects.length ? "text-[#9a6400]" : "text-ink/30"} />
        <Stat label="Repairs last 90 days" value={String(s.repairs90)} sub={s.repairs90 >= 3 ? "Repeat repair flag" : "Within normal"} tone={s.repairs90 >= 3 ? "text-steel" : "text-ink"} />
        <Stat label="Invoiced" value={money(spend)} sub={`${invoices.length} invoices inc GST`} tone="text-ink" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader><CardTitle>What needs doing</CardTitle><span className="text-xs text-ink-mute">{actions.length} actions</span></CardHeader>
          <div className="divide-y divide-line">{actions.length ? actions.map((x) => <ActionRow key={x.id} action={x} />) : <Empty>Nothing outstanding for this asset.</Empty>}</div>
        </Card>
        <Card>
          <CardHeader><CardTitle>Asset details</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4">
              <Field label="Asset ID" mono>{a.id}</Field>
              <Field label="Depot">{a.depot}</Field>
              <Field label="Make">{a.make}</Field>
              <Field label="Model">{a.model}</Field>
              <Field label="Odometer">{a.odometer?.toLocaleString("en-AU")}</Field>
              <Field label="Service interval">{a.intervalMonths ? `${a.intervalMonths} months` : `${f.data.settings.defaultIntervalMonths} months (default, to confirm)`}</Field>
              <Field label="Last service">{s.lastService ? fmtDate(s.lastService) : null}</Field>
              <Field label="VIN">{a.vin}</Field>
            </dl>
            {s.gaps.length > 0 && (
              <div className="mt-3 rounded-lg border border-dashed border-line bg-paper/60 p-3">
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-mute">Record gaps</div>
                <ul className="list-inside list-disc text-[13px] text-ink-soft">{s.gaps.map((g) => <li key={g}>{g}</li>)}</ul>
              </div>
            )}
            {a.notes && <p className="mt-3 text-xs text-ink-mute">{a.notes}</p>}
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden"><CardHeader><CardTitle>Defects</CardTitle></CardHeader><DefectTable rows={defects} empty="No defects recorded." /></Card>
      <Card className="overflow-hidden"><CardHeader><CardTitle>Service and repair history</CardTitle><span className="text-xs text-ink-mute">{s.jobs.length} jobs, newest first</span></CardHeader><JobTable rows={s.jobs} showAsset={false} /></Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden"><CardHeader><CardTitle>Invoices</CardTitle></CardHeader><InvoiceTable rows={invoices} empty="No invoices for this asset." /></Card>
        <Card className="overflow-hidden"><CardHeader><CardTitle>Tyres</CardTitle></CardHeader><TyreTable rows={tyres} /></Card>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, tone, extra }: { label: string; value: string; sub: string; tone: string; extra?: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2"><span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-mute">{label}</span>{extra}</div>
      <div className={cn("mt-2 font-display text-[28px] font-bold leading-none", tone)}>{value}</div>
      <div className="mt-1 truncate text-xs text-ink-soft">{sub}</div>
    </Card>
  );
}
