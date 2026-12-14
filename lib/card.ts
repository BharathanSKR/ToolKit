// What a tool card needs, built from a ranked Pick. Pure: used by the server (/api/recommend)
// and the browser (live preview while editing a tool).
import { scoreTool, type Pick, type Profile } from "@/lib/rank";
import { ToolSchema, type Tool } from "@/lib/schema";

export function toCard(p: Pick) {
  const t = p.tool;
  return {
    id: t.id,
    name: t.name,
    vendor: t.vendor.name,
    one_line_description: t.one_line_description,
    tool_kind: t.tool_kind,
    host_platform: t.host_platform,
    price_monthly_min_usd: t.price_monthly_min_usd,
    price_monthly_max_usd: t.price_monthly_max_usd,
    setup_cost_usd: t.setup_cost_usd,
    pricing_model: t.pricing_model,
    setup_difficulty: t.setup_difficulty,
    score: p.score,
    parts: p.parts,
    trust: { score: p.trust.score, unverified: p.trust.unverified, limited_info: p.trust.limited_info },
    works_with: { level: p.compat.level, text: p.compat.text },
    reasons: p.reasons,
    badges: p.badges,
    flags: p.flags,
  };
}
export type Card = ReturnType<typeof toCard>;

/** Fill in missing fields so a half-finished draft can still be scored. */
function normalize(draft: Record<string, unknown>): Tool {
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  const d = draft as Partial<Tool> & Record<string, unknown>;
  return {
    ...(d as Tool),
    id: String(d.id || "preview"),
    name: String(d.name || "Tool name"),
    one_line_description: String(d.one_line_description || "What it does for the owner."),
    vendor: { name: "", website_url: null, hq_country: null, founded_year: null, verification_source_url: null, ...(d.vendor ?? {}) },
    status: "published",
    business_types: arr(d.business_types),
    problem_categories: arr(d.problem_categories),
    integrations: arr(d.integrations),
    data_access: arr(d.data_access),
    connects_via: arr(d.connects_via),
    pricing_plans: arr(d.pricing_plans),
    setup_steps: arr(d.setup_steps),
    prerequisites: arr(d.prerequisites),
    support_channels: arr(d.support_channels),
    languages: arr(d.languages),
    checked: arr(d.checked),
    tool_kind: (d.tool_kind as Tool["tool_kind"]) || "standalone",
    setup_difficulty: (d.setup_difficulty as Tool["setup_difficulty"]) || "medium",
    pricing_model: (d.pricing_model as Tool["pricing_model"]) || "unknown",
    free_trial: (d.free_trial as Tool["free_trial"]) || "unknown",
    trains_on_customer_data: (d.trains_on_customer_data as Tool["trains_on_customer_data"]) || "unknown",
    security_certification: (d.security_certification as Tool["security_certification"]) || "unknown",
    last_verified: (d.last_verified as string) || new Date().toISOString().slice(0, 10),
  } as Tool;
}

/** Score a draft the way an owner who fits it would see it (their type, their first problem, the host software). */
export function previewPick(draft: Record<string, unknown>): Pick {
  const t = normalize(draft);
  const profile: Profile = {
    business_type: t.business_types.find((b) => b !== "all") ?? null,
    budget: "not_sure",
    setup_by: "self",
    // an owner who already uses the software this tool works with
    software: [...new Set([...(t.host_platform ? [t.host_platform] : []), ...t.integrations.slice(0, 2)])],
    problems: t.problem_categories.slice(0, 1),
  };
  return scoreTool(t, profile, [], []);
}

/** Client-side check before saving: { "field.path": "message" } using the same rules as the server. */
export function validateTool(draft: Record<string, unknown>): string[] {
  const r = ToolSchema.safeParse(draft);
  if (r.success) return [];
  return r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
}
