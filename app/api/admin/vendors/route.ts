// GET /api/admin/vendors   POST: create a vendor.
import { requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { listVendors, saveVendor } from "@/lib/catalog";
import { accountEmail } from "@/lib/accounts";
import { VendorInput } from "@/lib/schema";

export const GET = handle(async (req) => {
  await requireRole(req, ["admin"]);
  const vendors = await listVendors();
  // who manages each claimed company (so admins see whose account a removal would delete)
  const withEmail = await Promise.all(vendors.map(async (v) => ({ ...v, owner_email: v.owner_user_id ? await accountEmail(v.owner_user_id) : null })));
  return { vendors: withEmail };
});

export const POST = handle(async (req) => {
  await requireRole(req, ["admin"]);
  return { vendor: await saveVendor(await readBody(req, VendorInput), { source: "admin", status: "published" }) };
});
