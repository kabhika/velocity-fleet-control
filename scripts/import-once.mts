// One off import of a local copy of the workbook into Supabase.
// Usage: NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SECRET_KEY=... npx tsx scripts/import-once.mts <workbook.xlsx> [--dry]
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { parseWorkbook } from "../src/lib/sync/parse-workbook.ts";

const [file, flag] = process.argv.slice(2);
if (!file) { console.error("usage: import-once.mts <workbook.xlsx> [--dry]"); process.exit(1); }

const parsed = await parseWorkbook(readFileSync(file));
const { warnings, ...payload } = parsed;
console.log(Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, v.length])), `${warnings.length} warnings`);
warnings.forEach((w) => console.log("  ", w));
if (flag === "--dry") process.exit(0);

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const { data, error } = await db.rpc("replace_fleet_data", {
  payload, p_source: basename(file), p_etag: null, p_modified: null, p_warnings: warnings,
});
if (error) { console.error(error); process.exit(1); }
console.log("sync run", data);
