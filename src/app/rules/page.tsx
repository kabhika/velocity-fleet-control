"use client";
import { useFleet } from "@/components/fleet-provider";
import { PageHeader, Q_STYLE } from "@/components/fleet-ui";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtDate } from "@/lib/dates";
import { QUADRANTS, RULES } from "@/lib/engine";
import { cn } from "@/lib/utils";

const DETAIL: Record<string, string[]> = {
  Q1: ["Any open defect flagged Vehicle Off Road", "Any open Critical defect", "Any asset whose next service date has passed"],
  Q2: [`Services due within ${RULES.dueSoonCritical} days`, "Open High severity defects on vehicles still running"],
  Q3: ["Invoices past due date and not paid", `Services due in ${RULES.dueSoonCritical + 1} to ${RULES.dueSoonWindow} days`, `${RULES.repeatRepairCount} or more repair, tyre or breakdown jobs on one asset in ${RULES.repeatRepairDays} days`, "Open Medium severity defects (our guess)"],
  Q4: ["Open Low severity defects", "Record gaps: no service history, look alike regos, missing make, odometer or cost"],
};

export default function Rules() {
  const { data, live } = useFleet();
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader eyebrow="How it works" title="Priority rules" />
      <p className="text-ink-soft">These are draft rules. Velocity should confirm them before go live. Within each box, the oldest or most overdue item comes first. The top 5 list takes from Q1, then Q2, then Q3.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {(["Q1", "Q2", "Q3", "Q4"] as const).map((q) => (
          <Card key={q}>
            <CardHeader><CardTitle className={Q_STYLE[q].text}>{q} · {QUADRANTS[q].title}</CardTitle></CardHeader>
            <CardContent><ul className="list-inside list-disc space-y-1 text-sm text-ink-soft">{DETAIL[q].map((x) => <li key={x}>{x}</li>)}</ul></CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Assumptions to confirm</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-ink-soft">
          <p><Badge tone="amber">Guess</Badge> Next service = last Scheduled Service + {data.settings.defaultIntervalMonths} months for every asset, because no asset has its own interval yet. Km based intervals need odometer readings.</p>
          <p><Badge tone="amber">Guess</Badge> Medium defects go in Q3, Low defects in Q4.</p>
          <p><Badge tone="amber">Guess</Badge> Spend is this financial year (from 1 July), ex GST. Invoices are the spend source when present, otherwise job costs, so nothing is counted twice.</p>
          <p><Badge tone="grey">Data</Badge> {live
            ? <>Read from {data.source} on SharePoint, last synced {fmtDate(data.exportedAt.slice(0, 10))}. The app checks the workbook every minute and updates every open screen when it changes. Edit the workbook as usual; the app never writes to it.</>
            : <>Exported from {data.source} on {fmtDate(data.exportedAt.slice(0, 10))}. The Defects and Expenses registers are empty, and no job has a cost, so the sample data switch fills those screens for the demo.</>}</p>
        </CardContent>
      </Card>
      <p className={cn("text-xs text-ink-mute")}>Marking an action as handled is stored in this browser only. In the real build it would be saved for everyone with who and when.</p>
    </div>
  );
}
