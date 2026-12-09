"use client";
import Link from "next/link";
import { ArrowUpRight, Check, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge, SampleTag } from "@/components/ui/badge";
import { useFleet } from "@/components/fleet-provider";
import { QUADRANTS } from "@/lib/engine";
import type { Action, Quadrant, ServiceState } from "@/lib/types";

export const Q_STYLE: Record<Quadrant, { bar: string; text: string; soft: string; dot: string; ring: string }> = {
  Q1: { bar: "bg-signal-red", text: "text-signal-red", soft: "bg-signal-red/[0.06]", dot: "bg-signal-red", ring: "ring-signal-red/30" },
  Q2: { bar: "bg-signal-amber", text: "text-[#9a6400]", soft: "bg-signal-amber/[0.08]", dot: "bg-signal-amber", ring: "ring-signal-amber/40" },
  Q3: { bar: "bg-steel", text: "text-steel", soft: "bg-steel/[0.06]", dot: "bg-steel", ring: "ring-steel/30" },
  Q4: { bar: "bg-ink-mute", text: "text-ink-soft", soft: "bg-ink/[0.03]", dot: "bg-ink-mute", ring: "ring-ink/15" },
};

/** Number plate chip. */
export function Plate({ rego, size = "sm", className }: { rego: string; size?: "sm" | "lg"; className?: string }) {
  return (
    <span className={cn(
      "inline-flex items-center rounded-[5px] border-[1.5px] border-ink bg-plate font-mono font-bold tracking-[0.12em] text-ink shadow-[inset_0_0_0_2px_var(--color-plate)]",
      size === "sm" ? "px-1.5 py-[1px] text-[12px]" : "px-3 py-1 text-2xl",
      className)}>
      {rego}
    </span>
  );
}

export function QuadrantPill({ q }: { q: Quadrant }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider", Q_STYLE[q].text)}>
      <span className={cn("h-2 w-2 rounded-full", Q_STYLE[q].dot)} />
      {QUADRANTS[q].short}
    </span>
  );
}

export function ServicePill({ state }: { state: ServiceState }) {
  const map: Record<ServiceState, [string, "red" | "amber" | "blue" | "green" | "grey"]> = {
    overdue: ["Overdue", "red"], due7: ["Due this week", "amber"], due30: ["Due in 30 days", "blue"], ok: ["OK", "green"], unknown: ["No history", "grey"],
  };
  const [label, tone] = map[state];
  return <Badge tone={tone}>{label}</Badge>;
}

export function SeverityPill({ sev }: { sev: string }) {
  const tone = sev === "Critical" ? "red" : sev === "High" ? "amber" : sev === "Medium" ? "blue" : "grey";
  return <Badge tone={tone}>{sev}</Badge>;
}

export function ActionRow({ action, index, compact }: { action: Action; index?: number; compact?: boolean }) {
  const { assetById, isHandled, toggleHandled } = useFleet();
  const asset = action.assetId ? assetById.get(action.assetId) : undefined;
  const done = isHandled(action.id);
  const s = Q_STYLE[action.quadrant];
  return (
    <div className={cn("group relative flex items-stretch gap-0 transition-colors hover:bg-paper/70", done && "opacity-50")}>
      <span className={cn("w-1 shrink-0", s.bar)} />
      {index !== undefined && (
        <span className="flex w-12 shrink-0 items-center justify-center font-display text-3xl font-bold text-ink/15 tabular-nums">{index + 1}</span>
      )}
      <Link href={action.href} className={cn("flex min-w-0 flex-1 flex-col gap-1 py-3 pr-2", index === undefined && "pl-4")}>
        <div className="flex min-w-0 items-center gap-2">
          {asset && <Plate rego={asset.rego} className="shrink-0" />}
          <span className={cn("truncate font-medium text-ink", done && "line-through")}>{asset ? action.short : action.title}</span>
        </div>
        {!compact && (
          <p className="flex min-w-0 items-center gap-2 text-[13px] text-ink-soft">
            {action.sample && <SampleTag />}
            <span className="truncate">{action.detail}</span>
          </p>
        )}
        <span className={cn("font-mono text-xs font-semibold sm:hidden", s.text)}>{action.badge}</span>
      </Link>
      <div className="flex shrink-0 items-center gap-2 pr-3">
        <span className={cn("hidden whitespace-nowrap font-mono text-xs font-semibold sm:inline", s.text)}>{action.badge}</span>
        <button
          onClick={() => toggleHandled(action.id)}
          title={done ? "Undo" : "Mark handled"}
          aria-label={done ? "Undo handled" : "Mark handled"}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-line bg-surface text-ink-mute opacity-70 transition hover:border-moss hover:text-moss group-hover:opacity-100">
          {done ? <RotateCcw size={14} /> : <Check size={15} />}
        </button>
        <Link href={action.href} className="hidden h-8 w-8 items-center justify-center rounded-md text-ink-mute hover:text-ink md:flex" aria-label="Open">
          <ArrowUpRight size={16} />
        </Link>
      </div>
    </div>
  );
}

export function KpiTile({ href, label, value, sub, tone, delay = 0 }: {
  href: string; label: string; value: string | number; sub?: string; tone: "red" | "amber" | "blue" | "grey" | "green"; delay?: number;
}) {
  const bar = { red: "bg-signal-red", amber: "bg-signal-amber", blue: "bg-steel", grey: "bg-ink-mute", green: "bg-moss" }[tone];
  const txt = { red: "text-signal-red", amber: "text-[#9a6400]", blue: "text-steel", grey: "text-ink", green: "text-moss" }[tone];
  const zero = value === 0 || value === "0" || value === "$0";
  const long = String(value).length > 5;
  return (
    <Link href={href} style={{ animationDelay: `${delay}ms` }}
      className="rise group relative flex flex-col justify-between overflow-hidden rounded-xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-[0_8px_24px_-12px_rgba(20,22,26,0.25)]">
      <span className={cn("absolute inset-x-0 top-0 h-[3px]", zero ? "bg-line" : bar)} />
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase leading-tight tracking-[0.1em] text-ink-mute">{label}</span>
        <ArrowUpRight size={15} className="shrink-0 text-ink-mute transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
      </div>
      <div className={cn("mt-3 font-display font-bold leading-none tabular-nums", long ? "text-[30px]" : "text-[40px]", zero ? "text-ink/25" : txt)}>{value}</div>
      {sub && <div className="mt-1.5 text-xs text-ink-soft">{sub}</div>}
    </Link>
  );
}

export function PageHeader({ eyebrow, title, children, back }: { eyebrow?: string; title: React.ReactNode; children?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        {back && <Link href={back.href} className="mb-2 inline-block text-xs font-medium text-ink-mute hover:text-ink">&larr; {back.label}</Link>}
        {eyebrow && <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-mute">{eyebrow}</div>}
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink md:text-4xl">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-5 py-10 text-center text-sm text-ink-mute">{children}</div>;
}

export function Field({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 py-2">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-mute">{label}</dt>
      <dd className={cn("text-sm text-ink", mono && "font-mono")}>{children ?? <span className="text-ink-mute">Not recorded</span>}</dd>
    </div>
  );
}
