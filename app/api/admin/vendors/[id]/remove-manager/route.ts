// POST /api/admin/vendors/:id/remove-manager: unlink the company's manager. The company stays listed
// (and can be claimed again); a tool-maker account is deleted, an admin account is only unlinked.
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/http";
import { removeVendorManager } from "@/lib/requests";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req, ctx: Ctx) => {
  await requireRole(req, ["admin"]);
  return { ok: true, message: await removeVendorManager((await ctx.params).id) };
});
