// Recommendation ranking. Deterministic, explainable, no AI: every point comes with a reason.
//   1. filters  : who is even eligible for this problem
//   2. score    : 6 parts (0–100), weights in config/ranking_weights.json
//   3. rules    : built-in first, labels, a lower-cost option in the top 3, limited-info flag
//   4. reasons  : ✓ / ~ / ⚠ lines built from the data
// Pure code: the caller loads tools, profile and lists.
import { rankingWeights as RW, budgets, businessTypes, problemCategories, integrations, labelFor } from "@/lib/config";
import { computeTrust, type Trust } from "@/lib/trust";
import { compatWithOwner, type CompatResult, type Connection } from "@/lib/compat";
import { isStale, type Tool, type SetupBy } from "@/lib/schema";

export type Profile = {
  business_type: string | null;
  team_size?: string | null;
  budget?: string | null;
  setup_by?: SetupBy | null;
  software: string[];
  problems: string[];
  /** What they typed for "Something else". With a real business_type, that type was our closest guess. */
  business_description?: string | null;
  /** false = the owner said working with their software doesn't matter: leave it out of the score. */
  match_software?: boolean;
};
export type OwnerLists = { using: string[]; stopped: string[]; shortlist: string[] };

export type PartId = "works_with" | "trust" | "fit" | "cost" | "ease" | "low_risk" | "outcomes";
export type Pick = {
  tool: Tool;
  score: number;
  parts: Record<PartId, number | null>;
  trust: Trust;
  compat: CompatResult;
  reasons: string[];
  badges: string[];
  flags: string[];
  monthly_cost: number | null;
};
export type ProblemResult = {
  category: string;
  label: string;
  picks: Pick[];
  /** Every eligible tool, ranked (picks are the first few, after the rules). Used by the stack builder. */
  ranked: Pick[];
  already_using: { id: string; name: string }[];
  none_found_reason: string | null;
};

const sw = (id: string) => labelFor(integrations, id);
const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export function budgetMax(budget: string | null | undefined): number | null {
  return budgets.find((b) => b.id === budget)?.max_usd ?? null;
}

/** Monthly price plus setup spread over a year. Null when the price is unknown. */
export function effectiveMonthly(t: Tool): number | null {
  if (t.price_monthly_min_usd === null) return null;
  return t.price_monthly_min_usd + (t.setup_cost_usd ?? 0) / RW.cost.setup_cost_months;
}

// ---------- the parts ----------
function fitPart(t: Tool, p: Profile): { score: number; reason: string | null } {
  if (!p.business_type || p.business_type === "all" || !t.business_types.includes(p.business_type)) return { score: RW.fit.all, reason: null };
  if (p.business_description) {
    // their type was our closest guess from what they typed: a close match, not an exact one
    const label = labelFor(businessTypes.map((b) => ({ id: b.id, label: b.short ?? b.label })), p.business_type).toLowerCase();
    return { score: RW.fit.closest, reason: `~ Made for ${label}, the closest match to “${p.business_description}”.` };
  }
  return { score: RW.fit.exact, reason: "✓ Made for businesses like yours." };
}

function costPart(t: Tool, max: number | null): { score: number; reasons: string[]; over: boolean } {
  const eff = effectiveMonthly(t);
  const setup = t.setup_cost_usd;
  const setupText = setup === null ? " Setup cost unknown." : setup > 0 ? ` Plus ${money(setup)} to set up.` : "";
  if (eff === null) {
    const r = t.pricing_model === "quote" ? "~ Price: you have to ask them." : "⚠ We couldn't find the price.";
    return { score: RW.cost.unknown_price, reasons: [r], over: false };
  }
  const min = t.price_monthly_min_usd!;
  const priceText = min === 0 ? "Free plan available." : `From ${money(min)}/month.`;
  if (max === null) return { score: 100, reasons: [`✓ ${priceText}${setupText}`], over: false };
  if (eff <= max) return { score: 100, reasons: [`✓ ${priceText} Fits your budget.${setupText}`], over: false };
  const zeroAt = max * RW.cost.zero_at_times_budget;
  const s = Math.max(0, Math.round(100 * (1 - (eff - max) / (zeroAt - max))));
  return { score: s, reasons: [`⚠ ${priceText} About ${money(Math.round(eff - max))}/month over your budget.${setupText}`], over: true };
}

function easePart(t: Tool, setupBy: SetupBy | null | undefined): { score: number; reason: string } {
  const table = RW.ease_by_setup[setupBy ?? "self"];
  const s = table[t.setup_difficulty];
  const mins = t.setup_minutes ?? t.setup_steps.reduce((a, st) => a + (st.est_minutes ?? 0), 0);
  const time = mins ? ` About ${mins >= 90 ? `${Math.round(mins / 60)} hours` : `${mins} minutes`} to set up.` : "";
  if (t.setup_difficulty === "easy") return { score: s, reason: `✓ Easy to set up yourself.${time}` };
  if (t.setup_difficulty === "medium") return { score: s, reason: `~ Takes some setup.${time}` };
  return {
    score: s,
    reason: setupBy === "help" ? `~ Needs someone to set it up, and you said you'd like help.${time}` : `⚠ You'll probably want help setting this up.${time}`,
  };
}

function lowRiskPart(t: Tool): { score: number; reason: string } {
  const terms = (t.commitment_terms ?? "").toLowerCase();
  const cancel = /cancel any ?time|no contract|month[- ]to[- ]month/.test(terms);
  const longContract = /12[- ]month|annual contract|yearly contract|year contract|contract required/.test(terms);
  const L = RW.low_risk;
  if (longContract) return { score: L.long_contract, reason: `⚠ ${t.commitment_terms}` };
  if (t.price_monthly_min_usd === 0) return { score: L.free_plan, reason: "✓ Free to start." };
  if (t.free_trial === "yes" && cancel) return { score: L.trial_and_cancel_anytime, reason: `✓ ${t.commitment_terms}` };
  if (t.free_trial === "yes") return { score: L.trial, reason: `✓ Free trial.${t.commitment_terms ? ` ${t.commitment_terms}` : ""}` };
  if (cancel) return { score: L.cancel_anytime, reason: `✓ ${t.commitment_terms}` };
  if (t.tool_kind === "built_in_feature") return { score: L.free_plan, reason: "✓ Nothing new to sign up for." };
  return { score: L.unknown, reason: "~ We couldn't find the contract terms. Ask before you sign up." };
}

// ---------- eligibility ----------
function eligible(t: Tool, problem: string, p: Profile, lists: OwnerLists, usingTools: Tool[]): boolean {
  return t.problem_categories.includes(problem) && eligibleForOwner(t, p, lists, usingTools);
}

/** Every rule except "covers this problem": published, fits their business, not used or stopped, add-ons only for their software. */
export function eligibleForOwner(t: Tool, p: Profile, lists: OwnerLists, usingTools: Tool[]): boolean {
  if (t.status === "pending") return false;
  if (p.business_type && !t.business_types.includes(p.business_type) && !t.business_types.includes("all")) return false;
  if (lists.stopped.includes(t.id) || lists.using.includes(t.id)) return false;
  if (t.tool_kind === "marketplace_addon" || t.tool_kind === "built_in_feature") {
    const host = t.host_platform;
    const ownsHost = !!host && (p.software.includes(host) || usingTools.some((u) => u.id === host));
    if (!ownsHost) return false;
  }
  return true;
}

export function scoreTool(t: Tool, p: Profile, usingTools: Tool[], connections: Connection[]): Pick {
  const trust = computeTrust(t);
  const ignoreSoftware = p.match_software === false;
  const compat: CompatResult = ignoreSoftware
    ? { level: "nothing_to_connect", score: 0, text: "Not part of the score, since you said it doesn't matter.", via: [] }
    : compatWithOwner(t, p.software, usingTools, connections);
  const fit = fitPart(t, p);
  const cost = costPart(t, budgetMax(p.budget));
  const ease = easePart(t, p.setup_by);
  const risk = lowRiskPart(t);

  const parts: Record<PartId, number | null> = {
    works_with: ignoreSoftware ? null : compat.score, trust: trust.score, fit: fit.score, cost: cost.score,
    ease: ease.score, low_risk: risk.score, outcomes: null,
  };
  let sum = 0;
  let wsum = 0;
  for (const [k, w] of Object.entries(RW.weights) as [PartId, number][]) {
    const v = parts[k];
    if (w > 0 && v !== null) {
      sum += v * w;
      wsum += w;
    }
  }

  const flags: string[] = [];
  if (cost.over) flags.push("over_budget");
  if (effectiveMonthly(t) === null) flags.push("price_unknown");
  if (t.setup_difficulty === "needs_help") flags.push("needs_help");
  if (trust.unverified) flags.push("unverified");
  if (trust.limited_info) flags.push("limited_info");
  if (isStale(t.last_verified)) flags.push("stale");

  const compatMark = compat.level === "direct" || compat.level === "nothing_to_connect" ? "✓" : compat.level === "hub" ? "✓" : compat.level === "none" ? "⚠" : "~";
  const reasons = [
    ...(ignoreSoftware ? [] : [`${compatMark} ${compat.text}`]),
    ...(fit.reason ? [fit.reason] : []),
    ...cost.reasons,
    risk.reason,
    ease.reason,
    trust.unverified ? `⚠ Unverified: proceed with caution. ${trust.unverified_reasons.join(" ")}` : `✓ Trust score ${trust.score}/100.`,
    ...trust.parts.find((x) => x.id === "privacy")!.reasons.filter((r) => r.includes("train its AI") && r.startsWith("⚠")),
    ...(trust.limited_info ? ["~ We have limited information on this tool so far."] : []),
    ...(flags.includes("stale") ? ["~ Price may be out of date."] : []),
  ];

  const badges: string[] = [];
  if (t.tool_kind === "built_in_feature" && t.host_platform && p.software.includes(t.host_platform))
    badges.push(`Already in your ${sw(t.host_platform)}. Just turn it on`);
  else if (t.tool_kind === "built_in_feature" && t.host_platform) badges.push(`Built into ${sw(t.host_platform)}`);
  if (t.tool_kind === "marketplace_addon" && t.host_platform)
    badges.push(p.software.includes(t.host_platform) ? `Add-on for your ${sw(t.host_platform)}` : `Add-on for ${sw(t.host_platform)}`);
  if (t.tool_kind === "general_assistant") badges.push("General AI assistant");

  return {
    tool: t,
    score: Math.round(sum / wsum),
    parts,
    trust,
    compat,
    reasons,
    badges,
    flags,
    monthly_cost: effectiveMonthly(t),
  };
}

export function rankProblem(
  problem: string,
  tools: Tool[],
  p: Profile,
  lists: OwnerLists,
  connections: Connection[] = [],
): ProblemResult {
  const usingTools = tools.filter((t) => lists.using.includes(t.id));
  const label = problemCategories.find((c) => c.id === problem)?.label ?? problem;
  const ranked = tools
    .filter((t) => eligible(t, problem, p, lists, usingTools))
    .map((t) => scoreTool(t, p, usingTools, connections))
    .sort((a, b) => b.score - a.score || (a.monthly_cost ?? 1e9) - (b.monthly_cost ?? 1e9));

  // shortlisted tools get a visible note (not a score change)
  for (const pk of ranked) if (lists.shortlist.includes(pk.tool.id)) pk.badges.push("On your shortlist");

  const n = RW.results_per_problem;
  let picks = ranked.slice(0, n);

  // Rule: built-in first: a built-in feature of the owner's software is always shown, at the top.
  const builtIn = ranked.find((x) => x.tool.tool_kind === "built_in_feature" && x.tool.host_platform && p.software.includes(x.tool.host_platform));
  if (builtIn) {
    picks = [builtIn, ...picks.filter((x) => x !== builtIn)].slice(0, n);
    builtIn.badges.unshift("Try this first: you already have it");
  }

  // Rule: if a decent cheaper option exists outside the picks, it takes the last slot.
  const priced = ranked.filter((x) => x.monthly_cost !== null && !x.trust.unverified);
  const cheapest = priced.sort((a, b) => a.monthly_cost! - b.monthly_cost!)[0];
  const best = picks[0];
  if (cheapest && best && !picks.includes(cheapest) && picks.length === n && best.score - cheapest.score <= RW.lowest_cost_within_points) {
    picks = [...picks.slice(0, n - 1), cheapest];
  }
  if (best && !best.badges.some((b) => b.startsWith("Try this first"))) best.badges.unshift("Best match");
  const cheapestInPicks = picks.filter((x) => x.monthly_cost !== null).sort((a, b) => a.monthly_cost! - b.monthly_cost!)[0];
  if (cheapestInPicks && picks.length > 1 && cheapestInPicks !== best) cheapestInPicks.badges.push("Lowest cost");

  const alreadyUsing = usingTools.filter((t) => t.problem_categories.includes(problem)).map((t) => ({ id: t.id, name: t.name }));
  return {
    category: problem,
    label,
    picks,
    ranked,
    already_using: alreadyUsing,
    none_found_reason: picks.length
      ? null
      : alreadyUsing.length
        ? `You already use ${alreadyUsing.map((t) => t.name).join(" and ")} for this.`
        : "We haven't checked a tool for this for your kind of business yet. Free help is available below.",
  };
}

export function rankAll(tools: Tool[], p: Profile, lists: OwnerLists, connections: Connection[] = []): ProblemResult[] {
  return p.problems.map((problem) => rankProblem(problem, tools, p, lists, connections));
}
