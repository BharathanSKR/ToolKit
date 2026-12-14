// GET /api/admin/requests/:id: one request.
// POST: { action: "approve" | "reject", payload?: edited draft, note? }
import { z } from "zod";
import { HttpError, requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { getRequest, reviewRequest } from "@/lib/requests";

type Ctx = { params: Promise<{ id: string }> };

const Body = z.object({
  action: z.enum(["approve", "reject"]),
  payload: z.record(z.string(), z.unknown()).optional(),
  note: z.string().max(2000).nullable().optional(),
});

export const GET = handle(async (req, ctx: Ctx) => {
  await requireRole(req, ["admin"]);
  const r = await getRequest((await ctx.params).id);
  if (!r) throw new HttpError(404, "Request not found.");
  return { request: r };
});

export const POST = handle(async (req, ctx: Ctx) => {
  const admin = await requireRole(req, ["admin"]);
  const body = await readBody(req, Body);
  return reviewRequest((await ctx.params).id, admin, body.action, { payload: body.payload, note: body.note });
});
