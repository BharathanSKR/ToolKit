// PUT /api/admin/tools/:id, edit (merge changes into the tool).   DELETE, remove it.
import { z } from "zod";
import { HttpError, requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { getTool, saveTool, deleteTool } from "@/lib/catalog";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handle(async (req, ctx: Ctx) => {
  await requireRole(req, ["admin"]);
  const { id } = await ctx.params;
  const current = await getTool(id);
  if (!current) throw new HttpError(404, "Tool not found.");
  const changes = await readBody(req, z.record(z.string(), z.unknown()));
  return { tool: await saveTool({ ...current, ...changes, id }, { source: current.source, vendorId: current.vendor_id }) };
});

export const DELETE = handle(async (req, ctx: Ctx) => {
  await requireRole(req, ["admin"]);
  await deleteTool((await ctx.params).id);
  return { ok: true };
});
