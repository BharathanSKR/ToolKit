// Stack builder: pick the best SET of tools for all the owner's problems, not the best tool per
// problem. One tool that covers three problems (one bill, one login, nothing to connect) can beat
// three separate "best" tools. Tries combinations of the top candidates and scores each set:
//   + average match score
//   - each extra paid tool (built-in features are free to add)
//   - pairs that NEED to share information (config/data_flows.json) but can't
//   - going over budget in total
// Then orders the set for setup with reasons built from the data (never the AI).
import { rankingWeights as RW, setupOrder, problemCategories, integrations, labelFor, dataFlows } from "@/lib/config";
import { compatBetween, type Connection, type CompatResult } from "@/lib/compat";
import { budgetMax, type Pick, type ProblemResult, type Profile } from "@/lib/rank";

export type StackStep = {
  order: number;
  pick: Pick;
  covers: string[];
  covers_labels: string[];
  tier: number;
  tier_label: string;
  minutes: number | null;
  reason: string;
};
export type StackConnection = {
  a: string;
  b: string;
  level: CompatResult["level"];
  text: string;
  /** Do these two need to share information (per config/data_flows.json)? */
  needed: boolean;
  why: string | null;
};
export type Stack = {
  steps: StackStep[];
  total_monthly: number;
  total_setup: number;
  total_minutes: number;
  unknown_prices: string[];
  over_budget_by: number | null;
  connections: StackConnection[];
  warnings: string[];
  score: number;
};

const S = RW.stack;
const sw = (id: string) => labelFor(integrations, id);
const shortLabel = (cat: string) => problemCategories.find((c) => c.id === cat)?.label ?? cat;
const tierOf = (cat: string) => setupOrder.find((t) => t.categories.includes(cat)) ?? { tier: 9, label: "Other", categories: [] };
const isBuiltIn = (p: Pick) => p.tool.tool_kind === "built_in_feature";

/** The information flow (if any) from a tool covering `fromCats` to one covering `toCats`. */
function flowBetween(fromCats: string[], toCats: string[]) {
  return dataFlows.find((f) => fromCats.includes(f.from) && toCats.includes(f.to)) ?? null;
}

type Pair = { a: Pick; b: Pick; c: CompatResult; flow: (typeof dataFlows)[number] | null; flowFrom: Pick | null };
type Combo = { byProblem: Map<string, Pick>; covers: Map<Pick, string[]>; tools: Pick[]; score: number; pairs: Pair[] };

function scoreCombo(byProblem: Map<string, Pick>, profile: Profile, connections: Connection[]): Combo {
  // Group by TOOL, not by pick: the same tool chosen for two tasks is one tool (one bill, one setup)
  // that covers both: each task's ranking has its own Pick object for it, so key by tool id.
  const rep = new Map<string, Pick>();
  const covers = new Map<Pick, string[]>();
  for (const [cat, pk] of byProblem) {
    const one = rep.get(pk.tool.id) ?? pk;
    rep.set(pk.tool.id, one);
    covers.set(one, [...(covers.get(one) ?? []), cat]);
  }
  const tools = [...covers.keys()];

  let score = [...byProblem.values()].reduce((a, p) => a + p.score, 0) / byProblem.size;
  score -= S.extra_tool_penalty * Math.max(0, tools.filter((t) => !isBuiltIn(t)).length - 1);

  const pairs: Pair[] = [];
  for (let i = 0; i < tools.length; i++)
    for (let j = i + 1; j < tools.length; j++) {
      const a = tools[i];
      const b = tools[j];
      const ab = flowBetween(covers.get(a)!, covers.get(b)!);
      const ba = flowBetween(covers.get(b)!, covers.get(a)!);
      const flow = ab ?? ba;
      const c = compatBetween(a.tool, b.tool, profile.software, connections);
      pairs.push({ a, b, c, flow, flowFrom: ab ? a : ba ? b : null });
      if (!flow) continue; // these two don't need to talk
      if (c.level === "none") score -= S.no_connection_penalty;
      if (c.level === "developer") score -= S.developer_only_penalty;
    }

  // Budget for the SET: each tool's own price is already in its score (cost part), and an unknown
  // price already scores as unknown there. So only penalize when every priced tool fits the budget
  // on its own but together they don't: never double-count, and never treat "unknown" as $0.
  const max = budgetMax(profile.budget);
  const priced = tools.filter((t) => t.monthly_cost !== null);
  const monthly = priced.reduce((a, t) => a + (t.monthly_cost as number), 0);
  const eachFits = max !== null && priced.every((t) => (t.monthly_cost as number) <= max);
  if (max && eachFits && monthly > max) score -= S.over_budget_penalty_per_10_percent * Math.ceil(((monthly - max) / max) * 10);

  return { byProblem, covers, tools, score, pairs };
}

export function buildStack(results: ProblemResult[], profile: Profile, connections: Connection[] = []): Stack {
  const needs = results.filter((r) => r.ranked.length > 0 && r.already_using.length === 0);
  const warnings: string[] = [];
  for (const r of results) {
    if (!r.already_using.length && !r.ranked.length) warnings.push(`We don't have a checked tool for "${shortLabel(r.category)}" yet.`);
  }
  if (!needs.length) {
    return { steps: [], total_monthly: 0, total_setup: 0, total_minutes: 0, unknown_prices: [], over_budget_by: null, connections: [], warnings, score: 0 };
  }

  // "Try this first": if the owner's own software already has a built-in feature for a task, the plan
  // uses it for that task: same rule as the task's list (no new bill, no new company, nothing to connect).
  const tryFirst = (r: ProblemResult) => r.picks.find((p) => p.badges.some((b) => b.startsWith("Try this first")));

  // candidates per problem, fewer if the search would get too big
  const open = needs.filter((r) => !tryFirst(r)).length;
  let k = S.candidates_per_problem;
  while (k > 1 && Math.pow(k, open) > S.max_combinations) k--;
  const lists = needs.map((r) => {
    const builtIn = tryFirst(r);
    return builtIn ? [builtIn] : r.ranked.slice(0, k);
  });

  let best: Combo | null = null;
  const idx = new Array(lists.length).fill(0);
  for (;;) {
    const byProblem = new Map<string, Pick>();
    lists.forEach((l, i) => byProblem.set(needs[i].category, l[idx[i]]));
    const c = scoreCombo(byProblem, profile, connections);
    if (!best || c.score > best.score) best = c;
    let i = 0;
    while (i < idx.length && ++idx[i] >= lists[i].length) idx[i++] = 0;
    if (i === idx.length) break;
  }
  const chosen = best!;
  const covers = chosen.covers;

  // order: built-in features first (free, minutes to turn on), then by tier,
  // then tools that others feed into before the tools that feed them
  const tierInfo = (pk: Pick) => covers.get(pk)!.map(tierOf).sort((a, b) => a.tier - b.tier)[0];
  const feedsInto = (pk: Pick) => chosen.pairs.filter((p) => p.flow && p.flowFrom && p.flowFrom !== pk && (p.a === pk || p.b === pk)).length;
  const ordered = [...chosen.tools].sort(
    (a, b) =>
      Number(isBuiltIn(b)) - Number(isBuiltIn(a)) ||
      tierInfo(a).tier - tierInfo(b).tier ||
      feedsInto(b) - feedsInto(a),
  );

  const steps: StackStep[] = ordered.map((pk, i) => {
    const t = pk.tool;
    const coverCats = covers.get(pk)!;
    // later tools that send information into this one and can actually connect
    const feeders = chosen.pairs
      .filter((p) => p.flow && p.flowFrom && p.flowFrom !== pk && (p.a === pk || p.b === pk))
      .filter((p) => ordered.indexOf(p.flowFrom!) > i && p.c.level !== "none");
    let reason: string;
    if (isBuiltIn(pk) && t.host_platform) reason = `Already in your ${sw(t.host_platform)}. Just turn it on; there's nothing new to pay for.`;
    else if (feeders.length) reason = `Do this first: ${feeders.map((f) => f.flow!.text).join("; ")}.`;
    else {
      const tier = tierInfo(pk).tier;
      const why = tier === 1 ? "it's the base the rest of your day runs on" : tier === 2 ? "it handles how customers reach you" : "it helps you grow once the basics run smoothly";
      reason = i === 0 ? `Start here: ${why}.` : tier === 3 ? `Then: ${why}.` : `Next: ${why}.`;
    }
    if (coverCats.length > 1) reason += ` One tool covers ${coverCats.length} of your problems.`;
    const mins = t.setup_minutes ?? (t.setup_steps.some((s) => s.est_minutes) ? t.setup_steps.reduce((a, s) => a + (s.est_minutes ?? 0), 0) : null);
    return {
      order: i + 1, pick: pk, covers: coverCats, covers_labels: coverCats.map(shortLabel),
      tier: tierInfo(pk).tier, tier_label: tierInfo(pk).label, minutes: mins, reason,
    };
  });

  // totals
  const unknown_prices = chosen.tools.filter((t) => t.tool.price_monthly_min_usd === null && !isBuiltIn(t)).map((t) => t.tool.name);
  const total_setup = chosen.tools.reduce((a, t) => a + (t.tool.setup_cost_usd ?? 0), 0);
  const total_monthly = chosen.tools.reduce((a, t) => a + (t.tool.price_monthly_min_usd ?? 0), 0);
  const total_minutes = steps.reduce((a, s) => a + (s.minutes ?? 0), 0);
  const max = budgetMax(profile.budget);
  const over_budget_by = max !== null && total_monthly > max ? Math.round(total_monthly - max) : null;

  // warnings: one line per issue, most important first
  if (over_budget_by) warnings.push(`This plan is about $${over_budget_by}/month over your budget. You could start with step 1 and add the rest later.`);
  for (const t of chosen.tools) if (t.trust.unverified) warnings.push(`${t.tool.name} is unverified, so proceed with caution.`);
  for (const n of unknown_prices) warnings.push(`We couldn't find ${n}'s price. Ask them before you sign up.`);
  const inBadPair = new Set(chosen.pairs.filter((p) => p.flow && p.c.level === "none").flatMap((p) => [p.a, p.b]));
  for (const t of chosen.tools) if (t.compat.level === "none" && !inBadPair.has(t)) warnings.push(`${t.tool.name}: ${t.compat.text}`);
  for (const p of chosen.pairs) {
    if (p.flow && p.c.level === "none")
      warnings.push(`${p.a.tool.name} and ${p.b.tool.name} don't connect, so you'd copy things over by hand (${p.flow.text}).`);
    if (p.flow && p.c.level === "developer")
      warnings.push(`${p.a.tool.name} and ${p.b.tool.name} can only be connected by someone technical (${p.flow.text}).`);
  }

  return {
    steps,
    total_monthly,
    total_setup,
    total_minutes,
    unknown_prices,
    over_budget_by,
    connections: chosen.pairs.map((p) => ({
      a: p.a.tool.id, b: p.b.tool.id, level: p.c.level, text: p.c.text, needed: Boolean(p.flow), why: p.flow?.text ?? null,
    })),
    warnings,
    score: Math.round(chosen.score),
  };
}
