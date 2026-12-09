"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useFleet } from "@/components/fleet-provider";
import { fmtLongDate } from "@/lib/dates";

const NAV = [
  { href: "/", label: "Today" },
  { href: "/priorities", label: "Priorities" },
  { href: "/fleet", label: "Fleet" },
  { href: "/defects", label: "Defects" },
  { href: "/invoices", label: "Invoices" },
  { href: "/rules", label: "How it works" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { today, includeSample, setIncludeSample, handledCount, resetHandled } = useFleet();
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
      <main className="mx-auto max-w-[1320px] px-4 py-8 md:px-8">{children}</main>
      <footer className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 pb-10 text-xs text-ink-mute md:px-8">
        <span>As at {fmtLongDate(today)}, Sydney time. Prototype by Coralstone Services. Data from the Velocity maintenance workbook.</span>
        <span className="flex items-center gap-3">
          <button onClick={() => setIncludeSample(!includeSample)} className="cursor-pointer underline underline-offset-2 lg:hidden">
            {includeSample ? "Hide sample data" : "Show sample data"}
          </button>
          {handledCount > 0 && <button onClick={resetHandled} className="cursor-pointer underline underline-offset-2">Reset {handledCount} handled</button>}
        </span>
      </footer>
    </div>
  );
}
