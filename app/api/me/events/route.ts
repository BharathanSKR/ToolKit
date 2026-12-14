// POST /api/me/events: record a history event that isn't a list change (viewed, clicked_try, requested_help).
import { z } from "zod";
import { HttpError, getCaller } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { getBusinessByOwner, logEvent } from "@/lib/business";

const Body = z.object({
  tool_id: z.string().min(1),
  event: z.enum(["viewed", "clicked_try", "requested_help"]),
  detail: z.record(z.string(), z.unknown()).optional(),
});

export const POST = handle(async (req) => {
  const caller = await getCaller(req);
  if (!caller) throw new HttpError(401, "Please sign in first.");
  const body = await readBody(req, Body);
  const business = await getBusinessByOwner(caller.userId);
  if (!business) return { ok: true, recorded: false }; // no profile yet: nothing to attach history to
  await logEvent(business.id, body.tool_id, body.event, body.detail ?? {});
  return { ok: true, recorded: true };
});
