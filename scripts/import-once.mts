// One off import from local copies of the live workbooks (read only copies).
// Usage: NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SECRET_KEY=... npx tsx scripts/import-once.mts \
//   --assets rego.xlsx --service service.xlsx --defects defects.xlsx --invoices invoices.xlsx [--dry]
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { PARSERS, mergeSources, type SourceKind } from "../src/lib/sync/parse-sources.ts";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const parts = [];
for (const kind of ["assets", "service", "defects", "invoices"] as SourceKind[]) {
  const i = args.indexOf(`--${kind}`);
  if (i >= 0) parts.push(await PARSERS[kind](readFileSync(args[i + 1]), basename(args[i + 1])));
}
const { warnings, ...payload } = mergeSources(parts);
console.log(Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, (v as unknown[]).length])), `${warnings.length} warnings`);
warnings.slice(0, 40).forEach((w) => console.log("  ", w));
if (dry) {
  console.log(JSON.stringify({ services: payload.services.slice(0, 5), defects: payload.defects.slice(0, 3), invoices: payload.invoices.slice(0, 3), assets: payload.assets.slice(0, 3) }, null, 1));
  process.exit(0);
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const { data, error } = await db.rpc("replace_fleet_data", { payload, p_source: "manual import", p_etag: null, p_modified: null, p_warnings: warnings });
if (error) { console.error(error); process.exit(1); }
console.log("sync run", data);
