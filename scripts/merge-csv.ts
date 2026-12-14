// Merge another sheet into data/tools.csv (the main sheet).
//   npm run merge-csv -- data_gathering/tools.csv
// - Adds every row from the other file. Columns are matched by name (union of both headers).
// - If a tool is in both (same id / tool name), the OTHER file's row wins (it's the newer research).
// - Rows without a verified_date get today's date (teammate-verified data).
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv } from "@/lib/csv";
import { slugify } from "@/lib/parseToolRow";

const MAIN = "data/tools.csv";
const other = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!other) throw new Error("usage: npm run merge-csv -- <file.csv>");

const q = (v = "") => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const idOf = (r: Record<string, string>) => r.id?.trim() || slugify(r.tool_name ?? "");

const mainRows = parseCsv(readFileSync(MAIN, "utf8"));
const otherRows = parseCsv(readFileSync(other, "utf8"));
const header = [...new Set([...Object.keys(mainRows[0] ?? {}), ...Object.keys(otherRows[0] ?? {})])];

const today = new Date().toISOString().slice(0, 10);
const byId = new Map<string, Record<string, string>>();
for (const r of mainRows) byId.set(idOf(r), r);
const replaced: string[] = [];
let added = 0;
for (const r of otherRows) {
  if (!r.tool_name?.trim()) continue;
  if (!r.verified_date?.trim()) r.verified_date = today;
  const id = idOf(r);
  if (byId.has(id)) replaced.push(r.tool_name);
  else added++;
  byId.set(id, r);
}

const out = [header.join(","), ...[...byId.values()].map((r) => header.map((h) => q(r[h] ?? "")).join(","))].join("\n") + "\n";
writeFileSync(MAIN, out);
console.log(`Merged ${other} into ${MAIN}: ${added} added, ${replaced.length} updated${replaced.length ? ` (${replaced.join(", ")})` : ""}. Total ${byId.size} tools.`);

export {};
