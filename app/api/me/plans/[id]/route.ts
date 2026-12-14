// DELETE /api/me/plans/:id: delete one of my saved plans
import { HttpError, getCaller } from "@/lib/auth";
import { handle } from "@/lib/http";
import { deletePlan } from "@/lib/plans";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = handle(async (req, ctx: Ctx) => {
  const caller = await getCaller(req);
  if (!caller) throw new HttpError(401, "Please sign in first.");
  await deletePlan(caller.userId, (await ctx.params).id);
  return { ok: true };
});
