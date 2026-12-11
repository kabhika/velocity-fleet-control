// Parse the Velocity workbook (as on SharePoint) into database rows.
// Pure function: used by the Graph sync route and by the one off import script.
import ExcelJS from "exceljs";
import { createHash } from "node:crypto";

type Cell = string | number | boolean | Date | null;
type Row = Record<string, Cell> & { __row: number };

export type ParsedWorkbook = {
  assets: Record<string, unknown>[];
  services: Record<string, unknown>[];
  tyres: Record<string, unknown>[];
  defects: Record<string, unknown>[];
  invoices: Record<string, unknown>[];
  warnings: string[];
};

/** Sheets and the headers we cannot work without. A rename fails the sync loudly. */
export const REQUIRED: Record<string, string[]> = {
  "Asset Register": ["Asset ID", "Registration", "Asset Type"],
  Services: ["Date", "Asset ID", "Job Type"],
  Tyres: ["Date", "Asset ID"],
  Expenses: ["Invoice Date", "Supplier", "Amount (ex GST)", "Due Date", "Payment Status"],
  Defects: ["Reported Date", "Asset ID", "Defect / Breakdown Description", "Severity", "Status"],
};

function cellValue(v: ExcelJS.CellValue): Cell {
  if (v == null) return null;
  if (v instanceof Date) return v;
  if (typeof v === "object") {
    if ("result" in v) return cellValue((v as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
    if ("richText" in v) return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join("");
    if ("text" in v) return String((v as ExcelJS.CellHyperlinkValue).text);
    if ("error" in v) return null;
    return null;
  }
  return v as Cell;
}

function readSheet(wb: ExcelJS.Workbook, name: string, warnings: string[]): Row[] {
  const ws = wb.getWorksheet(name);
  if (!ws) throw new Error(`Sheet "${name}" not found. Has it been renamed?`);
  // Header row: first row in the top 10 that contains "Asset ID" or "Invoice Date".
  let headerRow = 0;
  let headers: string[] = [];
  for (let r = 1; r <= 10 && !headerRow; r++) {
    const vals = (ws.getRow(r).values as ExcelJS.CellValue[]).map((x) => (cellValue(x) ?? "").toString().trim());
    if (vals.includes("Asset ID") || vals.includes("Invoice Date")) { headerRow = r; headers = vals; }
  }
  if (!headerRow) throw new Error(`No header row found on "${name}".`);
  const missing = REQUIRED[name].filter((h) => !headers.includes(h));
  if (missing.length) throw new Error(`"${name}" is missing column(s): ${missing.join(", ")}`);

  const rows: Row[] = [];
  ws.eachRow({ includeEmpty: false }, (row, n) => {
    if (n <= headerRow) return;
    const obj = { __row: n } as Row;
    let any = false;
    headers.forEach((h, idx) => {
      if (!h) return;
      const v = cellValue(row.getCell(idx).value);
      const clean = typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : v;
      if (clean !== null) any = true;
      obj[h] = clean;
    });
    if (any) rows.push(obj);
  });
  if (rows.length === 0) warnings.push(`"${name}" has no rows.`);
  return rows;
}

const str = (v: Cell): string | null => (v == null ? null : v instanceof Date ? isoDate(v) : String(v));
const num = (v: Cell): number | null => {
  if (v == null || v === "") return null;
  if (typeof v === "number") return v;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};
function isoDate(d: Date) { return d.toISOString().slice(0, 10); }
/** Dates: real Excel dates, or typed text in Australian day/month/year order. */
const date = (v: Cell): string | null => {
  if (v == null) return null;
  if (v instanceof Date) return isoDate(v);
  if (typeof v === "number" && v > 20000 && v < 80000) return isoDate(new Date(Math.round((v - 25569) * 86400000)));
  const m = String(v).match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  const iso = String(v).match(/^\d{4}-\d{2}-\d{2}/);
  return iso ? iso[0] : null;
};
/** The sheet spells asset types many ways. Map them to one list; unknowns are title cased. */
export function normaliseType(raw: string | null): string {
  const t = (raw ?? "").toUpperCase().replace(/\s+/g, " ").trim();
  if (!t) return "Unknown";
  if (t.includes("PRIME MOVER")) return "Prime Mover";
  if (t.includes("PANTECH")) return "Pantech";
  if (t.includes("TAUTLINER") && /DROP ?DECK/.test(t)) return "Tautliner Drop Deck";
  if (t.includes("TAUTLINER") && /STRAIGHT ?DECK/.test(t)) return "Tautliner Straight Deck";
  if (t.includes("TAUTLINER")) return "Tautliner";
  if (/TRAIL(E|O)R/.test(t)) return "Trailer";
  return t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}
const yes = (v: Cell) => typeof v === "boolean" ? v : /^(y|yes|true|1)$/i.test(String(v ?? "").trim());

/** Stable id from row content so "handled" flags survive rows being inserted or sorted. */
function makeIds(prefix: string) {
  const seen = new Map<string, number>();
  return (...parts: unknown[]) => {
    const h = createHash("sha1").update(parts.map((p) => String(p ?? "")).join("|")).digest("hex").slice(0, 10);
    const n = (seen.get(h) ?? 0) + 1;
    seen.set(h, n);
    return `${prefix}-${h}${n > 1 ? `-${n}` : ""}`;
  };
}

export async function parseWorkbook(buf: ArrayBuffer | Buffer): Promise<ParsedWorkbook> {
  const wb = new ExcelJS.Workbook();
  // exceljs types expect a Node Buffer
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const warnings: string[] = [];

  const assetRows = readSheet(wb, "Asset Register", warnings).filter((r) => r["Asset ID"]);
  const assetIds = new Set<string>();
  const assets = assetRows.flatMap((r) => {
    const id = String(r["Asset ID"]).trim();
    if (assetIds.has(id)) { warnings.push(`Duplicate Asset ID ${id} on row ${r.__row}, kept the first.`); return []; }
    assetIds.add(id);
    return [{
      id, rego: str(r["Registration"]) ?? id, type: normaliseType(str(r["Asset Type"])),
      make: str(r["Make"]), model: str(r["Model"]), year: str(r["Year"]), vin: str(r["VIN / Chassis"]),
      unit: str(r["Fleet / Unit No."]), depot: str(r["Assigned Depot"]), in_service: date(r["In Service Date"]),
      odometer: num(r["Odometer (km)"]), engine_hours: num(r["Engine Hours"]),
      interval_km: num(r["Service Interval (km)"]), interval_months: num(r["Service Interval (months)"]),
      tyre_size: str(r["Tyre Size"]), notes: str(r["Notes"]), sheet_row: r.__row,
    }];
  });
  const checkAsset = (sheet: string, r: Row) => {
    const a = r["Asset ID"] ? String(r["Asset ID"]).trim() : null;
    if (a && !assetIds.has(a)) warnings.push(`${sheet} row ${r.__row}: Asset ID ${a} is not on the Asset Register.`);
    return a;
  };

  const svcId = makeIds("SVC");
  const skipped = (sheet: string, rows: Row[]) => rows.forEach((r) => warnings.push(`${sheet} row ${r.__row} has no Asset ID and was skipped.`));
  const svcRows = readSheet(wb, "Services", warnings);
  skipped("Services", svcRows.filter((r) => !r["Asset ID"]));
  const services = svcRows.filter((r) => r["Asset ID"]).map((r) => {
    const labour = num(r["Labour Cost"]), parts = num(r["Parts Cost"]), other = num(r["Other Cost"]);
    const costs = [labour, parts, other].filter((x): x is number => x != null);
    const d = date(r["Date"]);
    return {
      id: svcId(d, r["Asset ID"], r["Job Type"], r["Work Description"], r["Job Card / Invoice Ref"]),
      date: d, asset_id: checkAsset("Services", r), odometer: num(r["Odometer (km)"]),
      job_type: str(r["Job Type"]) ?? "Unspecified", description: str(r["Work Description"]),
      workshop: str(r["Workshop / Mechanic"]), labour, parts, other,
      total: costs.length ? costs.reduce((a, b) => a + b, 0) : null,
      ref: str(r["Job Card / Invoice Ref"]), notes: str(r["Notes"]), sheet_row: r.__row,
    };
  });

  const tyId = makeIds("TYR");
  const tyres = readSheet(wb, "Tyres", warnings).filter((r) => r["Asset ID"]).map((r) => {
    const d = date(r["Date"]);
    return {
      id: tyId(d, r["Asset ID"], r["Position"], r["Action"], r["Serial / ID"]),
      date: d, asset_id: checkAsset("Tyres", r), position: str(r["Position"]), brand: str(r["Tyre Brand"]),
      model_size: str(r["Tyre Model / Size"]), serial: str(r["Serial / ID"]), action: str(r["Action"]),
      odometer: num(r["Odometer (km)"]), cost: num(r["Cost"]), supplier: str(r["Supplier"]),
      reason: str(r["Reason for Removal / Fitment"]), tread_mm: num(r["Tread Depth (mm)"]),
      tyre_type: str(r["Tyre Type"]), invoice_ref: str(r["Invoice Ref"]), notes: str(r["Notes"]), sheet_row: r.__row,
    };
  });

  const defId = makeIds("DEF");
  const defects = readSheet(wb, "Defects", warnings)
    .filter((r) => r["Defect / Breakdown Description"] || r["Asset ID"])
    .map((r) => {
      const d = date(r["Reported Date"]);
      return {
        id: defId(d, r["Asset ID"], r["Defect / Breakdown Description"]),
        reported: d, asset_id: checkAsset("Defects", r), reported_by: str(r["Reported By"]), location: str(r["Location"]),
        description: str(r["Defect / Breakdown Description"]) ?? "(no description)",
        severity: str(r["Severity"]) ?? "Medium", off_road: yes(r["Vehicle Off Road?"]),
        action: str(r["Action / Repair Required"]), status: str(r["Status"]) ?? "Open",
        assigned_to: str(r["Assigned To"]), target: date(r["Target Date"]), closed: date(r["Closed Date"]),
        cost: num(r["Repair Cost"]), ref: str(r["Work Order / Photo Ref"]), notes: str(r["Close-out / Notes"]),
        sheet_row: r.__row,
      };
    });

  const invId = makeIds("INV");
  const invoices = readSheet(wb, "Expenses", warnings)
    .filter((r) => r["Supplier"] || r["Invoice Number"] || r["Amount (ex GST)"] != null)
    .map((r) => ({
      id: invId(r["Supplier"], r["Invoice Number"], date(r["Invoice Date"])),
      invoice_date: date(r["Invoice Date"]), supplier: str(r["Supplier"]), number: str(r["Invoice Number"]),
      asset_id: checkAsset("Expenses", r), category: str(r["Expense Category"]), description: str(r["Description"]),
      ex_gst: num(r["Amount (ex GST)"]), gst: num(r["GST"]), approved_by: str(r["Approved By"]),
      status: str(r["Payment Status"]) ?? "Not Received", due: date(r["Due Date"]), paid: date(r["Paid Date"]),
      doc_ref: str(r["Document Link / File Ref"]), notes: str(r["Notes"]), sheet_row: r.__row,
    }));

  return { assets, services, tyres, defects, invoices, warnings };
}
