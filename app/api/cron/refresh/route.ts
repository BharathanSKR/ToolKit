// Scheduled re-check (Vercel Cron, daily): re-read the oldest tools that are due (90 days, see
// config/discovery.json). Unchanged → marked checked today; changes → update requests for review.
// OFF unless CRON_ENABLED=true and CRON_SECRET are set (lib/cron.ts).
import { NextResponse } from "next/server";
import { cronGate } from "@/lib/cron";
import { runRefreshJob } from "@/lib/refresh";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const gate = cronGate(req);
  if (!gate.ok) return NextResponse.json(gate.body, { status: gate.status });
  const results = await runRefreshJob({ limit: 3 }); // a few per day keeps each run short and cheap
  return NextResponse.json({ ran: "refresh", checked: results.length, results: results.map((r) => ({ tool: r.tool_id, status: r.status })) });
}
