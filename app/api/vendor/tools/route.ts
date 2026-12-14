// POST /api/vendor/tools: submit a new tool: { url, pasted_text? } (we pre-fill it) or { tool }.
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { proposeNewTool } from "@/lib/vendorPortal";

export const maxDuration = 60;

const Body = z.object({
  url: z.string().url().optional(),
  pasted_text: z.string().max(60000).optional(),
  tool: z.record(z.string(), z.unknown()).optional(),
});

export const POST = handle(async (req) => {
  const caller = await requireRole(req, ["vendor", "admin"]);
  return proposeNewTool(caller, await readBody(req, Body));
});
