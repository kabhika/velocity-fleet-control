"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFleet } from "@/components/fleet-provider";
import { Empty, Plate, ServicePill, SeverityPill } from "@/components/fleet-ui";
import { Badge, SampleTag } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { daysBetween, fmtDate, money, relDays } from "@/lib/dates";
import { invoiceOverdue, invoiceTotal } from "@/lib/engine";
import type { AssetStatus, Defect, Invoice, ServiceJob, TyreEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

function useRowNav() {
  const router = useRouter();
  return (href: string) => ({
    onClick: (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest("a,button")) router.push(href); },
    className: "cursor-pointer hover:bg-paper/70",
  });
}

export function AssetTable({ rows, empty = "No vehicles match." }: { rows: AssetStatus[]; empty?: string }) {
  const nav = useRowNav();
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <Table>
      <THead><TR><TH>Rego</TH><TH>Type</TH><TH>Service</TH><TH>Last service</TH><TH>Next due</TH><TH className="text-right">Open defects</TH><TH className="text-right">Repairs 90d</TH></TR></THead>
      <TBody>
        {rows.map((s) => (
          <TR key={s.asset.id} {...nav(`/fleet/${s.asset.id}`)}>
            <TD><Link href={`/fleet/${s.asset.id}`}><Plate rego={s.asset.rego} /></Link>{s.offRoad && <Badge tone="red" className="ml-2">Off road</Badge>}</TD>
            <TD className="text-ink-soft">{s.asset.type}</TD>
            <TD><ServicePill state={s.serviceState} /></TD>
            <TD className="whitespace-nowrap">{s.lastService ? fmtDate(s.lastService) : <span className="text-ink-mute">None on record</span>}</TD>
            <TD className="whitespace-nowrap">
              {s.nextDue ? <><span>{fmtDate(s.nextDue)}</span> <span className={cn("ml-1 font-mono text-xs", s.daysToDue! < 0 ? "text-signal-red" : "text-ink-mute")}>{relDays(s.daysToDue)}</span></> : <span className="text-ink-mute">Unknown</span>}
            </TD>
            <TD className={cn("text-right font-mono", s.openDefects.length ? "font-semibold text-ink" : "text-ink-mute")}>{s.openDefects.length}</TD>
            <TD className={cn("text-right font-mono", s.repairs90 >= 3 ? "font-semibold text-steel" : "text-ink-mute")}>{s.repairs90}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export function DefectTable({ rows, empty = "No defects." }: { rows: Defect[]; empty?: string }) {
  const nav = useRowNav();
  const { assetById, today } = useFleet();
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <Table>
      <THead><TR><TH>Rego</TH><TH>Defect</TH><TH>Severity</TH><TH>Status</TH><TH>Reported</TH><TH>Target</TH><TH>Assigned</TH></TR></THead>
      <TBody>
        {rows.map((d) => {
          const late = d.status !== "Closed" && d.target && daysBetween(today, d.target) < 0;
          return (
            <TR key={d.id} {...nav(`/defects/${d.id}`)}>
              <TD><Link href={`/fleet/${d.assetId}`}><Plate rego={assetById.get(d.assetId)?.rego ?? d.assetId} /></Link></TD>
              <TD className="max-w-[340px]"><span className="font-medium">{d.description}</span> {d.offRoad && <Badge tone="red" className="ml-1">Off road</Badge>} {d.sample && <SampleTag />}</TD>
              <TD><SeverityPill sev={d.severity} /></TD>
              <TD className="whitespace-nowrap text-ink-soft">{d.status}</TD>
              <TD className="whitespace-nowrap">{fmtDate(d.reported)} <span className="ml-1 font-mono text-xs text-ink-mute">{d.status === "Closed" || !d.reported ? "" : `${daysBetween(d.reported, today)}d`}</span></TD>
              <TD className={cn("whitespace-nowrap", late && "font-semibold text-signal-red")}>{d.target ? fmtDate(d.target) : "Not set"}{late && " · missed"}</TD>
              <TD className="text-ink-soft">{d.assignedTo ?? <span className="text-ink-mute">Unassigned</span>}</TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}

export function payTone(i: Invoice, today: string) {
  if (i.status === "Paid") return "green" as const;
  if (invoiceOverdue(i, today)) return "red" as const;
  if (i.status === "Disputed") return "amber" as const;
  return "grey" as const;
}

export function InvoiceTable({ rows, empty = "No invoices." }: { rows: Invoice[]; empty?: string }) {
  const nav = useRowNav();
  const { assetById, today } = useFleet();
  if (!rows.length) return <Empty>{empty}</Empty>;
  const total = rows.reduce((t, i) => t + invoiceTotal(i), 0);
  return (
    <Table>
      <THead><TR><TH>Supplier</TH><TH>Invoice</TH><TH>Rego</TH><TH>Description</TH><TH>Status</TH><TH>Due</TH><TH className="text-right">Total inc GST</TH></TR></THead>
      <TBody>
        {rows.map((i) => {
          const days = daysBetween(today, i.due);
          return (
            <TR key={i.id} {...nav(`/invoices/${i.id}`)}>
              <TD className="font-medium">{i.supplier} {i.sample && <SampleTag />}</TD>
              <TD className="font-mono text-xs">{i.number}</TD>
              <TD>{i.assetId ? <Link href={`/fleet/${i.assetId}`}><Plate rego={assetById.get(i.assetId)?.rego ?? i.assetId} /></Link> : <span className="text-ink-mute">General</span>}</TD>
              <TD className="max-w-[260px] truncate text-ink-soft">{i.description}</TD>
              <TD><Badge tone={payTone(i, today)}>{invoiceOverdue(i, today) ? "Overdue" : i.status}</Badge></TD>
              <TD className="whitespace-nowrap">{fmtDate(i.due)} {i.status !== "Paid" && <span className={cn("ml-1 font-mono text-xs", days < 0 ? "text-signal-red" : "text-ink-mute")}>{relDays(days)}</span>}</TD>
              <TD className="text-right font-mono">{money(invoiceTotal(i))}</TD>
            </TR>
          );
        })}
        <TR><TD colSpan={6} className="text-right text-xs font-semibold uppercase tracking-wider text-ink-mute">Total</TD><TD className="text-right font-mono font-semibold">{money(total)}</TD></TR>
      </TBody>
    </Table>
  );
}

export function JobTable({ rows, showAsset = true, empty = "No jobs." }: { rows: ServiceJob[]; showAsset?: boolean; empty?: string }) {
  const { assetById } = useFleet();
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <Table>
      <THead><TR><TH>Date</TH>{showAsset && <TH>Rego</TH>}<TH>Job type</TH><TH>Work</TH><TH>Workshop</TH><TH>Source</TH><TH className="text-right">Cost</TH></TR></THead>
      <TBody>
        {rows.map((j) => (
          <TR key={j.id}>
            <TD className="whitespace-nowrap">{j.date ? fmtDate(j.date) : <span className="text-ink-mute">Undated</span>}</TD>
            {showAsset && <TD><Link href={`/fleet/${j.assetId}`}><Plate rego={assetById.get(j.assetId)?.rego ?? j.assetId} /></Link></TD>}
            <TD><Badge tone={j.jobType === "Scheduled Service" ? "green" : j.jobType === "Repair" ? "blue" : "grey"}>{j.jobType}</Badge></TD>
            <TD className="max-w-[340px] capitalize">{(j.description ?? "").toLowerCase()} {j.sample && <SampleTag />}</TD>
            <TD className="text-ink-soft">{j.workshop ?? <span className="text-ink-mute">Not recorded</span>}</TD>
            <TD className="font-mono text-[11px] text-ink-mute">{j.ref}</TD>
            <TD className="text-right font-mono">{j.total === null ? <span className="text-ink-mute">None</span> : money(j.total)}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export function TyreTable({ rows }: { rows: TyreEvent[] }) {
  const { assetById } = useFleet();
  if (!rows.length) return <Empty>No tyre events.</Empty>;
  return (
    <Table>
      <THead><TR><TH>Date</TH><TH>Rego</TH><TH>Action</TH><TH>Detail</TH><TH className="text-right">Cost</TH></TR></THead>
      <TBody>
        {rows.map((t) => (
          <TR key={t.id}>
            <TD className="whitespace-nowrap">{fmtDate(t.date)}</TD>
            <TD><Link href={`/fleet/${t.assetId}`}><Plate rego={assetById.get(t.assetId)?.rego ?? t.assetId} /></Link></TD>
            <TD><Badge tone="grey">{t.action}</Badge></TD>
            <TD className="capitalize">{(t.reason ?? "").toLowerCase()}</TD>
            <TD className="text-right font-mono">{t.cost === null ? <span className="text-ink-mute">None</span> : money(t.cost)}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
