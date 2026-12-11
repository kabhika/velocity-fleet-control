// Parser for the weekly Daily Dispatch Advice workbooks (read only copies).
// Tabs MON..SUN: date in the first row, a header row, then section rows ("EX NSW") and job rows.
// FUEL DETAILS tab: fuel purchases per truck. ETA REPORT is ignored.
import ExcelJS from "exceljs";
import { cleanRego, money, parseDate } from "./parse-sources";

type Cell = string | number | boolean | Date | null;
const val = (v: ExcelJS.CellValue): Cell => {
  if (v == null) return null;
  if (v instanceof Date) return v;
  if (typeof v === "object") {
    if ("result" in v) return val((v as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
    if ("richText" in v) return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join("");
    if ("text" in v) return String((v as ExcelJS.CellHyperlinkValue).text);
    return null;
  }
  return typeof v === "string" ? (v.trim() || null) : (v as Cell);
};
const txt = (v: Cell) => (v == null ? null : v instanceof Date ? v.toISOString().slice(11, 16) : String(v).trim() || null);
const H = (v: Cell) => (txt(v) ?? "").toUpperCase().replace(/\s+/g, " ");
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export type DispatchParsed = { jobs: Record<string, unknown>[]; fuel: Record<string, unknown>[]; warnings: string[]; rows: number };

export async function parseDispatch(buf: Buffer | ArrayBuffer, fileId: string, fileName: string): Promise<DispatchParsed> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const out: DispatchParsed = { jobs: [], fuel: [], warnings: [], rows: 0 };
  for (const ws of wb.worksheets) {
    const name = ws.name.trim().toUpperCase();
    const rows: { n: number; c: Cell[] }[] = [];
    ws.eachRow({ includeEmpty: false }, (row, n) => {
      const c: Cell[] = [];
      for (let i = 1; i <= row.cellCount; i++) c.push(val(row.getCell(i).value));
      if (c.some((x) => x != null)) rows.push({ n, c });
    });
    out.rows += rows.length;

    if (DAYS.includes(name.slice(0, 3)) && name.length <= 9) {
      const date = rows.slice(0, 3).map((r) => r.c.map(parseDate).find(Boolean)).find(Boolean) ?? null;
      const hi = rows.findIndex((r) => r.c.map(H).includes("TRUCK REGO"));
      if (hi < 0) { out.warnings.push(`${fileName} / ${ws.name}: no TRUCK REGO header.`); continue; }
      const h = rows[hi].c.map(H);
      const at = (k: string | RegExp) => h.findIndex((x) => (typeof k === "string" ? x === k : k.test(x)));
      const I = { customer: at("CUSTOMER"), bookie: at("BOOKIE"), equip: at("EQUIPMENT"), job: at("JOB ID"), notes1: at("ADD NOTES"),
        truck: at("TRUCK REGO"), driver: at("DRIVER"), run: at("RUN TYPE"), dest: at("DESTINATION"), ta: at("A TRAILER"), tb: at("B TRAILER"),
        carrier: at("CARRIER"), pre: at("PRE START"), dep: at("DEPARTURE TIME"), del: at("DELIVERY TIME"), notes: at("NOTES") };
      let region: string | null = null;
      for (const r of rows.slice(hi + 1)) {
        const filled = r.c.filter((x) => x != null);
        if (filled.length === 1 && /^EX\s/i.test(String(filled[0]))) { region = String(filled[0]).trim(); continue; }
        const g = (i: number) => (i >= 0 ? txt(r.c[i]) : null);
        if (!g(I.customer) && !g(I.truck) && !g(I.job)) continue;
        out.jobs.push({
          id: `${fileId}:${ws.name}:${r.n}`, file_id: fileId, date, region,
          customer: g(I.customer), bookie: g(I.bookie), equipment: g(I.equip), job_id: g(I.job),
          truck: cleanRego(r.c[I.truck]) ?? g(I.truck), driver: g(I.driver), run_type: g(I.run), destination: g(I.dest),
          trailer_a: g(I.ta), trailer_b: g(I.tb), carrier: g(I.carrier), prestart: g(I.pre),
          departure: g(I.dep), delivery: g(I.del), notes: [g(I.notes1), g(I.notes)].filter(Boolean).join(" | ") || null,
          sheet: ws.name, sheet_row: r.n,
        });
      }
    } else if (/FUEL/.test(name)) {
      const hi = rows.findIndex((r) => r.c.map(H).includes("TRUCK REGO"));
      if (hi < 0) continue;
      const h = rows[hi].c.map(H);
      const at = (re: RegExp) => h.findIndex((x) => re.test(x));
      const I = { date: at(/^DATE/), truck: at(/TRUCK REGO/), driver: at(/DRIVER/), amount: at(/AMOUNT/), loc: at(/LOCATION/),
        litres: at(/DIESEL|DEISEL|LITRE|LETRE/), adblue: at(/ADBLUE/), paid: at(/^PAID/), bal: at(/BALANCE/) };
      let lastDate: string | null = null;
      for (const r of rows.slice(hi + 1)) {
        const d = I.date >= 0 ? parseDate(r.c[I.date]) : null;
        if (d) lastDate = d;
        const truck = cleanRego(r.c[I.truck]);
        if (!truck) continue;
        out.fuel.push({
          id: `${fileId}:${ws.name}:${r.n}`, file_id: fileId, date: d ?? lastDate, truck,
          driver: txt(r.c[I.driver]), amount: money(r.c[I.amount]), location: txt(r.c[I.loc]),
          litres: money(r.c[I.litres]), adblue: txt(r.c[I.adblue]), paid: money(r.c[I.paid]), balance: money(r.c[I.bal]),
          sheet: ws.name, sheet_row: r.n,
        });
      }
    }
  }
  return out;
}
