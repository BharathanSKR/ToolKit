// Scheduled search for new tools (Vercel Cron, daily): runs ONE of the searches in
// config/discovery.json per day (so all of them run about once a month) and queues new tools for
// review: nothing is published without an admin.
// OFF unless CRON_ENABLED=true and CRON_SECRET are set (lib/cron.ts).
import { NextResponse } from "next/server";
import { cronGate } from "@/lib/cron";
import { runDiscovery, configuredQueries } from "@/lib/discover";
import discovery from "@/config/discovery.json";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const gate = cronGate(req);
  if (!gate.ok) return NextResponse.json(gate.body, { status: gate.status });
  const day = Math.floor(Date.now() / 86_400_000);
  const offset = day % discovery.queries.length;
  const events = await runDiscovery(configuredQueries(offset, 1));
  return NextResponse.json({ ran: "discover", query: discovery.queries[offset].q, queued: events.filter((e) => e.outcome === "queued").length });
}
