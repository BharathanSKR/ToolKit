// Saved plans: a reminder of a search: what the owner looked for, and the suggested tools in setup
// order. Saving a plan also puts its tools in "Saved". Deleting a plan only removes the reminder.
// The tool list is computed on the server from the answers (never trusted from the browser). Server-only.
import { adminClient } from "@/lib/supabase";
import { HttpError } from "@/lib/auth";
import { recommend } from "@/lib/recommend";
import { businessTools, getBusinessByOwner, saveBusiness, setToolList } from "@/lib/business";
import { problemCategories, labelFor } from "@/lib/config";
import type { BusinessInput, SearchProfile } from "@/lib/schema";
import type { OwnerLists } from "@/lib/rank";

export type PlanTool = { order: number; tool_id: string; tool_name: string; live?: boolean };
export type SavedPlan = { id: string; title: string; looked_for: string[]; tools: PlanTool[]; profile: SearchProfile; created_at: string };

const lookedFor = (p: SearchProfile) => [...p.problems.map((id) => labelFor(problemCategories, id)), ...p.custom_problems.map((c) => `“${c}”`)];

/** A short title from what they looked for: "I miss calls while I'm working + 1 more". */
function titleFor(items: string[]): string {
  if (!items.length) return "My plan";
  return items.length > 1 ? `${items[0]} + ${items.length - 1} more` : items[0];
}

export async function listPlans(userId: string): Promise<SavedPlan[]> {
  const business = await getBusinessByOwner(userId);
  if (!business) return [];
  const { data, error } = await adminClient().from("saved_plans").select("*").eq("business_id", business.id).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const plans = (data ?? []) as SavedPlan[];
  // mark tools that have since been removed from the site (the plan keeps their names)
  const ids = [...new Set(plans.flatMap((p) => p.tools.map((t) => t.tool_id)))];
  const { data: live } = ids.length ? await adminClient().from("tools").select("id").in("id", ids) : { data: [] };
  const liveIds = new Set((live ?? []).map((t) => t.id as string));
  return plans.map((p) => ({ ...p, tools: p.tools.map((t) => ({ ...t, live: liveIds.has(t.tool_id) })) }));
}

/** What saving a plan remembers, the same rule as saving a tool (businessFields in lib/myTools.tsx): an
 *  invisible account takes this search's business type and software; a real account keeps its own.
 *  Budget stays with the plan, never the business. Blanks never wipe saved answers. */
function answersFrom(p: SearchProfile, anonymous: boolean): BusinessInput {
  const out: BusinessInput = {};
  if (anonymous && p.business_type) {
    out.business_type = p.business_type as BusinessInput["business_type"];
    out.business_description = p.business_description || null;
  }
  if (anonymous && p.match_software !== false && p.software.length) out.software = p.software as BusinessInput["software"];
  if (p.problems.length) out.problems = p.problems as BusinessInput["problems"];
  if (p.custom_problems.length) out.custom_problems = p.custom_problems;
  return out;
}

export async function savePlan(userId: string, profile: SearchProfile, anonymous: boolean): Promise<SavedPlan> {
  if (!profile.problems.length && !profile.custom_problems.length) throw new HttpError(400, "Pick at least one task first.");
  // saving a plan remembers this search's answers, by the rule above
  const business = await saveBusiness(answersFrom(profile, anonymous), { ownerUserId: userId, source: "self" });

  const lists: OwnerLists = { using: [], stopped: [], shortlist: [] };
  const current = await businessTools(business.id);
  for (const row of current) lists[row.list === "shortlist" ? "shortlist" : row.list].push(row.tool_id);

  const rec = await recommend({ ...profile, business_type: profile.business_type ?? null }, lists);
  const tools: PlanTool[] = rec.stack.steps.map((st) => ({ order: st.order, tool_id: st.tool.id, tool_name: st.tool.name }));
  if (!tools.length) throw new HttpError(400, "There's no plan to save for this search yet.");

  // the plan's tools go into "Saved" (tools they already use stay as they are)
  for (const t of tools) {
    const now = current.find((c) => c.tool_id === t.tool_id)?.list;
    if (now !== "using" && now !== "shortlist") await setToolList(business.id, t.tool_id, "shortlist");
  }

  const items = lookedFor(profile);
  const { data, error } = await adminClient()
    .from("saved_plans")
    .insert({ business_id: business.id, title: titleFor(items).slice(0, 160), looked_for: items, tools, profile })
    .select("*")
    .single();
  if (error) throw new Error(`couldn't save the plan: ${error.message}`);
  return data as SavedPlan;
}

/** Removes only the reminder: the owner's saved tools are not touched. */
export async function deletePlan(userId: string, planId: string): Promise<void> {
  const business = await getBusinessByOwner(userId);
  if (!business) throw new HttpError(404, "Plan not found.");
  const { data, error } = await adminClient().from("saved_plans").delete().eq("id", planId).eq("business_id", business.id).select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new HttpError(404, "Plan not found.");
}
