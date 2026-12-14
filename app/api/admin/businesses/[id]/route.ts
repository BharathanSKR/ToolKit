// GET /api/admin/businesses/:id (with tool lists + history)   PUT, edit.   DELETE, remove.
import { HttpError, requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { getBusiness, saveBusiness, deleteBusiness, businessTools, businessHistory } from "@/lib/business";
import { BusinessInput } from "@/lib/schema";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req, ctx: Ctx) => {
  await requireRole(req, ["admin"]);
  const b = await getBusiness((await ctx.params).id);
  if (!b) throw new HttpError(404, "Business not found.");
  return { business: b, tools: await businessTools(b.id), history: await businessHistory(b.id) };
});

export const PUT = handle(async (req, ctx: Ctx) => {
  await requireRole(req, ["admin"]);
  const { id } = await ctx.params;
  if (!(await getBusiness(id))) throw new HttpError(404, "Business not found.");
  return { business: await saveBusiness(await readBody(req, BusinessInput), { id }) };
});

export const DELETE = handle(async (req, ctx: Ctx) => {
  await requireRole(req, ["admin"]);
  await deleteBusiness((await ctx.params).id);
  return { ok: true };
});
