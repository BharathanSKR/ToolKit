// POST /api/admin/discover: search for new tools. Returns candidates only (about 10 seconds);
// nothing is added until the admin presses "Add to Requests" (POST /api/admin/discover/add).
//   { q }                 search for anything
//   { offset }            the scheduled search at that position in config/discovery.json
//   { ..., queue: true }  old behavior: pre-fill and queue every new candidate (slow; used by scripts)
import { z } from "zod";
import { HttpError, requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { runDiscovery, configuredQueries } from "@/lib/discover";
import discovery from "@/config/discovery.json";

export const maxDuration = 300;

const Body = z.object({
  offset: z.number().int().min(0).optional(),
  q: z.string().trim().min(5, "Type at least a few words to search for.").max(300).optional(),
  queue: z.boolean().optional(),
});

export const POST = handle(async (req) => {
  await requireRole(req, ["admin"]);
  const body = await readBody(req, Body);
  if (!body.q && body.offset === undefined) throw new HttpError(400, "Type what to search for.");
  const queries = body.q
    ? [{ category: "custom", business_type: "custom", q: body.q }]
    : configuredQueries((body.offset ?? 0) % discovery.queries.length, 1);
  const events = await runDiscovery(queries, { dryRun: !body.queue });
  return { query: queries[0].q, events, queued: events.filter((e) => e.outcome === "queued").length };
});
