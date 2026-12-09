"use client";
import { useState } from "react";
import { useFleet } from "@/components/fleet-provider";
import { PageHeader } from "@/components/fleet-ui";
import { DefectTable } from "@/components/tables";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function Defects() {
  const { data, openDefects } = useFleet();
  const [tab, setTab] = useState<"open" | "all">("open");
  const rows = tab === "open" ? openDefects : [...data.defects].sort((a, b) => b.reported.localeCompare(a.reported));
  return (
    <div>
      <PageHeader eyebrow={`${openDefects.length} open of ${data.defects.length}`} title="Defects and breakdowns">
        {(["open", "all"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("cursor-pointer rounded-full border px-3 py-1 text-xs font-medium", tab === t ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-soft")}>
            {t === "open" ? "Open" : "All"}
          </button>
        ))}
      </PageHeader>
      <Card className="overflow-hidden"><DefectTable rows={rows} empty="No defects recorded. The Defects register in the workbook is empty; switch on sample data to see how this works." /></Card>
    </div>
  );
}
