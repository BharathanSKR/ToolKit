// GET /api/admin/requests?status=pending&type=add_tool: the review queue.
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/http";
import { listRequests } from "@/lib/requests";

export const GET = handle(async (req) => {
  await requireRole(req, ["admin"]);
  const q = new URL(req.url).searchParams;
  const requests = await listRequests({ status: q.get("status") ?? "pending", type: q.get("type") ?? undefined });
  const counts: Record<string, number> = {};
  for (const r of requests) counts[r.type] = (counts[r.type] ?? 0) + 1;
  return { requests, counts };
});
