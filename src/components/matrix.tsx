"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFleet } from "@/components/fleet-provider";
import { Plate, Q_STYLE } from "@/components/fleet-ui";
import { QUADRANTS } from "@/lib/engine";
import type { Quadrant } from "@/lib/types";

function Cell({ q, limit, className }: { q: Quadrant; limit: number; className?: string }) {
  const { byQuadrant, assetById } = useFleet();
  const items = byQuadrant(q);
  const s = Q_STYLE[q];
  return (
    <div className={cn("flex min-h-[220px] flex-col rounded-xl border border-line bg-surface", s.soft, className)}>
      <Link href={`/list/${q.toLowerCase()}`} className="group flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <div className={cn("text-[11px] font-bold uppercase tracking-[0.14em]", s.text)}>{q} · {QUADRANTS[q].short}</div>
          <div className="mt-0.5 font-display text-lg font-semibold leading-tight text-ink">{QUADRANTS[q].title}</div>
        </div>
        <div className="flex items-center gap-1">
          <span className={cn("font-display text-4xl font-bold tabular-nums leading-none", items.length ? s.text : "text-ink/20")}>{items.length}</span>
          <ArrowUpRight size={16} className="text-ink-mute transition group-hover:text-ink" />
        </div>
      </Link>
      <ul className="mt-3 flex-1 divide-y divide-line/70 px-2 pb-2">
        {items.slice(0, limit).map((a) => {
          const asset = a.assetId ? assetById.get(a.assetId) : undefined;
          return (
            <li key={a.id}>
              <Link href={a.href} className="flex items-center gap-2 rounded-md px-2 py-2 text-[13px] hover:bg-surface">
                {asset ? <Plate rego={asset.rego} /> : <span className={cn("ml-1 mr-1 h-1.5 w-1.5 rounded-full", s.dot)} />}
                <span className="min-w-0 flex-1 truncate text-ink">{a.short}</span>
                <span className={cn("shrink-0 font-mono text-[11px] font-semibold", s.text)}>{a.badge}</span>
              </Link>
            </li>
          );
        })}
        {items.length === 0 && <li className="px-2 py-6 text-center text-[13px] text-ink-mute">All clear. Watching for: {QUADRANTS[q].hint.toLowerCase()}.</li>}
      </ul>
      {items.length > limit && (
        <Link href={`/list/${q.toLowerCase()}`} className={cn("border-t border-line px-4 py-2.5 text-xs font-semibold", s.text)}>
          See all {items.length} &rarr;
        </Link>
      )}
    </div>
  );
}

export function PriorityMatrix({ limit = 4 }: { limit?: number }) {
  return (
    <div className="relative">
      <div className="mb-2 hidden grid-cols-[28px_1fr_1fr] text-[10px] font-bold uppercase tracking-[0.2em] text-ink-mute md:grid">
        <span />
        <span className="text-center">More critical (time pressure)</span>
        <span className="text-center">Less critical</span>
      </div>
      <div className="grid gap-3 md:grid-cols-[28px_1fr_1fr]">
        <div className="hidden items-center justify-center md:row-span-2 md:flex">
          <span className="-rotate-90 whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.2em] text-ink-mute">Less important &nbsp;&middot;&nbsp;&middot;&nbsp;&middot;&nbsp; More important</span>
        </div>
        <Cell q="Q1" limit={limit} className="order-1 md:order-none" />
        <Cell q="Q3" limit={limit} className="order-3 md:order-none" />
        <Cell q="Q2" limit={limit} className="order-2 md:order-none" />
        <Cell q="Q4" limit={limit} className="order-4 md:order-none" />
      </div>
    </div>
  );
}
