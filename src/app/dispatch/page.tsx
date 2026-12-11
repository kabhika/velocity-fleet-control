import { PageHeader, Plate } from "@/components/fleet-ui";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { NotLive, Stat, WeekNav } from "@/components/week-nav";
import { addDays, fmtLongDate } from "@/lib/dates";
import { loadDispatch, weekOf, type DispatchJob } from "@/lib/ops";

export const dynamic = "force-dynamic";

export default async function Dispatch({ searchParams }: { searchParams: Promise<{ week?: string; truck?: string }> }) {
  const sp = await searchParams;
  const w = weekOf(sp.week);
  const { live, jobs, files } = await loadDispatch(w.start, w.end);
  const truckFilter = sp.truck?.toUpperCase();
  const shown = truckFilter ? jobs.filter((j) => j.truck?.toUpperCase().includes(truckFilter)) : jobs;
  const trucks = new Set(jobs.map((j) => j.truck).filter(Boolean));
  const drivers = new Set(jobs.map((j) => j.driver).filter(Boolean));
  const unassigned = jobs.filter((j) => !j.truck).length;
  const days = Array.from({ length: 7 }, (_, i) => addDays(w.start, i));
  const byDay = new Map(days.map((d) => [d, shown.filter((j) => j.date === d)]));

  return (
    <div>
      <PageHeader eyebrow={live ? `From ${files} weekly dispatch files` : "Live only"} title="Dispatch">
        <WeekNav base="/dispatch" {...w} />
      </PageHeader>
      {!live ? <NotLive what="Dispatch" /> : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Jobs this week" value={jobs.length} />
            <Stat label="Trucks used" value={trucks.size} />
            <Stat label="Drivers" value={drivers.size} />
            <Stat label="No truck assigned" value={unassigned} note={unassigned ? "Rows with no truck rego" : undefined} />
          </div>
          <form className="mb-4 flex items-center gap-2 text-sm" action="/dispatch">
            <input type="hidden" name="week" value={w.start} />
            <input name="truck" defaultValue={sp.truck ?? ""} placeholder="Filter by truck rego" className="rounded-md border border-line bg-surface px-3 py-1.5" />
            <button className="cursor-pointer rounded-md border border-ink bg-ink px-3 py-1.5 text-paper">Filter</button>
          </form>
          {days.map((d) => {
            const list = byDay.get(d) ?? [];
            return (
              <Card key={d} className="mb-4 overflow-hidden">
                <div className="flex items-center justify-between border-b border-line px-5 py-3">
                  <h2 className="font-display text-[15px] font-semibold text-ink">{fmtLongDate(d)}</h2>
                  <span className="text-xs text-ink-mute">{list.length} job{list.length === 1 ? "" : "s"}</span>
                </div>
                {list.length ? <JobsTable rows={list} /> : <div className="px-5 py-4 text-sm text-ink-mute">No jobs recorded.</div>}
              </Card>
            );
          })}
        </>
      )}
    </div>
  );
}

function JobsTable({ rows }: { rows: DispatchJob[] }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <THead><TR><TH>Region</TH><TH>Truck</TH><TH>Driver</TH><TH>Customer</TH><TH>Destination</TH><TH>Trailers</TH><TH>Run</TH><TH>Depart</TH><TH>Notes</TH></TR></THead>
        <TBody>
          {rows.map((j) => (
            <TR key={j.id}>
              <TD className="whitespace-nowrap text-xs text-ink-mute">{j.region ?? ""}</TD>
              <TD>{j.truck ? <Plate rego={j.truck} /> : <span className="text-xs text-signal-red">none</span>}</TD>
              <TD className="whitespace-nowrap">{j.driver ?? ""}</TD>
              <TD>{j.customer ?? ""}</TD>
              <TD>{j.destination ?? ""}</TD>
              <TD className="whitespace-nowrap font-mono text-xs">{[j.trailer_a, j.trailer_b].filter(Boolean).join(" + ")}</TD>
              <TD className="whitespace-nowrap text-xs">{j.run_type ?? ""}</TD>
              <TD className="whitespace-nowrap text-xs">{j.departure ?? ""}</TD>
              <TD className="max-w-[260px] truncate text-xs text-ink-mute" title={j.notes ?? ""}>{j.notes ?? ""}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </div>
  );
}
