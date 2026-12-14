// What vendors can do. Every change goes to the review queue: nothing a vendor submits is
// public until an admin approves it. Server-only.
import { HttpError, setRole, type Caller } from "@/lib/auth";
import { findToolByUrl, findVendor, listTools, saveVendor, vendorOwnedBy, getTool, type StoredVendor } from "@/lib/catalog";
import { createRequest, listRequests, proposeToolUpdate } from "@/lib/requests";
import { extractTool } from "@/lib/extract";
import { slugify } from "@/lib/parseToolRow";
import type { ClaimInput, VendorInput } from "@/lib/schema";

const THANKS = "Thanks! We'll review this and get back to you.";

function requireRealAccount(caller: Caller) {
  if (caller.isAnonymous || !caller.email)
    throw new HttpError(403, "Please create a vendor account with your work email first.");
}

async function requireOwnVendor(caller: Caller): Promise<StoredVendor> {
  const v = await vendorOwnedBy(caller.userId);
  if (!v) throw new HttpError(403, "Your account isn't linked to a company yet. Register your company or claim it first.");
  return v;
}

/** Is this company already listed? Used by registerVendor and by the sign-up form before it creates the account. */
async function existingVendor(input: VendorInput) {
  const existing = await findVendor(input);
  if (!existing) return null;
  return {
    status: "exists" as const,
    vendor: { id: existing.id, name: existing.name, website_url: existing.website_url },
    can_claim: !existing.owner_user_id,
    message: existing.owner_user_id
      ? "This company is already listed and managed by someone else. Contact us if you think that's wrong."
      : "This company is already listed. Is it yours? Claim it to manage its tools.",
  };
}

/** Sign-up form: would registering this company work? Checked before the account is created. */
export async function checkRegister(input: VendorInput) {
  const exists = await existingVendor(input);
  if (exists) throw new HttpError(409, exists.message);
  return { ok: true };
}

/** Register a company. If it's already listed, say so and offer a claim instead of creating a duplicate. */
export async function registerVendor(caller: Caller, input: VendorInput) {
  requireRealAccount(caller);
  const mine = await vendorOwnedBy(caller.userId);
  if (mine) return { status: "already_yours" as const, vendor: mine };

  const exists = await existingVendor(input);
  if (exists) return exists;

  const vendor = await saveVendor(input, { source: "vendor", status: "pending", ownerUserId: caller.userId });
  await setRole(caller.userId, "vendor");
  const requestId = await createRequest({
    type: "add_vendor",
    origin: "vendor",
    payload: input,
    sourceUrl: input.website_url,
    candidateName: input.name,
    targetVendorId: vendor.id,
    submittedBy: caller.userId,
    notes: [`Registered by ${caller.email}.`],
  });
  return { status: "created" as const, vendor, request_id: requestId, message: THANKS };
}

/** The company being claimed, if it can be claimed by someone new. */
async function claimableVendor(vendorId: string, callerId: string | null) {
  const { getVendor } = await import("@/lib/catalog");
  const vendor = await getVendor(vendorId);
  if (!vendor) throw new HttpError(404, "We couldn't find that company.");
  if (vendor.owner_user_id && vendor.owner_user_id !== callerId)
    throw new HttpError(409, "This company is already managed by someone else. Contact us if you think that's wrong.");
  return vendor;
}

/** Sign-up form: would this claim go through? Checked before the account is created. */
export async function checkClaim(claim: ClaimInput) {
  await claimableVendor(claim.vendor_id, null);
  return { ok: true };
}

/** Ask to manage an existing vendor. A person reviews it. */
export async function claimVendor(caller: Caller, claim: ClaimInput) {
  requireRealAccount(caller);
  const vendor = await claimableVendor(claim.vendor_id, caller.userId);
  if (vendor.owner_user_id === caller.userId) return { status: "already_yours", message: "You already manage this company." };
  const mine = await vendorOwnedBy(caller.userId);
  if (mine) throw new HttpError(409, `Your account already manages "${mine.name}". To manage another company, use a separate account.`);

  const pending = await listRequests({ status: "pending", type: "claim_vendor", submittedBy: caller.userId });
  if (pending.some((r) => r.target_vendor_id === vendor.id)) return { status: "pending", message: "Your claim is already waiting for review." };

  const emailDomain = claim.work_email.split("@")[1]?.toLowerCase();
  const siteDomain = vendor.website_url ? new URL(vendor.website_url).hostname.replace(/^www\./, "").toLowerCase() : null;
  const notes = [
    `Claim by ${claim.contact_name}${claim.job_title ? `, ${claim.job_title}` : ""} (account ${caller.email}).`,
    siteDomain && emailDomain && siteDomain.endsWith(emailDomain)
      ? `✓ Work email domain (${emailDomain}) matches the company website.`
      : `⚠ Work email domain (${emailDomain}) does NOT match the company website (${siteDomain ?? "unknown"}). Check carefully.`,
  ];
  if (claim.proof) notes.push(`Proof they gave: ${claim.proof}`);
  await setRole(caller.userId, "vendor"); // a tool-maker account; it only gets the company once approved
  const requestId = await createRequest({
    type: "claim_vendor",
    origin: "vendor",
    payload: claim,
    sourceUrl: vendor.website_url,
    candidateName: vendor.name,
    targetVendorId: vendor.id,
    submittedBy: caller.userId,
    notes,
  });
  return { status: "submitted", request_id: requestId, message: THANKS };
}

/** The vendor's dashboard data: their company, its tools, and their requests. */
export async function myVendor(caller: Caller) {
  const vendor = await vendorOwnedBy(caller.userId);
  if (!vendor) return { vendor: null, tools: [], requests: await listRequests({ submittedBy: caller.userId }) };
  return {
    vendor,
    tools: await listTools({ vendorId: vendor.id }),
    requests: await listRequests({ submittedBy: caller.userId }),
  };
}

export async function proposeVendorUpdate(caller: Caller, input: VendorInput) {
  const vendor = await requireOwnVendor(caller);
  const requestId = await createRequest({
    type: "update_vendor",
    origin: "vendor",
    payload: input,
    sourceUrl: input.website_url ?? vendor.website_url,
    candidateName: vendor.name,
    targetVendorId: vendor.id,
    submittedBy: caller.userId,
  });
  return { request_id: requestId, message: THANKS };
}

/** Submit a new tool: from a URL (we pre-fill it) or a full tool object. */
export async function proposeNewTool(caller: Caller, input: { url?: string; pasted_text?: string; tool?: Record<string, unknown> }) {
  const vendor = await requireOwnVendor(caller);
  const url = input.url ?? (typeof input.tool?.website_url === "string" ? input.tool.website_url : undefined);

  if (url) {
    const listed = await findToolByUrl(url);
    if (listed) {
      const ours = listed.vendor_id === vendor.id;
      return {
        status: "exists",
        tool: { id: listed.id, name: listed.name },
        message: ours
          ? "This tool is already listed under your company. Edit it instead."
          : "This tool is already listed under another company. If it's yours, claim that company.",
        vendor_id: ours ? null : listed.vendor_id,
      };
    }
  }

  let payload: Record<string, unknown>;
  let notes: string[] = [`Submitted by ${vendor.name} (${caller.email}). Vendor-supplied, so verify before publishing.`];
  if (input.tool) {
    payload = { ...input.tool, id: input.tool.id ?? slugify(String(input.tool.name ?? "")), status: "pending" };
  } else if (url) {
    const ex = await extractTool(url, { pastedText: input.pasted_text });
    if (!ex.ok) throw new HttpError(422, ex.error);
    payload = ex.draft;
    notes = [...notes, ...ex.notes];
  } else {
    throw new HttpError(400, "Send the tool's website (url) or its details (tool).");
  }
  payload.vendor = {
    name: vendor.name,
    website_url: vendor.website_url,
    hq_country: vendor.hq_country,
    founded_year: vendor.founded_year,
    verification_source_url: vendor.verification_source_url,
  };

  const requestId = await createRequest({
    type: "add_tool",
    origin: "vendor",
    payload,
    notes,
    sourceUrl: url ?? null,
    candidateName: String(payload.name ?? ""),
    targetVendorId: vendor.id,
    submittedBy: caller.userId,
  });
  return { status: "submitted", request_id: requestId, draft: payload, message: THANKS };
}

/** Ask to take one of the vendor's own tools off the site. */
export async function proposeRemoveTool(caller: Caller, toolId: string, reason?: string | null) {
  const vendor = await requireOwnVendor(caller);
  const tool = await getTool(toolId);
  if (!tool || tool.vendor_id !== vendor.id) throw new HttpError(403, "You can only remove your own company's tools.");
  const pending = await listRequests({ status: "pending", type: "remove_tool", submittedBy: caller.userId });
  if (pending.some((r) => r.target_tool_id === toolId)) return { status: "pending", message: "You already asked to remove this tool. We'll get back to you." };
  const requestId = await createRequest({
    type: "remove_tool",
    origin: "vendor",
    payload: { reason: reason ?? null },
    candidateName: tool.name,
    sourceUrl: tool.website_url,
    targetToolId: tool.id,
    targetVendorId: vendor.id,
    submittedBy: caller.userId,
    notes: [`${vendor.name} (${caller.email}) asked to remove this tool.${reason ? ` Reason: ${reason}` : ""}`],
  });
  return { status: "submitted", request_id: requestId, message: THANKS };
}

/** Is this company already listed? Used on the sign-up form before an account exists. */
export async function lookupVendor(url: string) {
  const v = await findVendor({ website_url: url });
  if (!v || v.status !== "published") return { found: false as const };
  const tools = await listTools({ vendorId: v.id });
  return {
    found: true as const,
    vendor: { id: v.id, name: v.name, website_url: v.website_url },
    tool_count: tools.length,
    tools: tools.slice(0, 5).map((t) => t.name),
    claimed: Boolean(v.owner_user_id),
  };
}

/** Propose changes to one of the vendor's own tools. */
export async function proposeOwnToolUpdate(caller: Caller, toolId: string, changes: Record<string, unknown>) {
  const vendor = await requireOwnVendor(caller);
  const tool = await getTool(toolId);
  if (!tool || tool.vendor_id !== vendor.id) throw new HttpError(403, "You can only edit your own company's tools.");
  const { requestId, diff } = await proposeToolUpdate({
    toolId,
    proposed: changes,
    origin: "vendor",
    submittedBy: caller.userId,
    notes: [`Edit by ${vendor.name} (${caller.email}). Vendor-supplied, so verify before publishing.`],
  });
  if (!requestId) return { status: "no_changes", message: "Nothing changed." };
  return { status: "submitted", request_id: requestId, diff, message: THANKS };
}
