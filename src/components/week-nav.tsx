import Link from "next/link";
import { fmtDate } from "@/lib/dates";

export function WeekNav({ base, start, end, prev, next }: { base: string; start: string; end: string; prev: string; next: string }) {
  const btn = "rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-soft hover:border-ink";
  return (
    <div className="flex items-center gap-2">
      <Link className={btn} href={`${base}?week=${prev}`}>&larr; Previous week</Link>
      <span className="text-sm font-medium text-ink">{fmtDate(start, { year: false })} to {fmtDate(end)}</span>
      <Link className={btn} href={`${base}?week=${next}`}>Next week &rarr;</Link>
      <Link className={btn} href={base}>This week</Link>
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-5 py-4">
      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-mute">{label}</div>
      <div className="mt-1 font-display text-3xl font-bold text-ink">{value}</div>
      {note && <div className="mt-1 text-xs text-ink-mute">{note}</div>}
    </div>
  );
}

export function NotLive({ what }: { what: string }) {
  return <div className="rounded-xl border border-line bg-surface px-5 py-10 text-center text-sm text-ink-mute">{what} comes from the weekly Daily Dispatch Advice workbooks on SharePoint, so it only shows on the live dashboard.</div>;
}
