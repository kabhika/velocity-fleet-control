import type { SourceKind } from "./parse-sources";

export type Source = { kind: SourceKind; site: string; path: string; library?: string };

/**
 * The live Velocity workbooks (read only). Paths are inside each site's default
 * document library ("Shared Documents"). Override with SP_SOURCES (same JSON shape).
 */
export const DEFAULT_SOURCES: Source[] = [
  { kind: "assets", site: "/sites/VelocityTransportSolutions", path: "/General/Accounts- Master Folder/Account- Invoice master data/truck and trailer rego.xlsx" },
  { kind: "service", site: "/sites/VelocityImportantdocs", path: "/Ajay Sharma 2026/TRUCK AND TRAILOR SERVICE RECORD 2026.xlsx" },
  { kind: "defects", site: "/sites/VelocityImportantdocs", path: "/Ajay Sharma 2026/Velocity Defects 2026.xlsx" },
  { kind: "invoices", site: "/sites/VelocityImportantdocs", path: "/Ajay Sharma 2026/VTS26INVOICE.xlsx" },
];

export function sources(): Source[] {
  const raw = process.env.SP_SOURCES;
  return raw ? (JSON.parse(raw) as Source[]) : DEFAULT_SOURCES;
}

/** Folder of weekly dispatch workbooks, synced file by file. Override with SP_DISPATCH (same shape). */
export const DEFAULT_DISPATCH = { site: "/sites/VelocityTransport", library: "Operations", folder: "/Daily Dispatch Advice/2026" };
export function dispatchSource() {
  const raw = process.env.SP_DISPATCH;
  return raw ? (JSON.parse(raw) as typeof DEFAULT_DISPATCH) : DEFAULT_DISPATCH;
}
