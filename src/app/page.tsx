"use client";
import Link from "next/link";
import { useFleet } from "@/components/fleet-provider";
import { ActionRow, KpiTile, Q_STYLE } from "@/components/fleet-ui";
import { PriorityMatrix } from "@/components/matrix";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtDate, fmtLongDate, money } from "@/lib/dates";
import { cn } from "@/lib/utils";

export default function Today() {
  const { today, kpis, top5, byQuadrant, actions, fyStart, workshopInvoices, tyreInvoices, costedJobs } = useFleet();
  const q1 = byQuadrant("Q1").length, q2 = byQuadrant("Q2").length;
  return (
    <div className="space-y-8">
      <section className="rise grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-mute">
            <span className={cn("h-2 w-2 rounded-full", q1 ? "live-dot bg-signal-red" : "bg-moss")} />
            {fmtLongDate(today)}
          </div>
          <h1 className="font-display text-4xl font-bold leading-[1.02] tracking-tight text-ink md:text-[56px]">
            {q1 + q2 > 0 ? <>{q1 + q2} {q1 + q2 === 1 ? "thing needs" : "things need"} you <span className="text-signal-red">this week.</span></> : <>Fleet is clear <span className="text-moss">this week.</span></>}
          </h1>
          <p className="mt-3 max-w-xl text-[15px] text-ink-soft">
            {q1} to do now, {q2} to do this week, {actions.length - q1 - q2} to plan or tidy up across {kpis.fleet} assets. Click any number to see the vehicles or invoices behind it.
          </p>
        </div>
        <div className="flex gap-2 lg:justify-end">
          {(["Q1", "Q2", "Q3", "Q4"] as const).map((q) => (
            <Link key={q} href={`/list/${q.toLowerCase()}`} className="flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-center transition hover:border-ink/30 lg:flex-none lg:min-w-[86px]">
              <div className={cn("font-display text-2xl font-bold tabular-nums", Q_STYLE[q].text)}>{byQuadrant(q).length}</div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-mute">{q}</div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-[15px] font-semibold uppercase tracking-[0.08em]">The six questions</h2>
          <span className="text-xs text-ink-mute">Spend is this financial year, ex GST, from {fmtDate(fyStart)}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <KpiTile delay={40} href="/list/spend-workshop" label="Workshop and maintenance spend" value={money(kpis.workshopSpend)} tone="grey"
            sub={workshopInvoices.length ? `${workshopInvoices.length} invoices` : `${costedJobs.length} costed job${costedJobs.length === 1 ? "" : "s"}, ${kpis.uncostedJobs} with no cost`} />
          <KpiTile delay={80} href="/list/spend-tyres" label="Tyre spend" value={money(kpis.tyreSpend)} tone="grey"
            sub={`${kpis.tyreEvents} tyre jobs, ${tyreInvoices.length} invoices`} />
          <KpiTile delay={120} href="/list/defects-open" label="Open defects and breakdowns" value={kpis.openDefects} tone="amber"
            sub={kpis.offRoad ? `${kpis.offRoad} vehicles off road` : "None off road"} />
          <KpiTile delay={160} href="/list/services-overdue" label="Services overdue" value={kpis.overdue} tone="red" sub="Book now" />
          <KpiTile delay={200} href="/list/services-due-30" label="Services due next 30 days" value={kpis.dueNext30} tone="amber"
            sub={`${kpis.due7} within 7 days`} />
          <KpiTile delay={240} href="/list/invoices-due" label="Invoices due" value={kpis.invoicesDue} tone="blue"
            sub={kpis.invoicesDue ? `${money(kpis.invoicesDueValue)} inc GST, ${kpis.overdueInvoices} overdue` : "None in next 30 days"} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
          <MiniStat href="/list/vor" label="Off road" value={kpis.offRoad} tone="text-signal-red" />
          <MiniStat href="/list/services-due-7" label="Due within 7 days" value={kpis.due7} tone="text-[#9a6400]" />
          <MiniStat href="/list/invoices-overdue" label="Invoices overdue" value={kpis.overdueInvoices} tone="text-steel" />
          <MiniStat href="/list/repeat-repairs" label="Repeat repair assets" value={kpis.repeat} tone="text-steel" />
          <MiniStat href="/list/data-gaps" label="Record gaps" value={kpis.gaps} tone="text-ink-soft" />
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1fr_1.3fr]">
        <Card className="rise self-start overflow-hidden" style={{ animationDelay: "200ms" }}>
          <CardHeader>
            <div>
              <CardTitle>Top 5 actions</CardTitle>
              <p className="mt-1 text-xs text-ink-mute">Most critical first, then most overdue. Tick when handled.</p>
            </div>
            <Link href="/priorities" className="text-xs font-semibold text-steel hover:underline">All {actions.length} &rarr;</Link>
          </CardHeader>
          <div className="divide-y divide-line">
            {top5.map((a, i) => <ActionRow key={a.id} action={a} index={i} />)}
            {top5.length === 0 && <CardContent className="text-sm text-ink-mute">No open actions.</CardContent>}
          </div>
        </Card>
        <div className="rise" style={{ animationDelay: "280ms" }}>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-[15px] font-semibold uppercase tracking-[0.08em]">Priority matrix</h2>
            <Link href="/rules" className="text-xs text-ink-mute hover:text-ink">Draft rules, confirm with Velocity</Link>
          </div>
          <PriorityMatrix />
        </div>
      </section>
    </div>
  );
}

function MiniStat({ href, label, value, tone }: { href: string; label: string; value: number; tone: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 transition hover:border-ink/30">
      <span className={cn("font-display text-base font-bold tabular-nums", value ? tone : "text-ink/25")}>{value}</span>
      <span className="text-ink-soft">{label}</span>
    </Link>
  );
}
