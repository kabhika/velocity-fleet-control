import { addDays, addMonths, daysBetween, fmtDate, money, relDays } from "./dates";
import type { Action, AssetStatus, Defect, FleetData, Invoice, Quadrant, ServiceState } from "./types";

/**
 * Priority rules. DRAFT, to confirm with Velocity.
 * Q1 critical and important: vehicles off road, critical defects, overdue services
 * Q2 critical, less important: services due within 7 days, open high severity defects on running vehicles
 * Q3 important, less critical: overdue invoices, services due in 8 to 30 days, repeat repairs, medium defects
 * Q4 neither: minor defects and admin gaps
 */
export const RULES = {
  dueSoonCritical: 7,
  dueSoonWindow: 30,
  repeatRepairDays: 90,
  repeatRepairCount: 3,
};

export const QUADRANTS: Record<Quadrant, { title: string; short: string; hint: string }> = {
  Q1: { title: "Critical and important", short: "Do now", hint: "Off road vehicles, critical defects, overdue services" },
  Q2: { title: "Critical, less important", short: "Do this week", hint: "Services due within 7 days, safety defects on running vehicles" },
  Q3: { title: "Important, less critical", short: "Plan it", hint: "Overdue invoices, services due in 8 to 30 days, repeat repairs" },
  Q4: { title: "Neither critical nor important", short: "Tidy up", hint: "Minor defects and missing records" },
};

const REPAIR_TYPES = new Set(["Repair", "Breakdown", "Tyre", "Compliance Repair"]);
const SEV_RANK = { Critical: 0, High: 1, Medium: 2, Low: 3 } as const;

export const isOpen = (d: Defect) => d.status !== "Closed";
export const invoiceTotal = (i: Invoice) => i.exGst + i.gst;
export const invoiceOverdue = (i: Invoice, today: string) => i.status !== "Paid" && daysBetween(today, i.due) < 0;

export type Derived = ReturnType<typeof derive>;

export function derive(data: FleetData, today: string, handled: Set<string>) {
  const assetById = new Map(data.assets.map((a) => [a.id, a]));
  const ninety = addDays(today, -RULES.repeatRepairDays);

  // Rego look alikes, e.g. XP00NS vs XPOONS (zero vs letter O)
  const norm = (r: string) => r.replace(/O/g, "0");
  const regoGroups = new Map<string, string[]>();
  data.assets.forEach((a) => regoGroups.set(norm(a.rego), [...(regoGroups.get(norm(a.rego)) ?? []), a.id]));
  const dupIds = new Set([...regoGroups.values()].filter((g) => g.length > 1).flat());

  const statuses: AssetStatus[] = data.assets.map((asset) => {
    const jobs = data.services
      .filter((s) => s.assetId === asset.id)
      .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    const lastService = jobs.find((j) => j.jobType === "Scheduled Service" && j.date)?.date ?? null;
    const interval = asset.intervalMonths ?? data.settings.defaultIntervalMonths;
    const nextDue = lastService ? addMonths(lastService, interval) : null;
    const daysToDue = nextDue ? daysBetween(today, nextDue) : null;
    let serviceState: ServiceState = "unknown";
    if (daysToDue !== null) {
      serviceState = daysToDue < 0 ? "overdue" : daysToDue <= RULES.dueSoonCritical ? "due7" : daysToDue <= RULES.dueSoonWindow ? "due30" : "ok";
    }
    const openDefects = data.defects.filter((d) => d.assetId === asset.id && isOpen(d));
    const repairs90 = jobs.filter((j) => REPAIR_TYPES.has(j.jobType) && j.date && j.date >= ninety && j.date <= today).length;
    const gaps: string[] = [];
    if (!asset.make || !asset.model) gaps.push("Make or model missing");
    if (asset.odometer === null) gaps.push("No odometer reading");
    if (!lastService) gaps.push("No scheduled service on record");
    if (dupIds.has(asset.id)) gaps.push("Registration looks like a duplicate");
    return {
      asset, lastService, nextDue, daysToDue, serviceState, openDefects,
      offRoad: openDefects.some((d) => d.offRoad), repairs90, jobs,
      flaggedNotInUse: jobs.some((j) => /not in use/i.test(j.description ?? "")),
      gaps,
    };
  });
  const statusById = new Map(statuses.map((s) => [s.asset.id, s]));

  const actions: Action[] = [];
  const rego = (id: string | null | undefined) => (id ? assetById.get(id)?.rego ?? id : "No asset");

  for (const s of statuses) {
    const a = s.asset;
    const href = `/fleet/${a.id}`;
    if (s.serviceState === "overdue")
      actions.push({ id: `svc-${a.id}`, quadrant: "Q1", kind: "service_overdue", assetId: a.id, href,
        title: `Book overdue service for ${a.rego}`, short: "Book overdue service", detail: `${a.type}. Was due ${fmtDate(s.nextDue)}, last service ${fmtDate(s.lastService)}.`,
        sortKey: s.daysToDue!, badge: relDays(s.daysToDue), sample: s.jobs.find((j) => j.date === s.lastService)?.sample });
    if (s.serviceState === "due7")
      actions.push({ id: `svc-${a.id}`, quadrant: "Q2", kind: "service_due_7", assetId: a.id, href,
        title: `Book service for ${a.rego} this week`, short: "Book service this week", detail: `${a.type}. Due ${fmtDate(s.nextDue)}.`,
        sortKey: s.daysToDue!, badge: relDays(s.daysToDue), sample: s.jobs.find((j) => j.date === s.lastService)?.sample });
    if (s.serviceState === "due30")
      actions.push({ id: `svc-${a.id}`, quadrant: "Q3", kind: "service_due_30", assetId: a.id, href,
        title: `Schedule service for ${a.rego}`, short: "Schedule service", detail: `${a.type}. Due ${fmtDate(s.nextDue)}.`,
        sortKey: s.daysToDue!, badge: relDays(s.daysToDue) });
    if (s.repairs90 >= RULES.repeatRepairCount)
      actions.push({ id: `rep-${a.id}`, quadrant: "Q3", kind: "repeat_repair", assetId: a.id, href,
        title: `Review repeat repairs on ${a.rego}`, short: "Review repeat repairs", detail: `${s.repairs90} repair jobs in the last ${RULES.repeatRepairDays} days. Check root cause or warranty.`,
        sortKey: 100 - s.repairs90, badge: `${s.repairs90} repairs` });
  }

  for (const d of data.defects.filter(isOpen)) {
    // Some defect rows have no date: show "no date" and sort them as if reported today.
    const daysOpen = d.reported ? daysBetween(d.reported, today) : 0;
    const base = { assetId: d.assetId, href: `/defects/${d.id}`, sample: d.sample, badge: d.reported ? `${daysOpen}d open` : "no date" };
    const late = d.target && daysBetween(today, d.target) < 0 ? ` Target ${fmtDate(d.target)} missed.` : "";
    if (d.offRoad)
      actions.push({ ...base, id: `def-${d.id}`, quadrant: "Q1", kind: "vehicle_off_road",
        title: `Get ${rego(d.assetId)} back on the road`, short: "Back on the road", detail: `${d.description}. ${d.status}.${late}`, sortKey: -daysOpen - 1000 });
    else if (d.severity === "Critical")
      actions.push({ ...base, id: `def-${d.id}`, quadrant: "Q1", kind: "defect_critical",
        title: `Fix critical defect on ${rego(d.assetId)}`, short: "Critical defect", detail: `${d.description}. ${d.status}.${late}`, sortKey: -daysOpen - 500 });
    else if (d.severity === "High")
      actions.push({ ...base, id: `def-${d.id}`, quadrant: "Q2", kind: "defect_safety",
        title: `Fix safety defect on ${rego(d.assetId)}`, short: "Safety defect", detail: `${d.description}. Vehicle still running. ${d.status}.${late}`, sortKey: -daysOpen });
    else if (d.severity === "Medium")
      actions.push({ ...base, id: `def-${d.id}`, quadrant: "Q3", kind: "defect_medium",
        title: `Book repair on ${rego(d.assetId)}`, short: "Book repair", detail: `${d.description}. ${d.status}.${late}`, sortKey: -daysOpen });
    else
      actions.push({ ...base, id: `def-${d.id}`, quadrant: "Q4", kind: "defect_minor",
        title: `Minor fix on ${rego(d.assetId)}`, short: "Minor fix", detail: `${d.description}. ${d.status}.`, sortKey: -daysOpen });
  }

  for (const i of data.invoices.filter((x) => invoiceOverdue(x, today))) {
    const late = daysBetween(today, i.due);
    actions.push({ id: `inv-${i.id}`, quadrant: "Q3", kind: "invoice_overdue", assetId: i.assetId ?? undefined, href: `/invoices/${i.id}`,
      title: `Pay or resolve ${i.supplier} ${i.number}`, short: `Invoice ${i.number}`, detail: `${money(invoiceTotal(i))} inc GST, ${i.status.toLowerCase()}. ${rego(i.assetId)}.`,
      sortKey: late, badge: relDays(late), sample: i.sample });
  }

  const gapGroups: { key: string; label: string; view: string; count: number; unit: string }[] = [
    { key: "noservice", label: "No scheduled service on record", view: "gap-noservice", unit: "assets",
      count: statuses.filter((s) => !s.lastService).length },
    { key: "duplicates", label: "Registrations that look duplicated (0 vs O)", view: "gap-duplicates", unit: "assets", count: dupIds.size },
    { key: "make", label: "Make or model missing", view: "gap-make", unit: "assets", count: statuses.filter((s) => !s.asset.make || !s.asset.model).length },
    { key: "odometer", label: "No odometer reading", view: "gap-odometer", unit: "assets", count: statuses.filter((s) => s.asset.odometer === null).length },
    { key: "cost", label: "Jobs with no cost recorded", view: "gap-cost", unit: "jobs", count: data.services.filter((j) => j.total === null && !j.sample).length },
  ];
  gapGroups.forEach((g, idx) => {
    if (g.count > 0)
      actions.push({ id: `gap-${g.key}`, quadrant: "Q4", kind: "data_gap", href: `/list/${g.view}`,
        title: g.label, short: g.label, detail: `${g.count} ${g.unit}. Fix in the workbook so due dates and spend are accurate.`,
        sortKey: 1000 + idx, badge: `${g.count} ${g.unit}` });
  });

  const order: Record<Quadrant, number> = { Q1: 0, Q2: 1, Q3: 2, Q4: 3 };
  const all = actions.sort((a, b) => order[a.quadrant] - order[b.quadrant] || a.sortKey - b.sortKey);
  const live = all.filter((a) => !handled.has(a.id));

  const openDefects = data.defects.filter(isOpen).sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || a.reported.localeCompare(b.reported));
  const overdueInvoices = data.invoices.filter((i) => invoiceOverdue(i, today)).sort((a, b) => a.due.localeCompare(b.due));
  const unpaid = data.invoices.filter((i) => i.status !== "Paid").sort((a, b) => a.due.localeCompare(b.due));

  // Spend, this financial year (1 July). Tyre costs come from the Tyres register plus tyre invoices.
  const fyStart = `${Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 7 ? 1 : 0)}-07-01`;
  const inFy = (iso: string | null) => !!iso && iso >= fyStart && iso <= today;
  const workshopInvoices = data.invoices.filter((i) => i.category !== "Tyres" && inFy(i.invoiceDate));
  const tyreInvoices = data.invoices.filter((i) => i.category === "Tyres" && inFy(i.invoiceDate));
  const costedJobs = data.services.filter((j) => j.total !== null && inFy(j.date));
  const costedTyres = data.tyres.filter((t) => t.cost !== null && inFy(t.date));
  // Avoid double counting: when invoices exist they are the spend source, otherwise job costs.
  const workshopSpend = workshopInvoices.length
    ? workshopInvoices.reduce((t, i) => t + i.exGst, 0)
    : costedJobs.reduce((t, j) => t + (j.total ?? 0), 0);
  const tyreSpend = tyreInvoices.reduce((t, i) => t + i.exGst, 0) + costedTyres.reduce((t, x) => t + (x.cost ?? 0), 0);
  const dueInvoices = unpaid.filter((i) => daysBetween(today, i.due) <= RULES.dueSoonWindow);

  return {
    today, statuses, fyStart, workshopInvoices, tyreInvoices, costedJobs, costedTyres, dueInvoices, statusById, assetById, actions: live, allActions: all, handledCount: all.length - live.length,
    byQuadrant: (q: Quadrant) => live.filter((a) => a.quadrant === q),
    top5: live.slice(0, 5),
    openDefects, overdueInvoices, unpaid, gapGroups, dupIds,
    kpis: {
      overdue: statuses.filter((s) => s.serviceState === "overdue").length,
      due7: statuses.filter((s) => s.serviceState === "due7").length,
      due30: statuses.filter((s) => s.serviceState === "due30").length,
      offRoad: statuses.filter((s) => s.offRoad).length,
      openDefects: openDefects.length,
      overdueInvoices: overdueInvoices.length,
      overdueValue: overdueInvoices.reduce((t, i) => t + invoiceTotal(i), 0),
      repeat: statuses.filter((s) => s.repairs90 >= RULES.repeatRepairCount).length,
      gaps: gapGroups.filter((g) => g.count > 0).length,
      fleet: statuses.length,
      dueNext30: statuses.filter((s) => s.serviceState === "due7" || s.serviceState === "due30").length,
      workshopSpend, tyreSpend,
      invoicesDue: dueInvoices.length,
      invoicesDueValue: dueInvoices.reduce((t, i) => t + invoiceTotal(i), 0),
      uncostedJobs: data.services.filter((j) => j.total === null && inFy(j.date)).length,
      tyreEvents: data.tyres.filter((t) => inFy(t.date)).length,
    },
  };
}
