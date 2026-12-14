// POST /api/vendor/claim: ask to manage an existing company. "We'll get back to you."
import { HttpError, getCaller } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { checkClaim, claimVendor } from "@/lib/vendorPortal";
import { ClaimInput } from "@/lib/schema";

// ?check=1: the sign-up form asks "would this work?" before it creates the account. Saves nothing.
export const POST = handle(async (req) => {
  if (new URL(req.url).searchParams.get("check") === "1") return checkClaim(await readBody(req, ClaimInput));
  const caller = await getCaller(req);
  if (!caller) throw new HttpError(401, "Please sign in first.");
  return claimVendor(caller, await readBody(req, ClaimInput));
});
