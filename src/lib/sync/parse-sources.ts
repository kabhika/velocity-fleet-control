// Parsers for Velocity's live SharePoint workbooks (read only copies).
//   service:  TRUCK AND TRAILOR SERVICE RECORD 2026.xlsx  (monthly tabs, free text events)
//   defects:  Velocity Defects 2026.xlsx                   (monthly tabs, NHVR defect notices)
//   invoices: VTS26INVOICE.xlsx                            (monthly tabs, supplier invoices)
//   assets:   truck and trailer rego.xlsx                  (unit list)
// Every parser returns clean rows plus the raw rows it read, so nothing is lost.
import ExcelJS from "exceljs";
import { createHash } from "node:crypto";
import { normaliseType } from "./parse-workbook";

type Cell = string | number | boolean | Date | null;
export type RawRow = { file: string; sheet: string; row: number; cells: Cell[]; fill: (string | null)[] };
export type SourceKind = "service" | "defects" | "invoices" | "assets";

export type Parsed = {
  assets: Record<string, unknown>[];
  services: Record<string, unknown>[];
  tyres: Record<string, unknown>[];
  defects: Record<string, unknown>[];
  invoices: Record<string, unknown>[];
  raw: RawRow[];
  warnings: string[];
};
export const emptyParsed = (): Parsed => ({ assets: [], services: [], tyres: [], defects: [], invoices: [], raw: [], warnings: [] });

// ---------- cell helpers ----------
function cellValue(v: ExcelJS.CellValue): Cell {
  if (v == null) return null;
  if (v instanceof Date) return v;
  if (typeof v === "object") {
    if ("result" in v) return cellValue((v as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
    if ("richText" in v) return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join("");
    if ("text" in v) return String((v as ExcelJS.CellHyperlinkValue).text);
    return null;
  }
  if (typeof v === "string") return v.trim() === "" ? null : v.trim();
  return v as Cell;
}
const fillOf = (c: ExcelJS.Cell): string | null => {
  const f = c.fill as ExcelJS.FillPattern | undefined;
  return f?.type === "pattern" && f.fgColor?.argb ? f.fgColor.argb : null;
};
/** Rough colour class of an ARGB fill: green, red, or null. */
export function fillClass(argb: string | null): "green" | "red" | null {
  if (!argb || argb.length < 8) return null;
  const r = parseInt(argb.slice(2, 4), 16), g = parseInt(argb.slice(4, 6), 16), b = parseInt(argb.slice(6, 8), 16);
  if (g > 120 && g > r * 1.3 && g > b * 1.2) return "green";
  if (r > 150 && r > g * 1.6 && r > b * 1.6) return "red";
  return null;
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
const serial = (n: number) => (n > 30000 && n < 80000 ? iso(new Date(Math.round((n - 25569) * 86400000))) : null);
/** Australian day first dates: Date cells, serials, "1/12/26", "01/11/26 at 09:35", "14/10/2026". */
export function parseDate(v: Cell): string | null {
  if (v == null) return null;
  if (v instanceof Date) return iso(v);
  if (typeof v === "number") return serial(v);
  const s = String(v);
  const m = s.match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{2,4})/);
  if (m) {
    const d = +m[1], mo = +m[2];
    let y = +m[3]; if (y < 100) y += 2000;
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  const n = Number(s);
  return Number.isFinite(n) ? serial(n) : null;
}
export const money = (v: Cell): number | null => {
  if (v == null) return null;
  if (typeof v === "number") return v;
  const n = Number(String(v).replace(/[$,\s]|aud/gi, ""));
  return Number.isFinite(n) ? n : null;
};
const text = (v: Cell): string | null => (v == null ? null : v instanceof Date ? iso(v) : String(v).trim() || null);
/** Rego as a key: uppercase, no spaces or punctuation. */
export const cleanRego = (v: Cell): string | null => {
  const t = text(v)?.toUpperCase().replace(/\(.*?\)/g, "").replace(/[^A-Z0-9]/g, "");
  return t && /^[A-Z0-9]{4,8}$/.test(t) && /\d/.test(t) && /[A-Z]/.test(t) ? t : null;
};
const hash = (...p: unknown[]) => createHash("sha1").update(p.map((x) => String(x ?? "")).join("|")).digest("hex").slice(0, 10);
const norm = (h: Cell) => (text(h) ?? "").toUpperCase().replace(/\s+/g, " ").trim();

/** Month and year from a tab name like "OCT26", "Nov 2026 ", "DEC26 TRUCK", "Sep 26". */
export function tabMonth(name: string): string | null {
  const m = name.toUpperCase().match(/(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\s*'?(\d{2,4})/);
  if (!m) return null;
  const mo = "JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC".indexOf(m[1]) / 3 + 1;
  let y = +m[2]; if (y < 100) y += 2000;
  return `${y}-${String(mo).padStart(2, "0")}`;
}

type Sheet = { name: string; rows: { n: number; cells: Cell[]; fill: (string | null)[] }[] };
async function load(buf: Buffer | ArrayBuffer): Promise<Sheet[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  return wb.worksheets.filter((ws) => ws.state === "visible" || !ws.state).map((ws) => {
    const rows: Sheet["rows"] = [];
    ws.eachRow({ includeEmpty: false }, (row, n) => {
      const cells: Cell[] = []; const fill: (string | null)[] = [];
      for (let i = 1; i <= Math.max(row.cellCount, 1); i++) { const c = row.getCell(i); cells.push(cellValue(c.value)); fill.push(fillOf(c)); }
      if (cells.some((c) => c !== null)) rows.push({ n, cells, fill });
    });
    return { name: ws.name, rows };
  });
}
function findHeader(sheet: Sheet, test: (h: string[]) => boolean) {
  for (const r of sheet.rows.slice(0, 12)) { const h = r.cells.map(norm); if (test(h)) return { at: r.n, h }; }
  return null;
}
const col = (h: string[], ...names: (string | RegExp)[]) =>
  h.findIndex((x) => names.some((n) => (typeof n === "string" ? x === n : n.test(x))));

// ---------- service record ----------
/** Classify a free text service note. */
export function classify(note: string): string {
  const t = note.toUpperCase();
  if (/\b[ABC]\s*SERVICE\b.*\b(DONE|COMPLETE|COMPLETED)\b|\bSERVICE (DONE|COMPLETED)\b/.test(t)) return "Scheduled Service";
  if (/\bNEEDS?\b.*SERVICE|SERVICE REQUIRED|BOOKED FOR SERVICE|DUE FOR SERVICE/.test(t)) return "Service Due";
  if (/\bTYRE|\bTIRE/.test(t)) return "Tyre";
  if (/INSPECT|CHECK/.test(t) && !/FIX|REPLAC|CHANGE|REPAIR|DONE/.test(t)) return "Inspection";
  return "Repair";
}
export async function parseServiceRecord(buf: Buffer | ArrayBuffer, file: string): Promise<Parsed> {
  const out = emptyParsed();
  for (const sh of await load(buf)) {
    const hdr = findHeader(sh, (h) => h.some((x) => /REGO/.test(x)) && h.some((x) => /SERVICE DONE/.test(x)));
    sh.rows.forEach((r) => out.raw.push({ file, sheet: sh.name, row: r.n, cells: r.cells, fill: r.fill }));
    if (!hdr) { out.warnings.push(`${file} / ${sh.name}: no header row with REGO and SERVICE DONE, tab skipped.`); continue; }
    const iType = 0, iRego = col(hdr.h, /REGO/);
    const iA = col(hdr.h, /^A SERVICE/), iB = col(hdr.h, /^B SERVICE/), iC = col(hdr.h, /^C SERVICE/);
    const iCost = col(hdr.h, "COST"), iKm = col(hdr.h, /NEXT SERVICE KM/);
    const month = tabMonth(sh.name);
    for (const r of sh.rows.filter((x) => x.n > hdr.at)) {
      // Rego may sit in the rego column, or shifted into the first column when the type is left blank.
      let rego = cleanRego(r.cells[iRego]);
      const typeCell = text(r.cells[iType]);
      if (!rego && cleanRego(r.cells[iType]) && iRego === 1) rego = cleanRego(r.cells[iType]);
      // The log is chronological, so a type only applies to its own row.
      const rowType = typeCell && !cleanRego(typeCell) && !/^(TRAILERS?|TRUCKS?|NAME)$/i.test(typeCell) ? typeCell : null;
      if (!rego) continue;
      const slots = [iA, iB, iC].map((i, k) => ({ i, letter: "ABC"[k] })).filter((s) => s.i >= 0);
      // Text often spills past the C column; gather every non empty cell after the rego as notes.
      const noteCells = r.cells.map((c, i) => ({ c, i })).filter(({ c, i }) => i > iRego && i !== iCost && i !== iKm && c !== null);
      if (noteCells.length === 0) continue;
      let k = 0;
      for (const { c, i } of noteCells) {
        const raw = c instanceof Date || typeof c === "number" ? "" : String(c);
        const date = parseDate(c) ?? (month ? `${month}-01` : null);
        const note = raw.replace(/^\s*\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{2,4}\s*(AT\s*\S+)?/i, "").trim();
        const slot = slots.find((s) => s.i === i);
        const desc = note || (slot ? `${slot.letter} service` : "Entry");
        const jobType = note ? classify(note) : slot ? "Scheduled Service" : "Repair";
        out.services.push({
          id: `SVC-${hash(file, sh.name, r.n, i)}`, date, asset_id: rego, odometer: null, job_type: jobType,
          description: desc, workshop: null, labour: null, parts: null, other: null,
          total: k === 0 ? money(r.cells[iCost]) : null, ref: `${sh.name} row ${r.n}`,
          notes: parseDate(c) ? null : `Date not typed; month taken from tab ${sh.name}.`, sheet_row: r.n,
        });
        k++;
      }
      if (rowType) out.assets.push({ id: rego, rego, type: normaliseType(rowType) });
    }
  }
  return out;
}

// ---------- defect notices ----------
const SEVERITY: Record<string, string> = { MAJOR: "High", MINOR: "Medium", "SELF CLEARING": "Low" };
export async function parseDefects(buf: Buffer | ArrayBuffer, file: string): Promise<Parsed> {
  const out = emptyParsed();
  const seen = new Map<string, number>();
  for (const sh of await load(buf)) {
    sh.rows.forEach((r) => out.raw.push({ file, sheet: sh.name, row: r.n, cells: r.cells, fill: r.fill }));
    const hdr = findHeader(sh, (h) => h.includes("VEHICLE REGO") && h.some((x) => /DEFECT NOTICE/.test(x)));
    if (!hdr) { out.warnings.push(`${file} / ${sh.name}: no defect header row, tab skipped.`); continue; }
    const h = hdr.h, c = (...n: (string | RegExp)[]) => col(h, ...n);
    const I = {
      rego: c("VEHICLE REGO"), when: c(/^DATE/), equip: c(/^EQUIPMENT/), notice: c(/DEFECT NOTICE/), prestart: c(/^PRE START/),
      driver: c(/^DRIVER/), cat: c(/^DEFECT CATEGORY/), faults: c(/^FAULTS/), days: c(/HOW MANY DAYS/), expiry: c(/^DEFECT EXPIRY/),
      where: c(/WHERE DEFECT RECEIVED/), due: c(/^DUE DATE/), now: c(/WHERE IS THE TRAILER/), fixer: c(/WHO FIXED/),
      clearer: c(/WHO CLEARED/), flag: c(/^MARK RED/), cost: c(/^COST/), insp: c(/INSPECTION NO/), inspStatus: c(/INSPECTION STATUS/),
    };
    for (const r of sh.rows.filter((x) => x.n > hdr.at)) {
      const rego = cleanRego(r.cells[I.rego]);
      const faults = text(r.cells[I.faults]);
      if (!rego && !faults) continue;
      const reported = parseDate(r.cells[I.when]);
      const daysTxt = text(r.cells[I.days]);
      const days = daysTxt ? parseInt(daysTxt, 10) : NaN;
      const due = parseDate(r.cells[I.due]) ?? parseDate(r.cells[I.expiry]) ?? (reported && Number.isFinite(days) ? addDaysIso(reported, days) : null);
      const flagTxt = (text(r.cells[I.flag]) ?? "").toUpperCase();
      const colour = fillClass(r.fill[I.flag]) ?? fillClass(r.fill[I.rego]);
      const cleared = Boolean(text(r.cells[I.clearer])) || flagTxt.includes("GREEN") || colour === "green" || /PASS/i.test(text(r.cells[I.inspStatus]) ?? "");
      const notice = text(r.cells[I.notice]);
      const key = (notice ?? `${rego}-${reported}-${faults}`).toUpperCase().replace(/\s+/g, "");
      const n = (seen.get(key) ?? 0) + 1; seen.set(key, n);
      const cat = (text(r.cells[I.cat]) ?? "").toUpperCase().replace(/^SEL[FG]\s*CLEARING$/, "SELF CLEARING");
      out.defects.push({
        id: `DEF-${hash(key)}${n > 1 ? `-${n}` : ""}`, reported, asset_id: rego, reported_by: text(r.cells[I.driver]),
        location: text(r.cells[I.where]), description: faults ?? "(no fault text)", severity: SEVERITY[cat] ?? "Medium",
        off_road: /GROUNDED|OFF ROAD|NOT FIXED/i.test(text(r.cells[I.now]) ?? ""),
        action: daysTxt ? `Fix within ${daysTxt}` : null, status: cleared ? "Closed" : "Open",
        assigned_to: text(r.cells[I.fixer]), target: due, closed: cleared ? due : null, cost: money(r.cells[I.cost]),
        ref: [notice, text(r.cells[I.insp])].filter(Boolean).join(" / ") || null,
        notes: [text(r.cells[I.cat]), text(r.cells[I.now]), text(r.cells[I.inspStatus])].filter(Boolean).join(" | ") || null,
        sheet_row: r.n,
      });
    }
  }
  return out;
}
function addDaysIso(isoDate: string, n: number) { return iso(new Date(Date.parse(isoDate) + n * 86400000)); }

// ---------- supplier invoices ----------
export async function parseInvoices(buf: Buffer | ArrayBuffer, file: string): Promise<Parsed> {
  const out = emptyParsed();
  // The same unpaid invoice is often carried into the next month's tab: keep the latest tab's copy.
  const latest = new Map<string, { month: string; row: Record<string, unknown> }>();
  for (const sh of await load(buf)) {
    sh.rows.forEach((r) => out.raw.push({ file, sheet: sh.name, row: r.n, cells: r.cells, fill: r.fill }));
    const hdr = findHeader(sh, (h) => h.includes("COMPANY NAME") && h.some((x) => /INVOICE NO/.test(x)));
    if (!hdr) { out.warnings.push(`${file} / ${sh.name}: no invoice header row, tab skipped.`); continue; }
    const h = hdr.h;
    const I = { co: col(h, "COMPANY NAME"), no: col(h, /INVOICE NO/), issue: col(h, /ISSUE DATE/), due: col(h, /DUE DATE/),
      total: col(h, /^TOTAL AMOUNT/), paid: col(h, /^AMT PAID/), pend: col(h, /PENDING/), note: col(h, /COMMENTS/) };
    const month = tabMonth(sh.name) ?? sh.name;
    for (const r of sh.rows.filter((x) => x.n > hdr.at)) {
      const supplier = text(r.cells[I.co]);
      const number = text(r.cells[I.no]);
      if (!supplier || /^C\/?O\b|CARRIED|TOTAL/i.test(supplier) || (!number && money(r.cells[I.total]) == null)) continue;
      const total = money(r.cells[I.total]) ?? 0;
      const paidAmt = money(r.cells[I.paid]);
      const pending = money(r.cells[I.pend]) ?? (paidAmt != null ? total - paidAmt : total);
      const comment = text(r.cells[I.note]);
      const status = pending <= 0.005 || /^PAID/i.test(comment ?? "") ? "Paid" : paidAmt && paidAmt > 0 && pending < total ? "Part Paid" : "Unpaid";
      const key = `${supplier}|${number ?? hash(r.cells)}`.toUpperCase().replace(/\s+/g, "");
      const exGst = Math.round((total / 1.1) * 100) / 100;
      const { issue, due, swapped } = fixInvoiceDates(parseDate(r.cells[I.issue]), parseDate(r.cells[I.due]), tabMonth(sh.name));
      if (swapped) out.warnings.push(`${sh.name} row ${r.n} (${supplier} ${number ?? ""}): day and month looked swapped, read as ${swapped}.`);
      const row = {
        id: `INV-${hash(key)}`, invoice_date: issue, supplier, number,
        asset_id: null, category: guessCategory(supplier), description: comment, ex_gst: exGst,
        gst: Math.round((total - exGst) * 100) / 100, approved_by: null, status,
        due, paid: null, doc_ref: `${sh.name} row ${r.n}`,
        notes: `Total $${total.toFixed(2)} inc GST (GST assumed), pending $${pending.toFixed(2)}.`, sheet_row: r.n,
      };
      const prev = latest.get(key);
      if (!prev || month >= prev.month) latest.set(key, { month, row });
    }
  }
  out.invoices = [...latest.values()].map((v) => v.row);
  return out;
}
/** Swap day and month of an ISO date when both are 12 or less (US locale entry), else null. */
export function swapDayMonth(iso: string | null): string | null {
  if (!iso) return null;
  const [y, m, d] = iso.split("-");
  return +d <= 12 && d !== m ? `${y}-${d}-${m}` : null;
}

/**
 * The invoice workbook has dates typed as day/month but stored as month/day (e.g. 2 Dec saved as 12 Feb).
 * Fix only when the date is impossible as stored: an issue date after the tab's month, or a due date
 * before the issue date, and the swapped date is consistent.
 */
export function fixInvoiceDates(issue: string | null, due: string | null, tab: string | null) {
  const notes: string[] = [];
  const tabEnd = tab ? `${tab}-31` : null;
  const si = swapDayMonth(issue);
  if (issue && si && tabEnd && issue > tabEnd && si <= tabEnd) { notes.push(`issue ${si}`); issue = si; }
  const sd = swapDayMonth(due);
  if (due && sd && issue && due < issue && sd >= issue) { notes.push(`due ${sd}`); due = sd; }
  return { issue, due, swapped: notes.length ? notes.join(", ") : null };
}

function guessCategory(supplier: string) {
  const s = supplier.toUpperCase();
  if (/TYRE|TIRE/.test(s)) return "Tyres";
  if (/REFRIG/.test(s)) return "Refrigeration";
  if (/SPARE|PARTS/.test(s)) return "Parts";
  return "Repairs and Maintenance";
}

// ---------- unit list ----------
export async function parseRegoList(buf: Buffer | ArrayBuffer, file: string): Promise<Parsed> {
  const out = emptyParsed();
  for (const sh of await load(buf)) {
    sh.rows.forEach((r) => out.raw.push({ file, sheet: sh.name, row: r.n, cells: r.cells, fill: r.fill }));
    const hdr = findHeader(sh, (h) => h.includes("REGO") && h.some((x) => /MAKE/.test(x)));
    if (!hdr) continue;
    const h = hdr.h;
    const I = { rego: col(h, "REGO"), year: col(h, /^YEAR/), make: col(h, /^MAKE/), model: col(h, /^MODEL/), vin: col(h, /^VIN/), gvm: col(h, /^GVM/) };
    for (const r of sh.rows.filter((x) => x.n > hdr.at)) {
      const rawRego = text(r.cells[I.rego]);
      const rego = cleanRego(r.cells[I.rego]);
      if (!rego) continue;
      out.assets.push({
        id: rego, rego, type: "Unknown", make: text(r.cells[I.make]), model: text(r.cells[I.model]), year: text(r.cells[I.year]),
        vin: text(r.cells[I.vin]), notes: /RENTAL/i.test(rawRego ?? "") ? "Rental" : null,
        gvm: money(r.cells[I.gvm]),
      });
    }
  }
  return out;
}

/** Merge parsed sources into one payload; assets are the union of every rego seen. */
export function mergeSources(parts: Parsed[]): Parsed {
  const out = emptyParsed();
  const assets = new Map<string, Record<string, unknown>>();
  for (const p of parts) {
    for (const a of p.assets) {
      const prev = assets.get(a.id as string) ?? {};
      const merged: Record<string, unknown> = { ...prev };
      for (const [k, v] of Object.entries(a)) if (v != null && !(k === "type" && v === "Unknown" && prev.type)) merged[k] = v;
      assets.set(a.id as string, merged);
    }
    out.services.push(...p.services); out.defects.push(...p.defects); out.invoices.push(...p.invoices);
    out.tyres.push(...p.tyres); out.raw.push(...p.raw); out.warnings.push(...p.warnings);
  }
  const seen = (id: unknown) => { if (id && !assets.has(id as string)) assets.set(id as string, { id, rego: id, type: "Unknown", notes: "Seen in records, not on the rego list." }); };
  const listed = new Set(assets.keys());
  // Regos are often typed with O for 0 or I for 1. Map those to the listed unit instead of creating a new one.
  const look = (r: string) => r.replace(/O/g, "0").replace(/I/g, "1");
  const byLook = new Map([...listed].map((id) => [look(id), id]));
  const aliased = new Map<string, string>();
  for (const row of [...out.services, ...out.defects]) {
    const id = row.asset_id as string | null;
    if (!id || listed.has(id)) continue;
    const to = byLook.get(look(id));
    if (to) { aliased.set(id, to); row.asset_id = to; }
  }
  if (aliased.size) out.warnings.push(`Read ${[...aliased].map(([a, b]) => `${a} as ${b}`).join(", ")} (letter O or I typed for 0 or 1).`);
  out.services.forEach((s) => seen(s.asset_id)); out.defects.forEach((d) => seen(d.asset_id));
  const extra = [...assets.keys()].filter((id) => !listed.has(id)).sort();
  if (listed.size && extra.length) out.warnings.push(`${extra.length} regos appear in the service or defect sheets but not on the rego list (typos, duplicates or missing units): ${extra.join(", ")}.`);
  out.assets = [...assets.values()].map((a) => ({
    id: a.id, rego: a.rego ?? a.id, type: a.type ?? "Unknown", make: a.make ?? null, model: a.model ?? null, year: a.year ?? null,
    vin: a.vin ?? null, unit: null, depot: null, in_service: null, odometer: null, engine_hours: null,
    interval_km: null, interval_months: null, tyre_size: null, notes: a.notes ?? null, sheet_row: null,
  }));
  // Type for list only units: guess from make and model (prime movers are Volvo, Scania, Kenworth etc.)
  for (const a of out.assets) {
    if (a.type === "Unknown" && /VOLVO|SCANIA|KENWORTH|MACK|ISUZU|HINO|DAF|MERCEDES|FREIGHTLINER|IVECO|INTERNATIONAL/i.test(String(a.make ?? ""))) a.type = "Prime Mover";
    if (a.type === "Unknown" && /TRAILER|MAXI|VAW|KRUEGER|FREIGHTER|VAWDREY|BARKER|LUSTY|HAULMARK|ACTION/i.test(`${a.make ?? ""} ${a.model ?? ""}`)) a.type = "Trailer";
  }
  return out;
}

export const PARSERS: Record<SourceKind, (b: Buffer | ArrayBuffer, f: string) => Promise<Parsed>> = {
  service: parseServiceRecord, defects: parseDefects, invoices: parseInvoices, assets: parseRegoList,
};
