// Loads the catalog and runs ranking + stack for a profile. Server-only.
import { adminClient } from "@/lib/supabase";
import { listTools } from "@/lib/catalog";
import { rankAll, type Profile, type OwnerLists, type ProblemResult } from "@/lib/rank";
import { toCard as card, type Card } from "@/lib/card";
import { buildStack, type Stack } from "@/lib/stack";
import type { Connection } from "@/lib/compat";
import type { Tool } from "@/lib/schema";

export async function loadCatalog(): Promise<{ tools: Tool[]; connections: Connection[] }> {
  const [tools, conn] = await Promise.all([
    listTools(),
    adminClient().from("tool_connections").select("tool_id, target_tool_id, target_software, method"),
  ]);
  if (conn.error) throw new Error(conn.error.message);
  return { tools: tools.filter((t) => t.status !== "pending"), connections: (conn.data ?? []) as Connection[] };
}

export type Recommendation = {
  profile: Profile;
  problems: (Omit<ProblemResult, "picks" | "ranked"> & { picks: Card[]; considered: number })[];
  stack: Omit<Stack, "steps"> & {
    steps: (Omit<Stack["steps"][number], "pick"> & { tool: Card })[];
  };
};

export function recommendFrom(tools: Tool[], connections: Connection[], profile: Profile, lists: OwnerLists): Recommendation {
  const results = rankAll(tools, profile, lists, connections);
  const stack = buildStack(results, profile, connections);
  return {
    profile,
    problems: results.map(({ picks, ranked, ...r }) => ({ ...r, picks: picks.map(card), considered: ranked.length })),
    stack: { ...stack, steps: stack.steps.map(({ pick, ...s }) => ({ ...s, tool: card(pick) })) },
  };
}

export async function recommend(profile: Profile, lists: OwnerLists): Promise<Recommendation> {
  const { tools, connections } = await loadCatalog();
  return recommendFrom(tools, connections, profile, lists);
}
