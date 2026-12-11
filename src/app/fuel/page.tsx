import { PageHeader, Plate } from "@/components/fleet-ui";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { NotLive, Stat, WeekNav } from "@/components/week-nav";
import { fmtDate, money } from "@/lib/dates";
import { loadDispatch, weekOf } from "@/lib/ops";

export const dynamic = "force-dynamic";

export default async function Fuel({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const w = weekOf((await searchParams).week);
  const { live, fuel } = await loadDispatch(w.start, w.end);
  const total = fuel.reduce((t, f) => t + (f.amount ?? 0), 0);
  const litres = fuel.reduce((t, f) => t + (f.litres ?? 0), 0);
  const byTruck = [...fuel.reduce((m, f) => {
    const k = f.truck ?? "No truck";
    const r = m.get(k) ?? { truck: k, fills: 0, amount: 0, litres: 0, drivers: new Set<string>() };
    r.fills++; r.amount += f.amount ?? 0; r.litres += f.litres ?? 0; if (f.driver) r.drivers.add(f.driver);
    return m.set(k, r);
  }, new Map<string, { truck: string; fills: number; amount: number; litres: number; drivers: Set<string> }>()).values()].sort((a, b) => b.amount - a.amount);

  return (
    <div>
      <PageHeader eyebrow={live ? "From the FUEL DETAILS tab of each weekly dispatch file" : "Live only"} title="Fuel">
        <WeekNav base="/fuel" {...w} />
      </PageHeader>
      {!live ? <NotLive what="Fuel" /> : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Fuel spend this week" value={money(total)} note="As entered, GST not separated" />
            <Stat label="Fills" value={fuel.length} />
            <Stat label="Litres" value={litres ? Math.round(litres).toLocaleString("en-AU") : "Not recorded"} note={litres ? undefined : "Litres are rarely filled in"} />
            <Stat label="Trucks fuelled" value={byTruck.length} />
          </div>
          <Card className="mb-6 overflow-hidden">
            <div className="border-b border-line px-5 py-3"><h2 className="font-display text-[15px] font-semibold text-ink">By truck</h2></div>
            {byTruck.length ? (
              <Table>
                <THead><TR><TH>Truck</TH><TH>Fills</TH><TH>Amount</TH><TH>Litres</TH><TH>Drivers</TH></TR></THead>
                <TBody>{byTruck.map((r) => (
                  <TR key={r.truck}><TD><Plate rego={r.truck} /></TD><TD>{r.fills}</TD><TD>{money(r.amount)}</TD><TD>{r.litres ? Math.round(r.litres) : ""}</TD><TD className="text-xs">{[...r.drivers].join(", ")}</TD></TR>
                ))}</TBody>
              </Table>
            ) : <div className="px-5 py-4 text-sm text-ink-mute">No fuel recorded this week.</div>}
          </Card>
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-3"><h2 className="font-display text-[15px] font-semibold text-ink">All fills</h2></div>
            {fuel.length ? (
              <div className="overflow-x-auto"><Table>
                <THead><TR><TH>Date</TH><TH>Truck</TH><TH>Driver</TH><TH>Location</TH><TH>Amount</TH><TH>Litres</TH><TH>AdBlue</TH></TR></THead>
                <TBody>{fuel.map((f) => (
                  <TR key={f.id}><TD className="whitespace-nowrap">{fmtDate(f.date, { year: false })}</TD><TD>{f.truck ? <Plate rego={f.truck} /> : ""}</TD><TD>{f.driver ?? ""}</TD><TD>{f.location ?? ""}</TD><TD>{f.amount != null ? money(f.amount) : ""}</TD><TD>{f.litres ?? ""}</TD><TD className="text-xs">{f.adblue ?? ""}</TD></TR>
                ))}</TBody>
              </Table></div>
            ) : <div className="px-5 py-4 text-sm text-ink-mute">No fills.</div>}
          </Card>
        </>
      )}
    </div>
  );
}
