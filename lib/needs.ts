// Unmet needs: problems and business types owners described in their own words because nothing
// in our lists fit. Admins see them; discovery can search for them. Server-only.
import { adminClient } from "@/lib/supabase";

export type NeedKind = "problem" | "business_type";
export type Need = { id: string; kind: NeedKind; text: string; business_type: string | null; status: string; created_at: string };

export async function logNeed(kind: NeedKind, text: string, businessType: string | null): Promise<void> {
  const clean = text.trim().replace(/\s+/g, " ").slice(0, 300);
  if (clean.length < 2) return;
  const db = adminClient();
  // skip exact repeats from the last day
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { data: dup } = await db.from("unmet_needs").select("id").eq("kind", kind).ilike("text", clean).gte("created_at", since).limit(1);
  if (dup?.length) return;
  const { error } = await db.from("unmet_needs").insert({ kind, text: clean, business_type: businessType });
  if (error) throw new Error(error.message);
}

export async function listNeeds(status = "new"): Promise<Need[]> {
  const { data, error } = await adminClient().from("unmet_needs").select("*").eq("status", status).order("created_at", { ascending: false }).limit(300);
  if (error) throw new Error(error.message);
  return (data ?? []) as Need[];
}

export async function setNeedStatus(id: string, status: string): Promise<void> {
  const { error } = await adminClient().from("unmet_needs").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
}
