// Tools and vendors: reads and direct writes. Server-only (service role).
// Admin edits call these directly; vendor/discovery changes go through lib/requests.ts first.
import { adminClient } from "@/lib/supabase";
import { rootDomain } from "@/lib/fetchPage";
import { toRow, fromRow, type ToolSource, type ToolRow, type VendorRow } from "@/lib/tools";
import { ToolSchema, type Tool, type VendorInput } from "@/lib/schema";
import { HttpError } from "@/lib/auth";

export type VendorSource = "csv" | "admin" | "vendor" | "discovery";
export type StoredTool = ReturnType<typeof fromRow> & { source: ToolSource };

const TOOL_SELECT = "*, vendors(*)";

export async function getTool(id: string): Promise<StoredTool | null> {
  const { data, error } = await adminClient().from("tools").select(TOOL_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { ...fromRow(data as ToolRow & { vendors: VendorRow }), source: data.source as ToolSource };
}

export async function listTools(filter: { vendorId?: string } = {}): Promise<StoredTool[]> {
  let q = adminClient().from("tools").select(TOOL_SELECT).order("name");
  if (filter.vendorId) q = q.eq("vendor_id", filter.vendorId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({ ...fromRow(r as ToolRow & { vendors: VendorRow }), source: r.source as ToolSource }));
}

/** Find the vendor for a tool: explicit id, else existing vendor by name, else create one. */
async function resolveVendorId(tool: Tool, opts: { vendorId?: string; source: VendorSource }): Promise<string> {
  const db = adminClient();
  if (opts.vendorId) return opts.vendorId;
  const { data: existing } = await db.from("vendors").select("id").ilike("name", tool.vendor.name).maybeSingle();
  if (existing) return existing.id as string; // never overwrite an existing (possibly claimed) vendor's details here
  const { data, error } = await db
    .from("vendors")
    .insert({ ...tool.vendor, source: opts.source, status: "published" })
    .select("id")
    .single();
  if (error) throw new Error(`couldn't create vendor: ${error.message}`);
  return data.id as string;
}

/** Validate and upsert a tool. Keeps the original `source` if the tool already exists. */
export async function saveTool(input: unknown, opts: { source: ToolSource; vendorId?: string }): Promise<StoredTool> {
  const parsed = ToolSchema.safeParse(input);
  if (!parsed.success) {
    throw new HttpError(400, "The tool has fields that need fixing.", {
      fields: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    });
  }
  const tool = parsed.data;
  const db = adminClient();
  const { data: prior } = await db.from("tools").select("source").eq("id", tool.id).maybeSingle();
  const vendorId = await resolveVendorId(tool, { vendorId: opts.vendorId, source: opts.source });
  const row = { ...toRow(tool, vendorId, (prior?.source as ToolSource) ?? opts.source), updated_at: new Date().toISOString() };
  const { error } = await db.from("tools").upsert(row, { onConflict: "id" });
  if (error) throw new Error(`couldn't save tool: ${error.message}`);
  return (await getTool(tool.id))!;
}

export async function deleteTool(id: string): Promise<void> {
  const { error } = await adminClient().from("tools").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ---------- vendors ----------
export type StoredVendor = VendorInput & {
  id: string;
  owner_user_id: string | null;
  claimed_at: string | null;
  status: "published" | "pending";
  source: VendorSource;
};

export async function getVendor(id: string): Promise<StoredVendor | null> {
  const { data, error } = await adminClient().from("vendors").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as StoredVendor) ?? null;
}

export async function listVendors(): Promise<StoredVendor[]> {
  const { data, error } = await adminClient().from("vendors").select("*").order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as StoredVendor[];
}

export async function vendorOwnedBy(userId: string): Promise<StoredVendor | null> {
  const { data, error } = await adminClient().from("vendors").select("*").eq("owner_user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as StoredVendor) ?? null;
}

/** Match a vendor by website domain or exact name (case-insensitive). */
export async function findVendor(input: { name?: string | null; website_url?: string | null }): Promise<StoredVendor | null> {
  const all = await listVendors();
  // If several companies match (e.g. a leftover duplicate), prefer the public one that has tools.
  const { data: toolRows } = await adminClient().from("tools").select("vendor_id");
  const toolCount = new Map<string, number>();
  for (const t of toolRows ?? []) toolCount.set(t.vendor_id as string, (toolCount.get(t.vendor_id as string) ?? 0) + 1);
  const rank = (v: StoredVendor) => (v.status === "published" ? 2 : 0) + ((toolCount.get(v.id) ?? 0) > 0 ? 1 : 0);
  const best = (xs: StoredVendor[]) => xs.sort((a, b) => rank(b) - rank(a))[0] ?? null;

  const domain = input.website_url ? rootDomain(input.website_url) : null;
  return (
    best(all.filter((v) => domain && v.website_url && rootDomain(v.website_url) === domain)) ??
    best(all.filter((v) => input.name && v.name.toLowerCase() === input.name.trim().toLowerCase()))
  );
}

/** Find a published tool whose website shares a domain with this URL. */
export async function findToolByUrl(url: string): Promise<StoredTool | null> {
  const domain = rootDomain(url);
  if (!domain) return null;
  return (await listTools()).find((t) => t.website_url && rootDomain(t.website_url) === domain) ?? null;
}

export async function saveVendor(
  input: VendorInput,
  opts: { id?: string; source?: VendorSource; status?: "published" | "pending"; ownerUserId?: string | null },
): Promise<StoredVendor> {
  const db = adminClient();
  const row: Record<string, unknown> = { ...input, updated_at: new Date().toISOString() };
  if (opts.status) row.status = opts.status;
  if (opts.ownerUserId !== undefined) row.owner_user_id = opts.ownerUserId;
  const q = opts.id
    ? db.from("vendors").update(row).eq("id", opts.id)
    : db.from("vendors").insert({ ...row, source: opts.source ?? "admin", status: opts.status ?? "published" });
  const { data, error } = await q.select("*").single();
  if (error) {
    if (error.code === "23505") throw new HttpError(409, `A vendor named "${input.name}" already exists.`);
    throw new Error(`couldn't save vendor: ${error.message}`);
  }
  return data as StoredVendor;
}

/** Deleting a vendor also deletes its tools (database cascade). */
export async function deleteVendor(id: string): Promise<void> {
  const { error } = await adminClient().from("vendors").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** Domains we already know: tools, vendors, and every past request (including rejected ones). */
export async function knownDomains(): Promise<Set<string>> {
  const db = adminClient();
  const [tools, vendors, reqs] = await Promise.all([
    db.from("tools").select("details->>website_url"),
    db.from("vendors").select("website_url"),
    db.from("review_requests").select("candidate_domain"),
  ]);
  for (const r of [tools, vendors, reqs]) if (r.error) throw new Error(r.error.message);
  const out = new Set<string>();
  const add = (u: unknown) => {
    if (typeof u !== "string" || !u) return;
    const d = u.includes("/") ? rootDomain(u) : u;
    if (d) out.add(d);
  };
  tools.data!.forEach((r) => add((r as Record<string, unknown>).website_url));
  vendors.data!.forEach((r) => add(r.website_url));
  reqs.data!.forEach((r) => add(r.candidate_domain));
  return out;
}

/** Field-by-field differences between two tools, for update requests. */
export function diffTools(before: Tool, after: Tool): { field: string; from: unknown; to: unknown }[] {
  const out: { field: string; from: unknown; to: unknown }[] = [];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const k of keys) {
    if (["vendor", "vendor_id", "status", "source", "explanations", "last_verified", "verified_by", "checked"].includes(k)) continue;
    const a = (before as Record<string, unknown>)[k];
    const b = (after as Record<string, unknown>)[k];
    // lists of plain values: order doesn't matter
    const norm = (v: unknown) => (Array.isArray(v) && v.every((x) => typeof x !== "object") ? [...v].sort() : v ?? null);
    if (JSON.stringify(norm(a)) !== JSON.stringify(norm(b))) out.push({ field: k, from: a ?? null, to: b ?? null });
  }
  return out;
}
