const TZ = "Australia/Sydney";

/** Today's date in Sydney as YYYY-MM-DD. */
export function sydneyToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return parts; // en-CA formats as YYYY-MM-DD
}

function toUTC(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetween(fromIso: string, toIso: string) {
  return Math.round((toUTC(toIso) - toUTC(fromIso)) / 86400000);
}

export function addDays(iso: string, n: number) {
  const t = new Date(toUTC(iso) + n * 86400000);
  return t.toISOString().slice(0, 10);
}

/** Same behaviour as Excel EDATE. */
export function addMonths(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

export function fmtDate(iso: string | null | undefined, opts: { year?: boolean } = { year: true }) {
  if (!iso) return "Not recorded";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-AU", {
    day: "numeric", month: "short", ...(opts.year ? { year: "numeric" } : {}), timeZone: "UTC",
  });
}

export function fmtLongDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-AU", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
}

export function relDays(n: number | null) {
  if (n === null) return "No date";
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "1 day overdue";
  if (n < 0) return `${-n} days overdue`;
  return `In ${n} days`;
}

export const money = (n: number | null | undefined) =>
  n === null || n === undefined ? "Not recorded" : n.toLocaleString("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 });
