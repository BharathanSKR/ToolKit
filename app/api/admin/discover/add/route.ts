// POST /api/admin/discover/add: pre-fill ONE search candidate from its website and add it to Requests.
import { z } from "zod";
import { HttpError, requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { queueCandidate } from "@/lib/discover";

export const maxDuration = 60;

const Body = z.object({
  name: z.string().min(1).max(200),
  url: z.string().url(),
  why: z.string().max(1000).nullable().optional(),
  query: z.string().max(300).nullable().optional(),
  source: z.object({ url: z.string(), title: z.string() }).nullable().optional(),
});

export const POST = handle(async (req) => {
  const admin = await requireRole(req, ["admin"]);
  const b = await readBody(req, Body);
  const r = await queueCandidate(b, { submittedBy: admin.userId });
  if (r.status === "failed") throw new HttpError(422, r.message);
  return r;
});
