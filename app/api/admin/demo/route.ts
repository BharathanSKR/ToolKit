// Demo controls (admin only): set up the system's circumstances for a demo.
//   GET                                   -> counts
//   POST { action: "wipe", confirm: "DELETE" }  -> remove all tools, vendors, requests
//   POST { action: "clear_accounts", confirm: "DELETE" } -> remove all businesses, owner asks and every non-admin account
//   POST { action: "seed" }               -> import data/tools.csv
//   POST { action: "discover", offset? }  -> run one scheduled discovery search
//   POST { action: "refresh", limit? }    -> run the re-check job on the oldest-checked tools
import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { HttpError, assertCanReset, requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { adminClient } from "@/lib/supabase";
import { importToolsCsv, wipeCatalog } from "@/lib/importTools";
import { runDiscovery, configuredQueries } from "@/lib/discover";
import { runRefreshJob } from "@/lib/refresh";
import { clearNonAdminAccounts } from "@/lib/accounts";
import discovery from "@/config/discovery.json";

export const maxDuration = 300;

export const GET = handle(async (req) => {
  await requireRole(req, ["admin"]);
  const db = adminClient();
  const count = async (t: string, f?: [string, string]) => {
    let q = db.from(t).select("*", { count: "exact", head: true });
    if (f) q = q.eq(f[0], f[1]);
    return (await q).count ?? 0;
  };
  return {
    tools: await count("tools"),
    vendors: await count("vendors"),
    pending_requests: await count("review_requests", ["status", "pending"]),
    businesses: await count("businesses"),
    owner_asks: await count("unmet_needs", ["status", "new"]),
    discovery_queries: discovery.queries.length,
  };
});

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("wipe"), confirm: z.string() }),
  z.object({ action: z.literal("clear_accounts"), confirm: z.string() }),
  z.object({ action: z.literal("seed") }),
  z.object({ action: z.literal("discover"), offset: z.number().int().min(0).optional() }),
  z.object({ action: z.literal("refresh"), limit: z.number().int().min(1).max(5).optional() }),
]);

export const POST = handle(async (req) => {
  const caller = await requireRole(req, ["admin"]);
  const b = await readBody(req, Body);
  switch (b.action) {
    case "wipe": {
      assertCanReset(caller);
      if (b.confirm !== "DELETE") throw new HttpError(400, 'Type DELETE to confirm.');
      const before = await wipeCatalog();
      return { message: `Removed ${before.tools} tools, ${before.vendors} companies and ${before.requests} requests.` };
    }
    case "clear_accounts": {
      assertCanReset(caller);
      if (b.confirm !== "DELETE") throw new HttpError(400, 'Type DELETE to confirm.');
      const r = await clearNonAdminAccounts(caller.userId);
      return { message: `Removed ${r.businesses} business${r.businesses === 1 ? "" : "es"}, ${r.accounts} account${r.accounts === 1 ? "" : "s"} and ${r.owner_asks} owner ask${r.owner_asks === 1 ? "" : "s"}. Admin accounts were kept.` };
    }
    case "seed": {
      const text = readFileSync(path.join(process.cwd(), "data", "tools.csv"), "utf8");
      const r = await importToolsCsv(text);
      return {
        message: `Loaded ${r.saved} tools from tools.csv${r.rejected.length ? ` (${r.rejected.length} rows rejected)` : ""}.`,
        rejected: r.rejected,
        notes: r.notes,
      };
    }
    case "discover": {
      const offset = (b.offset ?? 0) % discovery.queries.length;
      const events = await runDiscovery(configuredQueries(offset, 1));
      const queued = events.filter((e) => e.outcome === "queued").length;
      return { message: `Searched "${discovery.queries[offset].q}": ${queued} new tool${queued === 1 ? "" : "s"} sent to Requests.`, events, next_offset: offset + 1 };
    }
    case "refresh": {
      const results = await runRefreshJob({ limit: b.limit ?? 2, force: true });
      const changed = results.filter((r) => r.status === "queued").length;
      return { message: `Re-checked ${results.length} tool${results.length === 1 ? "" : "s"}: ${changed} with changes sent to Requests.`, results };
    }
  }
});
