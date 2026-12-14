// POST /api/vendor/register: register my company. If it's already listed, returns status "exists" + can_claim.
import { HttpError, getCaller } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { checkRegister, registerVendor } from "@/lib/vendorPortal";
import { VendorInput } from "@/lib/schema";

// ?check=1: the sign-up form asks "would this work?" before it creates the account. Saves nothing.
export const POST = handle(async (req) => {
  if (new URL(req.url).searchParams.get("check") === "1") return checkRegister(await readBody(req, VendorInput));
  const caller = await getCaller(req);
  if (!caller) throw new HttpError(401, "Please sign in first.");
  return registerVendor(caller, await readBody(req, VendorInput));
});
