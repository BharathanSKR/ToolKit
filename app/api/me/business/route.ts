// PUT /api/me/business: create or update my business profile (any signed-in user, incl. anonymous).
import { HttpError, getCaller } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { saveBusiness } from "@/lib/business";
import { BusinessInput } from "@/lib/schema";

export const PUT = handle(async (req) => {
  const caller = await getCaller(req);
  if (!caller) throw new HttpError(401, "Please sign in first.");
  const input = await readBody(req, BusinessInput);
  return { business: await saveBusiness(input, { ownerUserId: caller.userId, source: "self" }) };
});
