"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useFleet } from "@/components/fleet-provider";
import { ActionRow, Empty, Field, PageHeader, Plate, SeverityPill } from "@/components/fleet-ui";
import { Badge, SampleTag } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { daysBetween, fmtDate, money } from "@/lib/dates";

export default function DefectDetail() {
  const { id } = useParams<{ id: string }>();
  const f = useFleet();
  const d = f.data.defects.find((x) => x.id === id);
  if (!d) return <Empty>Defect not found. It may be sample data that is switched off. <Link href="/defects" className="underline">Back to defects</Link></Empty>;
  const asset = f.assetById.get(d.assetId);
  const action = f.allActions.find((a) => a.id === `def-${d.id}`);
  const late = d.status !== "Closed" && d.target && daysBetween(f.today, d.target) < 0;
  return (
    <div className="space-y-6">
      <PageHeader back={{ href: "/defects", label: "Defects" }} eyebrow={`Defect ${d.id}`} title={d.description} />
      <div className="flex flex-wrap items-center gap-2">
        {asset && <Link href={`/fleet/${asset.id}`}><Plate rego={asset.rego} size="lg" /></Link>}
        <SeverityPill sev={d.severity} />
        {d.offRoad && <Badge tone="red">Vehicle off road</Badge>}
        <Badge tone={d.status === "Closed" ? "green" : "grey"}>{d.status}</Badge>
        {late && <Badge tone="red">Target missed</Badge>}
        {d.sample && <SampleTag />}
      </div>
      {action && <Card className="overflow-hidden"><CardHeader><CardTitle>Next step</CardTitle></CardHeader><ActionRow action={action} /></Card>}
      <Card>
        <CardHeader><CardTitle>Details</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-6 md:grid-cols-4">
            <Field label="Reported">{fmtDate(d.reported)}</Field>
            <Field label="Days open">{d.status === "Closed" ? "Closed" : d.reported ? daysBetween(d.reported, f.today) : "No date recorded"}</Field>
            <Field label="Reported by">{d.reportedBy}</Field>
            <Field label="Location">{d.location}</Field>
            <Field label="Repair required">{d.action}</Field>
            <Field label="Assigned to">{d.assignedTo}</Field>
            <Field label="Target date">{d.target ? fmtDate(d.target) : null}</Field>
            <Field label="Closed">{d.closed ? fmtDate(d.closed) : null}</Field>
            <Field label="Repair cost">{d.cost !== null ? money(d.cost) : null}</Field>
            <Field label="Asset type">{asset?.type}</Field>
          </dl>
          {d.notes && <p className="mt-4 rounded-lg bg-paper/70 p-3 text-sm text-ink-soft">{d.notes}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
