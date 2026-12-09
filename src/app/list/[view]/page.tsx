"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useFleet } from "@/components/fleet-provider";
import { ActionRow, Empty, PageHeader } from "@/components/fleet-ui";
import { AssetTable, DefectTable, InvoiceTable, JobTable, TyreTable } from "@/components/tables";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fmtDate, money } from "@/lib/dates";
import { QUADRANTS, RULES } from "@/lib/engine";
import type { AssetStatus, Quadrant } from "@/lib/types";

export default function ListView() {
  const { view } = useParams<{ view: string }>();
  const f = useFleet();
  const [q, setQ] = useState("");
  const match = (...xs: (string | null | undefined)[]) => !q || xs.some((x) => x?.toLowerCase().includes(q.toLowerCase()));
  const regoOf = (id: string | null | undefined) => (id ? f.assetById.get(id)?.rego : "");

  const content = useMemo(() => {
    type S = AssetStatus;
    const byDue = (a: S, b: S) => (a.daysToDue ?? 9e9) - (b.daysToDue ?? 9e9);
    const assets = (title: string, desc: string, filter: (s: S) => boolean, sort: (a: S, b: S) => number = byDue) => ({
      title, desc, kind: "assets" as const, rows: f.statuses.filter(filter).sort(sort),
    });
    if (/^q[1-4]$/.test(view)) {
      const quad = view.toUpperCase() as Quadrant;
      return { title: `${quad} · ${QUADRANTS[quad].title}`, desc: `${QUADRANTS[quad].hint}. Oldest or most overdue first.`, kind: "actions" as const, rows: f.byQuadrant(quad) };
    }
    switch (view) {
      case "data-gaps": return { title: "Record gaps", desc: "Missing data that weakens due dates and spend figures. Click a line to see the records.", kind: "actions" as const, rows: f.actions.filter((a) => a.kind === "data_gap") };
      case "services-overdue": return assets("Services overdue", "Last scheduled service plus the service interval is in the past. Most overdue first.", (s) => s.serviceState === "overdue");
      case "services-due-7": return assets("Services due within 7 days", "Book these this week.", (s) => s.serviceState === "due7");
      case "services-due-30": return assets("Services due in the next 30 days", "Soonest first. Includes the ones due within 7 days.", (s) => s.serviceState === "due7" || s.serviceState === "due30");
      case "vor": return assets("Vehicles off road", "Open defects flagged off road.", (s) => s.offRoad);
      case "repeat-repairs": return assets("Repeat repairs", `${RULES.repeatRepairCount} or more repair, tyre or breakdown jobs in the last ${RULES.repeatRepairDays} days. Worth a root cause check.`, (s) => s.repairs90 >= RULES.repeatRepairCount, (a, b) => b.repairs90 - a.repairs90);
      case "gap-noservice": return assets("No scheduled service on record", "These assets have no Scheduled Service row, so the next due date cannot be worked out.", (s) => !s.lastService, (a, b) => a.asset.rego.localeCompare(b.asset.rego));
      case "gap-duplicates": return assets("Registrations that look duplicated", "Same rego with zero and letter O swapped. Confirm with Velocity which one is real.", (s) => f.dupIds.has(s.asset.id), (a, b) => a.asset.rego.replace(/O/g, "0").localeCompare(b.asset.rego.replace(/O/g, "0")));
      case "gap-make": return assets("Make or model missing", "Fill these in on the Asset Register.", (s) => !s.asset.make || !s.asset.model, (a, b) => a.asset.rego.localeCompare(b.asset.rego));
      case "gap-odometer": return assets("No odometer reading", "Without odometer readings, km based service intervals cannot work.", (s) => s.asset.odometer === null, (a, b) => a.asset.rego.localeCompare(b.asset.rego));
      case "gap-cost": return { title: "Jobs with no cost recorded", desc: "Add labour, parts or other cost so spend is accurate.", kind: "jobs" as const, rows: f.data.services.filter((j) => j.total === null && !j.sample).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")) };
      case "defects-open": return { title: "Open defects and breakdowns", desc: "Most severe first, then oldest.", kind: "defects" as const, rows: f.openDefects };
      case "invoices-overdue": return { title: "Invoices overdue", desc: "Past due date and not paid. Oldest first.", kind: "invoices" as const, rows: f.overdueInvoices };
      case "invoices-due": return { title: "Invoices due", desc: `Unpaid invoices that are overdue or due in the next ${RULES.dueSoonWindow} days. Earliest due first.`, kind: "invoices" as const, rows: f.dueInvoices };
      case "invoices-unpaid": return { title: "All unpaid invoices", desc: "Earliest due first.", kind: "invoices" as const, rows: f.unpaid };
      case "spend-workshop": return { title: "Workshop and maintenance spend", desc: `This financial year from ${fmtDate(f.fyStart)}, ex GST. Read from invoices when there are any, otherwise from job costs on the Services register.`, kind: "spend-workshop" as const, rows: [] };
      case "spend-tyres": return { title: "Tyre spend", desc: `This financial year from ${fmtDate(f.fyStart)}, ex GST. Tyres register costs plus invoices in the Tyres category.`, kind: "spend-tyres" as const, rows: [] };
      default: return null;
    }
  }, [view, f]);

  if (!content) return <Empty>Unknown list. <Link href="/" className="underline">Back to today</Link></Empty>;

  let body: React.ReactNode; let count = content.rows.length;
  switch (content.kind) {
    case "actions": {
      const rows = content.rows.filter((a) => match(a.title, a.detail));
      count = rows.length;
      body = rows.length ? <div className="divide-y divide-line">{rows.map((a) => <ActionRow key={a.id} action={a} />)}</div> : <Empty>Nothing here right now.</Empty>;
      break;
    }
    case "assets": { const rows = content.rows.filter((s) => match(s.asset.rego, s.asset.type)); count = rows.length; body = <AssetTable rows={rows} empty="No vehicles in this list right now." />; break; }
    case "defects": { const rows = content.rows.filter((d) => match(d.description, regoOf(d.assetId), d.assignedTo)); count = rows.length; body = <DefectTable rows={rows} empty="No open defects." />; break; }
    case "invoices": { const rows = content.rows.filter((i) => match(i.supplier, i.number, regoOf(i.assetId), i.description)); count = rows.length; body = <InvoiceTable rows={rows} empty="No invoices in this list." />; break; }
    case "jobs": { const rows = content.rows.filter((j) => match(j.description, regoOf(j.assetId), j.jobType)); count = rows.length; body = <JobTable rows={rows} />; break; }
    case "spend-workshop": {
      const inv = f.workshopInvoices.filter((i) => match(i.supplier, i.number, regoOf(i.assetId), i.description));
      count = inv.length || f.costedJobs.length;
      body = (
        <div>
          <div className="border-b border-line px-5 py-4 font-display text-3xl font-bold">{money(f.kpis.workshopSpend)} <span className="text-sm font-normal text-ink-mute">ex GST</span></div>
          {inv.length ? <InvoiceTable rows={inv} /> : f.costedJobs.length ? <JobTable rows={f.costedJobs} /> :
            <Empty>No costs are recorded in the workbook yet. {f.kpis.uncostedJobs} jobs this year have no cost. <Link className="underline" href="/list/gap-cost">See them</Link></Empty>}
        </div>
      );
      break;
    }
    case "spend-tyres": {
      count = f.tyreInvoices.length + f.data.tyres.length;
      body = (
        <div>
          <div className="border-b border-line px-5 py-4 font-display text-3xl font-bold">{money(f.kpis.tyreSpend)} <span className="text-sm font-normal text-ink-mute">ex GST</span></div>
          <div className="px-5 pt-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-mute">Tyre invoices</div>
          <InvoiceTable rows={f.tyreInvoices} empty="No tyre invoices." />
          <div className="px-5 pt-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-mute">Tyre register</div>
          <TyreTable rows={[...f.data.tyres].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))} />
        </div>
      );
      break;
    }
  }

  return (
    <div>
      <PageHeader back={{ href: "/", label: "Today" }} eyebrow={`${count} ${count === 1 ? "item" : "items"}`} title={content.title}>
        <Input placeholder="Search rego, supplier, text" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
      </PageHeader>
      <Card className="overflow-hidden">
        <CardHeader><p className="text-sm text-ink-soft">{content.desc}</p></CardHeader>
        {body}
      </Card>
    </div>
  );
}
