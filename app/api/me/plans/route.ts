// GET  /api/me/plans: my saved plans (newest first)
// POST /api/me/plans: { profile } save a plan for these answers: adds its tools to Saved + a plan reminder
import { z } from "zod";
import { HttpError, getCaller } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { listPlans, savePlan } from "@/lib/plans";
import { SearchProfile } from "@/lib/schema";

export const GET = handle(async (req) => {
  const caller = await getCaller(req);
  if (!caller) throw new HttpError(401, "Please sign in first.");
  return { plans: await listPlans(caller.userId) };
});

export const POST = handle(async (req) => {
  const caller = await getCaller(req);
  if (!caller) throw new HttpError(401, "Please sign in first.");
  const body = await readBody(req, z.object({ profile: SearchProfile }));
  return { plan: await savePlan(caller.userId, body.profile, caller.isAnonymous) };
});
