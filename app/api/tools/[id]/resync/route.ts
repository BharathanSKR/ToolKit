// POST /api/tools/:id/resync: re-read the tool's website and propose updates (same as the scheduled job).
// Admins: any tool. Vendors: their own company's tools. Changes go to Requests with a diff.
import { HttpError, requireRole } from "@/lib/auth";
import { handle } from "@/lib/http";
import { getTool, vendorOwnedBy } from "@/lib/catalog";
import { refreshTool } from "@/lib/refresh";

export const maxDuration = 60;
type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req, ctx: Ctx) => {
  const caller = await requireRole(req, ["admin", "vendor"]);
  const { id } = await ctx.params;
  if (caller.role === "vendor") {
    const [tool, mine] = await Promise.all([getTool(id), vendorOwnedBy(caller.userId)]);
    if (!tool || !mine || tool.vendor_id !== mine.id) throw new HttpError(403, "You can only resync your own company's tools.");
  }
  return refreshTool(id, { origin: caller.role === "vendor" ? "vendor" : "refresh", submittedBy: caller.userId });
});
