"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useFleet } from "@/components/fleet-provider";
import { fmtLongDate } from "@/lib/dates";

const NAV = [
  { href: "/", label: "Today" },
  { href: "/priorities", label: "Priorities" },
  { href: "/fleet", label: "Fleet" },
  { href: "/defects", label: "Defects" },
  { href: "/invoices", label: "Invoices" },
  { href: "/dispatch", label: "Dispatch" },
  { href: "/fuel", label: "Fuel" },
  { href: "/rules", label: "How it works" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { today, includeSample, setIncludeSample, handledCount, resetHandled, live, meta, user } = useFleet();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-ink text-paper">
        <div className="mx-auto flex max-w-[1320px] items-center gap-6 px-4 md:px-8">
          <Link href="/" className="flex items-center gap-3 py-3">
            <span className="grid h-8 w-8 place-items-center rounded-md bg-signal-red font-display text-lg font-black text-white">V</span>
            <span className="leading-none">
              <span className="block font-display text-[15px] font-bold uppercase tracking-[0.14em]">Velocity</span>
              <span className="block text-[10px] uppercase tracking-[0.22em] text-paper/55">Fleet control</span>
            </span>
          </Link>
          <nav className="-mb-px flex flex-1 gap-1 overflow-x-auto">
            {NAV.map((n) => {
              const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href}
                  className={cn("whitespace-nowrap border-b-2 px-3 py-4 text-[13px] font-medium transition-colors",
                    active ? "border-signal-red text-white" : "border-transparent text-paper/60 hover:text-paper")}>
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <label className="hidden cursor-pointer items-center gap-2 text-xs text-paper/70 lg:flex" title="Adds clearly labelled sample defects, invoices and services so every screen has something to show">
            <span>Sample data</span>
            <button role="switch" aria-checked={includeSample} onClick={() => setIncludeSample(!includeSample)}
              className={cn("relative h-5 w-9 rounded-full transition-colors", includeSample ? "bg-[#9b6fd6]" : "bg-paper/20")}>
              <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all", includeSample ? "left-[18px]" : "left-0.5")} />
            </button>
          </label>
        </div>
      </header>
      {includeSample && (
        <div className="border-b border-dashed border-[#9b6fd6]/50 bg-[#f3ecfb] text-[12.5px] text-[#5b3a8c]">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 md:px-8">
            <span><b>Demo mode.</b> Real Velocity assets and service history, plus sample defects, invoices and five sample services (tagged SAMPLE).</span>
            <button onClick={() => setIncludeSample(false)} className="cursor-pointer font-semibold underline underline-offset-2">Show real data only</button>
          </div>
        </div>
      )}
      {live && <LiveBar meta={meta} isAdmin={user?.role === "admin"} />}
      <main className="mx-auto max-w-[1320px] px-4 py-8 md:px-8">{children}</main>
      <footer className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 pb-10 text-xs text-ink-mute md:px-8">
        <span>As at {fmtLongDate(today)}, Sydney time. Built by Coralstone Services. Data from the Velocity maintenance workbook{live ? " on SharePoint" : ""}.</span>
        <span className="flex items-center gap-3">
          <button onClick={() => setIncludeSample(!includeSample)} className="cursor-pointer underline underline-offset-2 lg:hidden">
            {includeSample ? "Hide sample data" : "Show sample data"}
          </button>
          {handledCount > 0 && <button onClick={resetHandled} className="cursor-pointer underline underline-offset-2">Reset {handledCount} handled</button>}
          {user && (
            <form action="/auth/signout" method="post" className="flex items-center gap-2">
              <span>{user.email}</span>
              <button className="cursor-pointer underline underline-offset-2">Sign out</button>
            </form>
          )}
        </span>
      </footer>
    </div>
  );
}

const timeFmt = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Sydney", hour: "numeric", minute: "2-digit", day: "numeric", month: "short" });
const t = (iso: string | null | undefined) => (iso ? timeFmt.format(new Date(iso)) : "never");

function LiveBar({ meta, isAdmin }: { meta: ReturnType<typeof useFleet>["meta"]; isAdmin: boolean }) {
  const s = meta?.lastSync;
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  async function syncNow() {
    setSyncing(true); setSyncMsg(null);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const body = await res.json().catch(() => ({}));
      setSyncMsg(res.ok ? "Synced." : `Sync failed: ${body.error ?? res.status}`);
      router.refresh();
    } catch (e) {
      setSyncMsg(`Sync failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally { setSyncing(false); }
  }
  const failed = s && !s.ok;
  return (
    <div className={cn("border-b text-[12.5px]", failed ? "border-signal-red/40 bg-red-50 text-red-800" : "border-ink/10 bg-white text-ink-mute")}>
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-1 px-4 py-1.5 md:px-8">
        <span className="flex items-center gap-2">
          <span className={cn("h-2 w-2 rounded-full", failed ? "bg-signal-red" : "bg-emerald-500")} />
          {s ? <>Live from SharePoint. Workbook saved {t(s.sourceModified)}, synced {t(s.at)}.</> : <>Waiting for the first sync from SharePoint.</>}
        </span>
        {failed && <span><b>Last sync failed</b>, showing the last good data. {s.error}</span>}
        {s && s.warnings.length > 0 && !failed && (
          <details className="cursor-pointer"><summary>{s.warnings.length} data note{s.warnings.length > 1 ? "s" : ""}</summary>
            <ul className="mt-1 list-disc pl-5">{s.warnings.slice(0, 20).map((w) => <li key={w}>{w}</li>)}</ul>
          </details>
        )}
        {isAdmin && (
          <span className="ml-auto flex items-center gap-2">
            {syncMsg && <span>{syncMsg}</span>}
            <button onClick={syncNow} disabled={syncing} className="cursor-pointer rounded border border-ink/20 px-2 py-0.5 font-medium text-ink disabled:cursor-wait disabled:opacity-60">
              {syncing ? "Syncing..." : "Sync now"}
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
