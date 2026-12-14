// Business profiles, their tool lists (shortlist / using / stopped) and history. Server-only.
import { adminClient } from "@/lib/supabase";
import { HttpError } from "@/lib/auth";
import { BusinessInput, type ToolList } from "@/lib/schema";

export type Business = BusinessInput & {
  id: string;
  owner_user_id: string | null;
  software: string[];
  problems: string[];
  source: "self" | "admin";
  created_at: string;
  updated_at: string;
};
export type BusinessToolRow = { tool_id: string; list: ToolList; note: string | null; updated_at: string };
export type BusinessEvent = { tool_id: string; event: string; detail: Record<string, unknown>; created_at: string };

const LIST_EVENT: Record<ToolList, string> = {
  shortlist: "shortlisted",
  using: "started_using",
  stopped: "stopped_using",
};

export async function getBusinessByOwner(userId: string): Promise<Business | null> {
  const { data, error } = await adminClient().from("businesses").select("*").eq("owner_user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Business) ?? null;
}

export async function getBusiness(id: string): Promise<Business | null> {
  const { data, error } = await adminClient().from("businesses").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Business) ?? null;
}

export async function listBusinesses(): Promise<Business[]> {
  const { data, error } = await adminClient().from("businesses").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as Business[];
}

/** Create or update. With ownerUserId: the owner's own business (one per account). With id: a specific one (admin). */
export async function saveBusiness(
  input: BusinessInput,
  target: { ownerUserId?: string; id?: string; source?: "self" | "admin" },
): Promise<Business> {
  const db = adminClient();
  const row = { ...input, updated_at: new Date().toISOString() };
  let existingId = target.id;
  if (!existingId && target.ownerUserId) existingId = (await getBusinessByOwner(target.ownerUserId))?.id;

  const q = existingId
    ? db.from("businesses").update(row).eq("id", existingId)
    : db.from("businesses").insert({ ...row, owner_user_id: target.ownerUserId ?? null, source: target.source ?? "self" });
  const { data, error } = await q.select("*").single();
  if (error) throw new Error(`couldn't save business: ${error.message}`);
  return data as Business;
}

export async function deleteBusiness(id: string): Promise<void> {
  const { error } = await adminClient().from("businesses").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function businessTools(businessId: string): Promise<BusinessToolRow[]> {
  const { data, error } = await adminClient()
    .from("business_tools")
    .select("tool_id, list, note, updated_at")
    .eq("business_id", businessId)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as BusinessToolRow[];
}

export async function businessHistory(businessId: string, limit = 100): Promise<BusinessEvent[]> {
  const { data, error } = await adminClient()
    .from("business_tool_events")
    .select("tool_id, event, detail, created_at")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as BusinessEvent[];
}

export async function logEvent(businessId: string, toolId: string, event: string, detail: Record<string, unknown> = {}) {
  const { error } = await adminClient().from("business_tool_events").insert({ business_id: businessId, tool_id: toolId, event, detail });
  if (error) throw new Error(`couldn't record history: ${error.message}`);
}

/** Put a tool on a list (or remove it with list = null). Every change is also written to history. */
export async function setToolList(businessId: string, toolId: string, list: ToolList | null, note?: string | null) {
  const db = adminClient();
  const { data: tool } = await db.from("tools").select("id").eq("id", toolId).maybeSingle();
  if (!tool) throw new HttpError(404, "That tool isn't in our list.");

  if (list === null) {
    const { error } = await db.from("business_tools").delete().eq("business_id", businessId).eq("tool_id", toolId);
    if (error) throw new Error(error.message);
    await logEvent(businessId, toolId, "unshortlisted");
    return;
  }
  const { error } = await db.from("business_tools").upsert(
    { business_id: businessId, tool_id: toolId, list, note: note ?? null, updated_at: new Date().toISOString() },
    { onConflict: "business_id,tool_id" },
  );
  if (error) throw new Error(error.message);
  await logEvent(businessId, toolId, LIST_EVENT[list], note ? { note } : {});
}
