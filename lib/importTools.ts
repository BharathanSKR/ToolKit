// CSV -> database. Used by `npm run import` and the admin "Seed database" demo button.
// Additive: tools are matched by id and updated in place. Tools added in the app (admin, vendor,
// discovery) are never touched. `prune` removes CSV tools (and orphaned CSV vendors) no longer in the file.
import { parseCsv } from "@/lib/csv";
import { parseToolRow } from "@/lib/parseToolRow";
import { toRow } from "@/lib/tools";
import { adminClient } from "@/lib/supabase";
import type { Tool } from "@/lib/schema";

export type ImportReport = {
  rows: number;
  valid: number;
  rejected: { line: number; name: string; errors: string[] }[];
  warnings: { line: number; name: string; warnings: string[] }[];
  notes: string[];
  saved: number;
  pruned_tools: string[];
  pruned_vendors: string[];
};

export async function importToolsCsv(text: string, opts: { dryRun?: boolean; prune?: boolean } = {}): Promise<ImportReport> {
  const rows = parseCsv(text);
  const report: ImportReport = { rows: rows.length, valid: 0, rejected: [], warnings: [], notes: [], saved: 0, pruned_tools: [], pruned_vendors: [] };

  const valid: Tool[] = [];
  const seenIds = new Map<string, number>();
  rows.forEach((r, i) => {
    const line = i + 2; // +1 header, +1 one-based
    const name = r.tool_name || "(no name)";
    const res = parseToolRow(r);
    if (res.warnings.length) report.warnings.push({ line, name, warnings: res.warnings });
    if (!res.ok) return void report.rejected.push({ line, name, errors: res.errors });
    const dupe = seenIds.get(res.tool.id);
    if (dupe) return void report.rejected.push({ line, name, errors: [`duplicate id "${res.tool.id}" (also on line ${dupe}). Add an id column to tell them apart`] });
    seenIds.set(res.tool.id, line);
    valid.push(res.tool);
  });
  report.valid = valid.length;
  if (opts.dryRun || valid.length === 0) return report;

  const db = adminClient();

  // vendors: one per name; first row's data wins
  const vendorsByName = new Map<string, Tool["vendor"]>();
  for (const t of valid) {
    const existing = vendorsByName.get(t.vendor.name);
    if (!existing) vendorsByName.set(t.vendor.name, t.vendor);
    else if (JSON.stringify(existing) !== JSON.stringify(t.vendor))
      report.notes.push(`vendor "${t.vendor.name}" has different details on different rows; used the first`);
  }
  const { data: vendorRows, error: vErr } = await db.from("vendors").upsert([...vendorsByName.values()], { onConflict: "name" }).select("id, name");
  if (vErr) throw new Error(`vendors upsert failed: ${vErr.message}`);
  const vendorId = new Map(vendorRows!.map((v) => [v.name as string, v.id as string]));

  // tools: skip ids managed in the app
  const { data: otherOwned, error: aErr } = await db.from("tools").select("id, source").neq("source", "csv");
  if (aErr) throw new Error(`reading tools failed: ${aErr.message}`);
  const otherIds = new Map(otherOwned!.map((t) => [t.id as string, t.source as string]));
  const toWrite = valid.filter((t) => {
    if (otherIds.has(t.id)) report.notes.push(`skipped "${t.id}": it is managed in the app (source: ${otherIds.get(t.id)})`);
    return !otherIds.has(t.id);
  });
  const toolRows = toWrite.map((t) => ({ ...toRow(t, vendorId.get(t.vendor.name)!, "csv"), updated_at: new Date().toISOString() }));
  if (toolRows.length) {
    const { error: tErr } = await db.from("tools").upsert(toolRows, { onConflict: "id" });
    if (tErr) throw new Error(`tools upsert failed: ${tErr.message}`);
  }
  report.saved = toolRows.length;

  if (opts.prune) {
    const keep = toolRows.map((t) => t.id);
    const { data: removed, error: pErr } = await db
      .from("tools").delete().eq("source", "csv")
      .not("id", "in", `(${keep.map((id) => `"${id}"`).join(",")})`)
      .select("id");
    if (pErr) throw new Error(`prune failed: ${pErr.message}`);
    report.pruned_tools = (removed ?? []).map((r) => r.id as string);

    // CSV vendors left with no tools (e.g. renamed "NiceJob" -> "NiceJob Inc."): unless someone claimed them
    const { data: allTools } = await db.from("tools").select("vendor_id");
    const used = new Set((allTools ?? []).map((t) => t.vendor_id as string));
    const { data: csvVendors } = await db.from("vendors").select("id, name").eq("source", "csv").is("owner_user_id", null);
    const orphans = (csvVendors ?? []).filter((v) => !used.has(v.id as string));
    if (orphans.length) {
      const { error: oErr } = await db.from("vendors").delete().in("id", orphans.map((v) => v.id));
      if (oErr) throw new Error(`vendor prune failed: ${oErr.message}`);
    }
    report.pruned_vendors = orphans.map((v) => v.name as string);
  }
  return report;
}

/** Demo reset: remove every tool, vendor and review request. Businesses and accounts are kept. */
export async function wipeCatalog(): Promise<{ tools: number; vendors: number; requests: number }> {
  const db = adminClient();
  const count = async (t: string) => (await db.from(t).select("*", { count: "exact", head: true })).count ?? 0;
  const before = { tools: await count("tools"), vendors: await count("vendors"), requests: await count("review_requests") };
  // delete with an always-true filter (the API requires one)
  for (const t of ["review_requests", "tool_connections", "tools"]) {
    const { error } = await db.from(t).delete().not("id", "is", null);
    if (error) throw new Error(`wipe ${t} failed: ${error.message}`);
  }
  const { error } = await db.from("vendors").delete().not("id", "is", null);
  if (error) throw new Error(`wipe vendors failed: ${error.message}`);
  return before;
}
