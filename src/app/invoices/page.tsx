"use client";
import { useState } from "react";
import { useFleet } from "@/components/fleet-provider";
import { PageHeader } from "@/components/fleet-ui";
import { InvoiceTable } from "@/components/tables";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function Invoices() {
  const { data, unpaid, overdueInvoices, dueInvoices } = useFleet();
  const tabs = { due: ["Due", dueInvoices], overdue: ["Overdue", overdueInvoices], unpaid: ["Unpaid", unpaid], all: ["All", [...data.invoices].sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate))] } as const;
  const [tab, setTab] = useState<keyof typeof tabs>("due");
  return (
    <div>
      <PageHeader eyebrow={`${unpaid.length} unpaid, ${overdueInvoices.length} overdue`} title="Invoices">
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("cursor-pointer rounded-full border px-3 py-1 text-xs font-medium", tab === t ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-soft")}>
            {tabs[t][0]} <span className="opacity-60">{tabs[t][1].length}</span>
          </button>
        ))}
      </PageHeader>
      <Card className="overflow-hidden"><InvoiceTable rows={[...tabs[tab][1]]} empty="No invoices. The Expenses register in the workbook is empty; switch on sample data to see how this works." /></Card>
    </div>
  );
}
