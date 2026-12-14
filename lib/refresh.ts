// Resync / refresh: re-read a tool's own website and propose updates. Same thing the scheduled
// job does every 90 days (config/discovery.json → refresh_interval_days). Server-only.
//
// Only "facts from their website" are refreshed (prices, plans, terms, links, privacy answers,
// support, what it connects to). Curated choices: problems, business types, tool kind,
// description: are never overwritten by a resync. Unknowns from the site never erase known data.
// No changes  → the tool is marked "checked today" (verified_by: auto-check).
// Changes     → an update_tool request with a diff, for a person to approve.
import { adminClient } from "@/lib/supabase";
import { extractTool } from "@/lib/extract";
import { getTool, listTools } from "@/lib/catalog";
import { proposeToolUpdate } from "@/lib/requests";
import { HttpError } from "@/lib/auth";
import discovery from "@/config/discovery.json";
import { CORE_COLUMNS, type RequestOrigin } from "@/lib/schema";

const REFRESHABLE = [
  "pricing_model", "price_monthly_min_usd", "price_monthly_max_usd", "setup_cost_usd", "free_trial", "pricing_source_url",
  "pricing_plans", "commitment_terms", "trial_or_signup_url", "demo_booking_url", "setup_guide_url", "privacy_policy_url",
  "trains_on_customer_data", "security_certification", "support_channels", "connects_via",
] as const;
/** Lists where new findings are added to what we have, never replacing it. */
const ADDITIVE = ["integrations", "languages"] as const;

const known = (v: unknown) =>
  !(v === null || v === undefined || v === "" || v === "unknown" || (Array.isArray(v) && v.length === 0));

export type RefreshResult =
  | { status: "no_changes"; tool_id: string; message: string }
  | { status: "queued"; tool_id: string; request_id: string; diff: { field: string; from: unknown; to: unknown }[]; message: string }
  | { status: "failed"; tool_id: string; message: string };

export async function refreshTool(toolId: string, opts: { origin?: RequestOrigin; submittedBy?: string | null } = {}): Promise<RefreshResult> {
  const tool = await getTool(toolId);
  if (!tool) throw new HttpError(404, "Tool not found.");
  const url = tool.website_url ?? tool.vendor.website_url;
  if (!url) return { status: "failed", tool_id: toolId, message: "This tool has no website to read." };

  const ex = await extractTool(url);
  if (!ex.ok) return { status: "failed", tool_id: toolId, message: ex.error };

  const proposed: Record<string, unknown> = {};
  for (const k of REFRESHABLE) {
    const v = (ex.draft as Record<string, unknown>)[k];
    if (known(v)) proposed[k] = v;
  }
  for (const k of ADDITIVE) {
    const have = ((tool as Record<string, unknown>)[k] as string[]) ?? [];
    const found = ((ex.draft as Record<string, unknown>)[k] as string[]) ?? [];
    const merged = [...new Set([...have, ...found])];
    if (merged.length !== have.length) proposed[k] = merged;
  }
  // parts the extractor actually read count as checked (saved quietly, never a reason for a request)
  const checked = [...new Set([...(tool.checked ?? []), ...(ex.draft.checked ?? [])])];
  proposed.checked = checked;

  const { requestId, diff } = await proposeToolUpdate({
    toolId,
    proposed,
    origin: opts.origin ?? "refresh",
    submittedBy: opts.submittedBy ?? null,
    sourceUrl: url,
    notes: [`Re-read ${ex.pages.join(", ")}.`, ...ex.notes],
  });

  if (!requestId) {
    const { error } = await adminClient()
      .from("tools")
      .update({ last_verified: new Date().toISOString().slice(0, 10), details: { ...detailsOf(tool), checked, verified_by: "auto-check" } })
      .eq("id", toolId);
    if (error) throw new Error(error.message);
    return { status: "no_changes", tool_id: toolId, message: "Nothing changed on their website. Marked as checked today." };
  }
  return { status: "queued", tool_id: toolId, request_id: requestId, diff: diff ?? [], message: `Found ${diff?.length ?? 0} change${diff?.length === 1 ? "" : "s"}, waiting for review.` };
}

/** Rebuild the details jsonb (non-core fields) so last_verified/verified_by updates keep everything else. */
function detailsOf(tool: Record<string, unknown>): Record<string, unknown> {
  const skip = new Set<string>([...CORE_COLUMNS, "vendor", "vendor_id", "explanations", "source"]);
  return Object.fromEntries(Object.entries(tool).filter(([k]) => !skip.has(k)));
}

/** Tools whose last check is older than the refresh interval (or never checked). */
export async function dueForRefresh(limit: number): Promise<string[]> {
  const cutoff = Date.now() - discovery.refresh_interval_days * 86_400_000;
  const tools = await listTools();
  return tools
    .filter((t) => !t.last_verified || new Date(t.last_verified).getTime() < cutoff)
    .sort((a, b) => (a.last_verified ?? "").localeCompare(b.last_verified ?? ""))
    .slice(0, limit)
    .map((t) => t.id);
}

/** The scheduled job: refresh the tools that are due (oldest first), or any tools passed in. */
export async function runRefreshJob(opts: { limit: number; ids?: string[]; force?: boolean }): Promise<RefreshResult[]> {
  let ids = opts.ids;
  if (!ids) {
    ids = await dueForRefresh(opts.limit);
    if (!ids.length && opts.force) {
      // demo: nothing is due yet, so re-check the oldest-checked tools anyway
      const tools = await listTools();
      ids = tools.sort((a, b) => (a.last_verified ?? "").localeCompare(b.last_verified ?? "")).slice(0, opts.limit).map((t) => t.id);
    }
  }
  const out: RefreshResult[] = [];
  for (const id of ids) {
    try {
      out.push(await refreshTool(id));
    } catch (e) {
      out.push({ status: "failed", tool_id: id, message: e instanceof Error ? e.message : String(e) });
    }
  }
  return out;
}
