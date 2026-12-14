// POST /api/me/tools: put a tool on my shortlist / using / stopped list, or remove it (list: null).
import { z } from "zod";
import { HttpError, getCaller } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { getBusinessByOwner, setToolList, businessTools } from "@/lib/business";
import { ToolList } from "@/lib/schema";

const Body = z.object({ tool_id: z.string().min(1), list: ToolList.nullable(), note: z.string().max(1000).nullable().optional() });

export const POST = handle(async (req) => {
  const caller = await getCaller(req);
  if (!caller) throw new HttpError(401, "Please sign in first.");
  const body = await readBody(req, Body);
  const business = await getBusinessByOwner(caller.userId);
  if (!business) throw new HttpError(400, "Tell us about your business first.");
  await setToolList(business.id, body.tool_id, body.list, body.note);
  return { tools: await businessTools(business.id) };
});
