"use client";
import { useFleet } from "@/components/fleet-provider";
import { ActionRow, PageHeader, Q_STYLE } from "@/components/fleet-ui";
import { PriorityMatrix } from "@/components/matrix";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { QUADRANTS } from "@/lib/engine";
import { cn } from "@/lib/utils";

export default function Priorities() {
  const { byQuadrant } = useFleet();
  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Priority matrix" title="Everything that needs doing" />
      <PriorityMatrix limit={3} />
      <div className="grid gap-6 lg:grid-cols-2">
        {(["Q1", "Q2", "Q3", "Q4"] as const).map((q) => (
          <Card key={q} className="overflow-hidden" id={q}>
            <CardHeader>
              <div>
                <CardTitle className={Q_STYLE[q].text}>{q} · {QUADRANTS[q].short}</CardTitle>
                <p className="mt-1 text-xs text-ink-mute">{QUADRANTS[q].title}. {QUADRANTS[q].hint}.</p>
              </div>
              <span className={cn("font-display text-2xl font-bold", Q_STYLE[q].text)}>{byQuadrant(q).length}</span>
            </CardHeader>
            <div className="divide-y divide-line">
              {byQuadrant(q).map((a) => <ActionRow key={a.id} action={a} />)}
              {byQuadrant(q).length === 0 && <p className="px-5 py-6 text-sm text-ink-mute">Nothing in this quadrant.</p>}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
