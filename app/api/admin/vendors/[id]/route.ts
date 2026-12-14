// PUT /api/admin/vendors/:id: edit (send only the fields to change).
// DELETE: remove the company, its tools, and its manager's tool-maker account.
import { HttpError, requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { getVendor, saveVendor } from "@/lib/catalog";
import { deleteVendorAndManager } from "@/lib/requests";
import { VendorInput } from "@/lib/schema";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handle(async (req, ctx: Ctx) => {
  await requireRole(req, ["admin"]);
  const { id } = await ctx.params;
  const current = await getVendor(id);
  if (!current) throw new HttpError(404, "Vendor not found.");
  const changes = await readBody(req, VendorInput.partial());
  const merged = VendorInput.parse({ ...current, ...changes });
  return { vendor: await saveVendor(merged, { id }) };
});

export const DELETE = handle(async (req, ctx: Ctx) => {
  await requireRole(req, ["admin"]);
  return { ok: true, message: await deleteVendorAndManager((await ctx.params).id) };
});
