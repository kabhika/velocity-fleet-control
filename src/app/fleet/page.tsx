"use client";
import { useState } from "react";
import { useFleet } from "@/components/fleet-provider";
import { PageHeader } from "@/components/fleet-ui";
import { AssetTable } from "@/components/tables";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export default function Fleet() {
  const { statuses } = useFleet();
  const [q, setQ] = useState("");
  const [type, setType] = useState("All");
  const types = ["All", ...Array.from(new Set(statuses.map((s) => s.asset.type))).sort()];
  const rows = statuses
    .filter((s) => (type === "All" || s.asset.type === type) && (!q || s.asset.rego.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (a.daysToDue ?? 9e9) - (b.daysToDue ?? 9e9));
  return (
    <div>
      <PageHeader eyebrow={`${rows.length} of ${statuses.length} assets`} title="Fleet">
        <Input placeholder="Search rego" value={q} onChange={(e) => setQ(e.target.value)} className="w-48" />
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {types.map((t) => (
          <button key={t} onClick={() => setType(t)}
            className={cn("cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition",
              type === t ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-soft hover:border-ink/30")}>
            {t} <span className="ml-1 opacity-60">{t === "All" ? statuses.length : statuses.filter((s) => s.asset.type === t).length}</span>
          </button>
        ))}
      </div>
      <Card className="overflow-hidden"><AssetTable rows={rows} /></Card>
    </div>
  );
}
