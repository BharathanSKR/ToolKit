// Turns one spreadsheet row (all strings) into a validated Tool.
// Format rules are documented in DATA_GUIDE.md: keep the two in sync.
import { ToolSchema, type Tool } from "@/lib/schema";

export type ParseResult =
  | { ok: true; tool: Tool; warnings: string[] }
  | { ok: false; errors: string[]; warnings: string[] };

const isUnknown = (v: string | undefined) => !v || v.trim() === "" || v.trim().toLowerCase() === "unknown";

/** Blank or "unknown" -> null. */
const text = (v: string | undefined): string | null => (isUnknown(v) ? null : v!.trim());

/** Blank or "unknown" -> null; otherwise must be a number ("$29" and "1,200" are tolerated). */
function number(v: string | undefined, col: string, errors: string[]): number | null {
  if (isUnknown(v)) return null;
  const n = Number(v!.replace(/[$,\s]/g, ""));
  if (Number.isNaN(n)) {
    errors.push(`${col}: "${v}" is not a number`);
    return null;
  }
  return n;
}

/** "a|b|c" -> ["a","b","c"], lower-cased. Blank -> []. */
const list = (v: string | undefined): string[] =>
  !v || v.trim() === "" ? [] : v.split("|").map((s) => s.trim().toLowerCase()).filter(Boolean);

/** "a|b" keeping case (for free-text lists like prerequisites). */
const textList = (v: string | undefined): string[] =>
  isUnknown(v) ? [] : v!.split("|").map((s) => s.trim()).filter(Boolean);

/** Enum-like single value: lower-cased, blank -> fallback. */
const enumVal = (v: string | undefined, fallback: string): string =>
  !v || v.trim() === "" ? fallback : v.trim().toLowerCase();

/** "Sign up ~5|Connect calendar ~10|Record greeting" -> steps with optional minutes. */
export function parseSetupSteps(v: string | undefined) {
  return textList(v).map((s) => {
    const m = s.match(/^(.*?)\s*~\s*(\d+)\s*$/);
    return m ? { text: m[1].trim(), est_minutes: Number(m[2]) } : { text: s, est_minutes: null };
  });
}

/** "Core:39|Connect:119|Enterprise:quote" -> plans. Price after the LAST colon. */
export function parsePricingPlans(v: string | undefined, errors: string[]) {
  return textList(v).map((s) => {
    const idx = s.lastIndexOf(":");
    if (idx === -1) return { name: s, price_monthly_usd: null };
    const name = s.slice(0, idx).trim();
    const raw = s.slice(idx + 1).trim();
    const price = isUnknown(raw) || raw.toLowerCase() === "quote" ? null : Number(raw.replace(/[$,]/g, ""));
    if (price !== null && Number.isNaN(price)) {
      errors.push(`pricing_plans: "${s}": price must be a number, "quote" or "unknown"`);
      return { name, price_monthly_usd: null };
    }
    return { name, price_monthly_usd: price };
  });
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function parseToolRow(r: Record<string, string>): ParseResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const name = text(r.tool_name);
  if (!name) return { ok: false, errors: ["tool_name is required"], warnings };

  let toolKind = enumVal(r.tool_kind, "");
  if (!toolKind) {
    toolKind = "standalone";
    warnings.push("tool_kind blank; assumed standalone");
  }

  let dataAccess = list(r.data_access);
  if (dataAccess.length === 0) {
    dataAccess = ["unknown"];
    warnings.push("data_access blank; recorded as unknown");
  }

  const candidate = {
    id: text(r.id) ?? slugify(name),
    name,
    vendor: {
      name: text(r.vendor_name) ?? "",
      website_url: text(r.vendor_website_url) ?? text(r.website_url),
      hq_country: text(r.vendor_hq_country),
      founded_year: number(r.vendor_founded_year, "vendor_founded_year", errors),
      verification_source_url: text(r.vendor_verification_source_url),
    },
    website_url: text(r.website_url),
    one_line_description: text(r.one_line_description) ?? "",
    status: "published" as const,

    business_types: list(r.business_types),
    problem_categories: list(r.problem_categories),
    integrations: list(r.integrations),
    tool_kind: toolKind,
    host_platform: text(r.host_platform)?.toLowerCase() ?? null,
    marketplace_listing_url: text(r.marketplace_listing_url),
    data_access: dataAccess,
    connects_via: list(r.connects_via),
    checked: list(r.checked),

    pricing_model: enumVal(r.pricing_model, "unknown"),
    price_monthly_min_usd: number(r.price_monthly_min_usd, "price_monthly_min_usd", errors),
    price_monthly_max_usd: number(r.price_monthly_max_usd, "price_monthly_max_usd", errors),
    setup_cost_usd: number(r.setup_cost_usd, "setup_cost_usd", errors),
    free_trial: enumVal(r.free_trial, "unknown"),
    pricing_source_url: text(r.pricing_source_url),
    pricing_plans: parsePricingPlans(r.pricing_plans, errors),

    setup_difficulty: enumVal(r.setup_difficulty, ""),
    setup_minutes: number(r.setup_minutes, "setup_minutes", errors),
    setup_steps: parseSetupSteps(r.setup_steps),
    prerequisites: textList(r.prerequisites),
    setup_guide_url: text(r.setup_guide_url),
    trial_or_signup_url: text(r.trial_or_signup_url),
    demo_booking_url: text(r.demo_booking_url),
    commitment_terms: text(r.commitment_terms),

    privacy_policy_url: text(r.privacy_policy_url),
    trains_on_customer_data: enumVal(r.trains_on_customer_data, "unknown"),
    // several certs ("soc2|iso27001") earn the same trust points: keep the first, note the rest
    security_certification: list(r.security_certification)[0] ?? "unknown",
    support_channels: list(r.support_channels),
    review_rating: number(r.review_rating, "review_rating", errors),
    review_count: number(r.review_count, "review_count", errors),
    review_source_url: text(r.review_source_url),

    languages: list(r.languages).length ? list(r.languages) : ["en"],
    last_verified: text(r.verified_date),
    verified_by: text(r.verified_by),
    notes: text(r.notes),
  };

  // ---- cross-field rules ----
  if (!candidate.vendor.name) errors.push("vendor_name is required");
  if (candidate.last_verified && !/^\d{4}-\d{2}-\d{2}$/.test(candidate.last_verified))
    errors.push(`verified_date: "${candidate.last_verified}" must be YYYY-MM-DD`);
  if (!candidate.last_verified) warnings.push("verified_date blank; tool will show as out of date");

  if ((toolKind === "marketplace_addon" || toolKind === "built_in_feature") && !candidate.host_platform)
    errors.push(`host_platform is required when tool_kind is ${toolKind}`);
  if (toolKind === "marketplace_addon" && !candidate.marketplace_listing_url)
    warnings.push("marketplace add-on without marketplace_listing_url; no app-store trust bonus");
  if (candidate.price_monthly_min_usd !== null && candidate.price_monthly_min_usd > 0 && !candidate.pricing_source_url)
    warnings.push("price given without pricing_source_url");
  if (candidate.review_rating !== null && !candidate.review_source_url)
    warnings.push("review_rating given without review_source_url");
  if (!candidate.trial_or_signup_url && !candidate.demo_booking_url && !candidate.setup_guide_url && toolKind !== "built_in_feature")
    warnings.push("no way to get started (signup, demo, or setup guide link)");

  const parsed = ToolSchema.safeParse(candidate);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const path = issue.path.join(".");
      const got = issue.path.reduce<unknown>(
        (o, k) => (o && typeof o === "object" ? (o as Record<string | number, unknown>)[k as string] : undefined),
        candidate,
      );
      errors.push(`${path}: ${issue.message}${got !== undefined ? ` (got "${String(got)}")` : ""}`);
    }
  }

  if (errors.length || !parsed.success) return { ok: false, errors, warnings };
  return { ok: true, tool: parsed.data, warnings };
}
