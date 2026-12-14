// Account lifecycle for tool makers. A vendor account IS its company: when the company goes away
// (claim rejected, new company rejected, manager removed, company deleted) the account is deleted.
// Admin accounts are never deleted this way: they're only unlinked. Server-only.
import { adminClient } from "@/lib/supabase";

export async function accountEmail(userId: string | null | undefined): Promise<string | null> {
  if (!userId) return null;
  const { data } = await adminClient().auth.admin.getUserById(userId);
  return data.user?.email ?? null;
}

/**
 * Delete a tool-maker account. Returns what happened, for the admin's message.
 * Only deletes accounts whose role is "vendor"; anything else is left alone.
 */
export async function deleteVendorAccount(userId: string | null | undefined): Promise<{ deleted: boolean; email: string | null }> {
  if (!userId) return { deleted: false, email: null };
  const db = adminClient();
  const email = await accountEmail(userId);
  const { data: profile } = await db.from("profiles").select("role").eq("user_id", userId).maybeSingle();
  if (profile?.role !== "vendor") return { deleted: false, email };
  // anything they saved as a business owner on the same account goes too
  await db.from("businesses").delete().eq("owner_user_id", userId);
  const { error } = await db.auth.admin.deleteUser(userId); // their past requests stay, with no account attached
  if (error) throw new Error(`couldn't delete the account: ${error.message}`);
  return { deleted: true, email };
}

/**
 * Demo reset: delete every business (with its saved tools, history and plans) and every account
 * that isn't an admin, business owners (including anonymous ones) and tool makers, plus every
 * owner ask. Admin accounts are never touched. Returns counts for the admin's message.
 */
export async function clearNonAdminAccounts(keepUserId: string): Promise<{ accounts: number; businesses: number; owner_asks: number }> {
  const db = adminClient();
  const { data: admins, error: aErr } = await db.from("profiles").select("user_id").eq("role", "admin");
  if (aErr) throw new Error(aErr.message);
  const keep = new Set([keepUserId, ...(admins ?? []).map((a) => a.user_id as string)]);

  // businesses first: their saved tools, history and plans go with them
  const { count: businesses, error: bErr } = await db.from("businesses").delete({ count: "exact" }).not("id", "is", null);
  if (bErr) throw new Error(`clearing businesses failed: ${bErr.message}`);

  // what owners typed in their own words
  const { count: ownerAsks, error: nErr } = await db.from("unmet_needs").delete({ count: "exact" }).not("id", "is", null);
  if (nErr) throw new Error(`clearing owner asks failed: ${nErr.message}`);

  // then every non-admin sign-in (companies they managed stay, with no manager)
  const remove: string[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`listing accounts failed: ${error.message}`);
    for (const u of data.users) if (!keep.has(u.id)) remove.push(u.id);
    if (data.users.length < 1000) break;
  }
  for (const id of remove) {
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) throw new Error(`couldn't delete an account: ${error.message}`);
  }
  return { accounts: remove.length, businesses: businesses ?? 0, owner_asks: ownerAsks ?? 0 };
}
