// Import tools from a CSV into Supabase (logic in lib/importTools.ts).
//
//   npm run import                      # validate data/tools.csv and add/update tools
//   npm run import -- --dry-run         # validate only, write nothing
//   npm run import -- --prune           # also delete CSV tools (and empty CSV companies) no longer in the file
//   npm run import -- path/to/file.csv  # use a different file
import { readFileSync } from "node:fs";

try {
  process.loadEnvFile(".env.local");
} catch {
  /* env may already be set (e.g. CI) */
}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const prune = args.includes("--prune");
const file = args.find((a) => !a.startsWith("--")) ?? "data/tools.csv";

async function main() {
  const { importToolsCsv } = await import("@/lib/importTools");
  const r = await importToolsCsv(readFileSync(file, "utf8"), { dryRun, prune });
  console.log(`\nRead ${r.rows} rows from ${file}${dryRun ? " (dry run: nothing will be written)" : ""}\n`);
  if (r.rejected.length) {
    console.log(`REJECTED (${r.rejected.length}): fix these in the sheet:`);
    for (const x of r.rejected) {
      console.log(`  line ${x.line}  ${x.name}`);
      for (const e of x.errors) console.log(`      ✗ ${e}`);
    }
    console.log();
  }
  if (r.warnings.length) {
    console.log(`WARNINGS (${r.warnings.length}): imported, but worth checking:`);
    for (const w of r.warnings) {
      console.log(`  line ${w.line}  ${w.name}`);
      for (const m of w.warnings) console.log(`      ! ${m}`);
    }
    console.log();
  }
  for (const n of r.notes) console.log(`  ! ${n}`);
  console.log(`Valid: ${r.valid}   Rejected: ${r.rejected.length}\n`);
  if (dryRun) return;
  console.log(`Saved ${r.saved} tools.`);
  if (prune) {
    console.log(`Pruned ${r.pruned_tools.length} tools no longer in the CSV${r.pruned_tools.length ? ": " + r.pruned_tools.join(", ") : ""}.`);
    console.log(`Pruned ${r.pruned_vendors.length} companies with no tools left${r.pruned_vendors.length ? ": " + r.pruned_vendors.join(", ") : ""}.`);
  }
}

main().catch((e) => {
  console.error(`\nImport failed: ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
});

export {};
