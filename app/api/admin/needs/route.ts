// GET /api/admin/needs?status=new: what owners asked for that we don't cover yet.
// PUT: { id, status: new | searched | covered | dismissed }
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { listNeeds, setNeedStatus } from "@/lib/needs";

export const GET = handle(async (req) => {
  await requireRole(req, ["admin"]);
  return { needs: await listNeeds(new URL(req.url).searchParams.get("status") ?? "new") };
});

export const PUT = handle(async (req) => {
  await requireRole(req, ["admin"]);
  const b = await readBody(req, z.object({ id: z.string().uuid(), status: z.enum(["new", "searched", "covered", "dismissed"]) }));
  await setNeedStatus(b.id, b.status);
  return { ok: true };
});
