// The review queue: everything an admin approves. Server-only.
//
// To add a new request type:
//   1. add it to RequestType in lib/schema.ts and to the check in a new migration
//   2. add a handler to HANDLERS below (what "approve" does)
import { adminClient } from "@/lib/supabase";
import { rootDomain } from "@/lib/fetchPage";
import { HttpError, setRole, type Caller } from "@/lib/auth";
import { getTool, getVendor, saveTool, saveVendor, diffTools, deleteTool, deleteVendor, vendorOwnedBy } from "@/lib/catalog";
import { deleteVendorAccount } from "@/lib/accounts";
import { ToolSchema, VendorInput, ClaimInput, type RequestType, type RequestOrigin, type Tool } from "@/lib/schema";
import type { Citation } from "@/lib/llm";
import type { ToolSource } from "@/lib/tools";

export type ReviewRequest = {
  id: string;
  type: RequestType;
  origin: RequestOrigin;
  status: "pending" | "approved" | "rejected";
  source_url: string | null;
  payload: Record<string, unknown>;
  diff: { field: string; from: unknown; to: unknown }[] | null;
  candidate_name: string | null;
  candidate_domain: string | null;
  target_tool_id: string | null;
  target_vendor_id: string | null;
  submitted_by: string | null;
  query: string | null;
  citations: Citation[];
  admin_note: string | null;
  review_note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
};

export async function createRequest(input: {
  type: RequestType;
  origin: RequestOrigin;
  payload: object;
  notes?: string[];
  sourceUrl?: string | null;
  candidateName?: string | null;
  targetToolId?: string | null;
  targetVendorId?: string | null;
  submittedBy?: string | null;
  diff?: ReviewRequest["diff"];
  query?: string | null;
  citations?: Citation[];
}): Promise<string> {
  const { data, error } = await adminClient()
    .from("review_requests")
    .insert({
      type: input.type,
      origin: input.origin,
      status: "pending",
      payload: input.payload,
      admin_note: input.notes?.length ? input.notes.join("\n") : null,
      source_url: input.sourceUrl ?? null,
      candidate_name: input.candidateName ?? null,
      candidate_domain: input.sourceUrl ? rootDomain(input.sourceUrl) : null,
      target_tool_id: input.targetToolId ?? null,
      target_vendor_id: input.targetVendorId ?? null,
      submitted_by: input.submittedBy ?? null,
      diff: input.diff ?? null,
      query: input.query ?? null,
      citations: input.citations ?? [],
    })
    .select("id")
    .single();
  if (error) throw new Error(`couldn't create request: ${error.message}`);
  return data.id as string;
}

export async function listRequests(filter: { status?: string; type?: string; submittedBy?: string } = {}): Promise<ReviewRequest[]> {
  let q = adminClient().from("review_requests").select("*").order("submitted_at", { ascending: false }).limit(200);
  if (filter.status) q = q.eq("status", filter.status);
  if (filter.type) q = q.eq("type", filter.type);
  if (filter.submittedBy) q = q.eq("submitted_by", filter.submittedBy);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as ReviewRequest[];
}

export async function getRequest(id: string): Promise<ReviewRequest | null> {
  const { data, error } = await adminClient().from("review_requests").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as ReviewRequest) ?? null;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Tool source recorded when a request's tool goes live. */
const toolSourceFor = (origin: RequestOrigin): ToolSource =>
  origin === "vendor" ? "vendor" : origin === "discovery" ? "discovery" : "admin";

type Handler = (req: ReviewRequest, payload: Record<string, unknown>, reviewer: Caller) => Promise<{ result: string }>;

const HANDLERS: Record<RequestType, Handler> = {
  /** Publish a new tool from a draft (discovery, pasted URL, or vendor submission). */
  async add_tool(req, payload, reviewer) {
    const tool = {
      ...payload,
      status: "published",
      last_verified: today(),
      verified_by: reviewer.email ?? "admin",
    };
    const saved = await saveTool(tool, { source: toolSourceFor(req.origin), vendorId: req.target_vendor_id ?? undefined });
    return { result: `Published tool "${saved.name}" (${saved.id}).` };
  },

  /** Apply a proposed full version of an existing tool. */
  async update_tool(req, payload, reviewer) {
    if (!req.target_tool_id) throw new HttpError(400, "This update request has no target tool.");
    const current = await getTool(req.target_tool_id);
    if (!current) throw new HttpError(404, "The tool this update is for no longer exists.");
    const tool = { ...payload, id: current.id, status: "published", last_verified: today(), verified_by: reviewer.email ?? "admin" };
    await saveTool(tool, { source: current.source, vendorId: current.vendor_id });
    return { result: `Updated tool "${current.name}".` };
  },

  /** A vendor asked to take one of its tools off the site. */
  async remove_tool(req) {
    if (!req.target_tool_id) throw new HttpError(400, "This request has no target tool.");
    const tool = await getTool(req.target_tool_id);
    if (!tool) return { result: "That tool was already removed." };
    await deleteTool(tool.id);
    return { result: `Removed "${tool.name}".` };
  },

  /** Give the requester ownership of an existing vendor. */
  async claim_vendor(req, payload) {
    if (!req.submitted_by || !req.target_vendor_id) throw new HttpError(400, "This claim is missing who or what it's for.");
    const vendor = await getVendor(req.target_vendor_id);
    if (!vendor) throw new HttpError(404, "That vendor no longer exists.");
    if (vendor.owner_user_id && vendor.owner_user_id !== req.submitted_by)
      throw new HttpError(409, "Someone else already owns this vendor. Reject this claim or remove the other owner first.");
    const already = await vendorOwnedBy(req.submitted_by);
    if (already && already.id !== vendor.id)
      throw new HttpError(409, `This account already manages "${already.name}". One company per account, so reject this claim.`);
    const claim = ClaimInput.parse(payload);
    const { error } = await adminClient()
      .from("vendors")
      .update({ owner_user_id: req.submitted_by, claimed_at: new Date().toISOString(), contact_email: claim.work_email })
      .eq("id", vendor.id);
    if (error) throw new Error(error.message);
    await setRole(req.submitted_by, "vendor");
    return { result: `${claim.contact_name} now manages "${vendor.name}".` };
  },

  /** A vendor registered itself: make the entity public. */
  async add_vendor(req, payload) {
    if (!req.target_vendor_id) throw new HttpError(400, "This request has no vendor.");
    const input = VendorInput.parse(payload);
    const v = await saveVendor(input, { id: req.target_vendor_id, status: "published" });
    return { result: `Vendor "${v.name}" is now public.` };
  },

  /** A vendor edited its own details. */
  async update_vendor(req, payload) {
    if (!req.target_vendor_id) throw new HttpError(400, "This request has no vendor.");
    const input = VendorInput.parse(payload);
    const v = await saveVendor(input, { id: req.target_vendor_id });
    return { result: `Updated vendor "${v.name}".` };
  },
};

/**
 * Approve or reject a request. On approve, the admin may pass an edited payload
 * (e.g. after fixing fields in the review form); it replaces the stored one.
 */
export async function reviewRequest(
  id: string,
  reviewer: Caller,
  action: "approve" | "reject",
  opts: { payload?: Record<string, unknown>; note?: string | null } = {},
): Promise<{ status: string; result: string }> {
  const req = await getRequest(id);
  if (!req) throw new HttpError(404, "Request not found.");
  if (req.status !== "pending") throw new HttpError(409, `This request was already ${req.status}.`);

  let result = "Rejected.";
  const payload = opts.payload ?? req.payload;
  if (action === "approve") result = (await HANDLERS[req.type](req, payload, reviewer)).result;
  else result = await afterReject(req);

  const { error } = await adminClient()
    .from("review_requests")
    .update({
      status: action === "approve" ? "approved" : "rejected",
      payload,
      reviewed_by: reviewer.userId,
      reviewed_at: new Date().toISOString(),
      review_note: opts.note ?? null,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  return { status: action === "approve" ? "approved" : "rejected", result };
}

/**
 * A tool-maker account is its company. When the company request is turned down, the account goes:
 *   claim_vendor rejected → the claimant's account is deleted (unless they already manage a company)
 *   add_vendor rejected   → the pending company and its account are deleted
 */
async function afterReject(req: ReviewRequest): Promise<string> {
  if (req.type === "claim_vendor" && req.submitted_by) {
    const mine = await vendorOwnedBy(req.submitted_by);
    if (mine) return "Rejected.";
    const r = await deleteVendorAccount(req.submitted_by);
    return r.deleted ? `Rejected. The account ${r.email ?? ""} was deleted.` : "Rejected.";
  }
  if (req.type === "add_vendor" && req.target_vendor_id) {
    const v = await getVendor(req.target_vendor_id);
    if (v && v.status === "pending") {
      await deleteVendor(v.id);
      const r = await deleteVendorAccount(v.owner_user_id ?? req.submitted_by);
      return `Rejected. "${v.name}" was removed${r.deleted ? ` and the account ${r.email ?? ""} was deleted` : ""}.`;
    }
  }
  return "Rejected.";
}

/** Admin: remove the manager from a company. The company stays (claimable again); a tool-maker account is deleted. */
export async function removeVendorManager(vendorId: string): Promise<string> {
  const v = await getVendor(vendorId);
  if (!v) throw new HttpError(404, "Company not found.");
  if (!v.owner_user_id) return "This company has no manager.";
  const { error } = await adminClient().from("vendors").update({ owner_user_id: null, claimed_at: null }).eq("id", v.id);
  if (error) throw new Error(error.message);
  const r = await deleteVendorAccount(v.owner_user_id);
  return r.deleted ? `Removed ${r.email ?? "the manager"} and deleted their account. "${v.name}" can be claimed again.` : `Unlinked ${r.email ?? "the manager"} from "${v.name}".`;
}

/** Admin: delete a company, its tools, and its manager's tool-maker account. */
export async function deleteVendorAndManager(vendorId: string): Promise<string> {
  const v = await getVendor(vendorId);
  if (!v) throw new HttpError(404, "Company not found.");
  await deleteVendor(v.id);
  const r = await deleteVendorAccount(v.owner_user_id);
  return `Deleted "${v.name}"${r.deleted ? ` and the account ${r.email ?? ""}` : ""}.`;
}

/** Build an update_tool request from a proposed full tool. Returns null if nothing changed. */
export async function proposeToolUpdate(input: {
  toolId: string;
  proposed: unknown;
  origin: RequestOrigin;
  submittedBy?: string | null;
  notes?: string[];
  sourceUrl?: string | null;
}): Promise<{ requestId: string | null; diff: ReviewRequest["diff"] }> {
  const current = await getTool(input.toolId);
  if (!current) throw new HttpError(404, "Tool not found.");
  const merged = { ...current, ...(input.proposed as object), id: current.id };
  const parsed = ToolSchema.safeParse(merged);
  if (!parsed.success) {
    throw new HttpError(400, "The changes have fields that need fixing.", {
      fields: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    });
  }
  const diff = diffTools(current as Tool, parsed.data);
  if (diff.length === 0) return { requestId: null, diff };
  const requestId = await createRequest({
    type: "update_tool",
    origin: input.origin,
    payload: parsed.data,
    diff,
    notes: input.notes,
    sourceUrl: input.sourceUrl ?? current.website_url,
    candidateName: current.name,
    targetToolId: current.id,
    targetVendorId: current.vendor_id,
    submittedBy: input.submittedBy ?? null,
  });
  return { requestId, diff };
}
