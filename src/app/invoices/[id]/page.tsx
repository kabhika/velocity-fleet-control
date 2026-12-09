"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useFleet } from "@/components/fleet-provider";
import { ActionRow, Empty, Field, PageHeader, Plate } from "@/components/fleet-ui";
import { payTone } from "@/components/tables";
import { Badge, SampleTag } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { daysBetween, fmtDate, money, relDays } from "@/lib/dates";
import { invoiceOverdue, invoiceTotal } from "@/lib/engine";

export default function InvoiceDetail() {
  const { id } = useParams<{ id: string }>();
  const f = useFleet();
  const i = f.data.invoices.find((x) => x.id === id);
  if (!i) return <Empty>Invoice not found. It may be sample data that is switched off. <Link href="/invoices" className="underline">Back to invoices</Link></Empty>;
  const asset = i.assetId ? f.assetById.get(i.assetId) : undefined;
  const action = f.allActions.find((a) => a.id === `inv-${i.id}`);
  const days = daysBetween(f.today, i.due);
  return (
    <div className="space-y-6">
      <PageHeader back={{ href: "/invoices", label: "Invoices" }} eyebrow={`${i.supplier} · ${i.number}`} title={money(invoiceTotal(i))}>
        <Badge tone={payTone(i, f.today)} className="text-xs">{invoiceOverdue(i, f.today) ? `Overdue, ${relDays(days)}` : i.status}</Badge>
        {i.sample && <SampleTag />}
      </PageHeader>
      {action && <Card className="overflow-hidden"><CardHeader><CardTitle>Next step</CardTitle></CardHeader><ActionRow action={action} /></Card>}
      <Card>
        <CardHeader><CardTitle>Invoice</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-6 md:grid-cols-4">
            <Field label="Supplier">{i.supplier}</Field>
            <Field label="Invoice number" mono>{i.number}</Field>
            <Field label="Invoice date">{fmtDate(i.invoiceDate)}</Field>
            <Field label="Due date">{fmtDate(i.due)}</Field>
            <Field label="Amount ex GST">{money(i.exGst)}</Field>
            <Field label="GST">{money(i.gst)}</Field>
            <Field label="Total inc GST">{money(invoiceTotal(i))}</Field>
            <Field label="Status">{i.status}</Field>
            <Field label="Category">{i.category}</Field>
            <Field label="Approved by">{i.approvedBy}</Field>
            <Field label="Paid">{i.paid ? fmtDate(i.paid) : null}</Field>
            <Field label="Asset">{asset ? <Link href={`/fleet/${asset.id}`}><Plate rego={asset.rego} /></Link> : "General, no asset"}</Field>
          </dl>
          <p className="mt-4 text-sm"><span className="text-ink-mute">Work: </span>{i.description}</p>
          {i.notes && <p className="mt-3 rounded-lg bg-paper/70 p-3 text-sm text-ink-soft">{i.notes}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
