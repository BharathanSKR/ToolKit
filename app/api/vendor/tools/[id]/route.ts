// PUT    /api/vendor/tools/:id: propose changes to one of my tools (reviewed by an admin).
// DELETE /api/vendor/tools/:id: ask to remove one of my tools (reviewed by an admin). Body: { reason? }
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { proposeOwnToolUpdate, proposeRemoveTool } from "@/lib/vendorPortal";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handle(async (req, ctx: Ctx) => {
  const caller = await requireRole(req, ["vendor", "admin"]);
  const { id } = await ctx.params;
  return proposeOwnToolUpdate(caller, id, await readBody(req, z.record(z.string(), z.unknown())));
});

export const DELETE = handle(async (req, ctx: Ctx) => {
  const caller = await requireRole(req, ["vendor", "admin"]);
  const { id } = await ctx.params;
  let reason: string | null = null;
  try {
    reason = z.object({ reason: z.string().max(1000).nullable().optional() }).parse(await req.json()).reason ?? null;
  } catch {
    /* no body is fine */
  }
  return proposeRemoveTool(caller, id, reason);
});
