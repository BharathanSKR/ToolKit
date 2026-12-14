// GET /api/vendor, my company, its tools, my requests.   PUT, propose changes to my company (reviewed).
import { HttpError, getCaller, requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { myVendor, proposeVendorUpdate } from "@/lib/vendorPortal";
import { VendorInput } from "@/lib/schema";

export const GET = handle(async (req) => {
  const caller = await getCaller(req);
  if (!caller) throw new HttpError(401, "Please sign in first.");
  return myVendor(caller);
});

export const PUT = handle(async (req) => {
  const caller = await requireRole(req, ["vendor", "admin"]);
  return proposeVendorUpdate(caller, await readBody(req, VendorInput));
});
