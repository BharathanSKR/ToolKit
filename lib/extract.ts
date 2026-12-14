// Vendor page -> draft tool, for admin review.
//   1. Code fetches the page and finds the pricing / privacy / integrations / terms pages.
//   2. The model reads ONLY that text and fills the tool fields as JSON.
//   3. Code checks the answer: values outside our lists are dropped, prices must appear in the
//      text, URLs must be links we actually saw. Every correction goes into `notes` for the admin.
// Nothing here publishes anything: the result is a draft for tool_submissions.
import { z } from "zod";
import discovery from "@/config/discovery.json";
import { chatJSON } from "@/lib/llm";
import { fetchPage, rootDomain, type Page } from "@/lib/fetchPage";
import { slugify } from "@/lib/parseToolRow";
import { problemCategories, businessTypes, integrations as integrationList, ids } from "@/lib/config";
import {
  BusinessType, ProblemCategory, Integration, ToolKind, DataAccess, PricingModel, YesNoUnknown,
  SetupDifficulty, TrainsOnData, SecurityCert, SupportChannel, Language, ConnectsVia, ToolSchema, type Tool,
} from "@/lib/schema";

// ---------- what we ask the model for ----------
const n = z.number().nullable();
const s = z.string().nullable();
export const ExtractionSchema = z.object({
  name: z.string(),
  vendor_name: z.string(),
  vendor_hq_country: s,
  vendor_founded_year: n,
  one_line_description: z.string(),
  problem_categories: z.array(ProblemCategory),
  business_types: z.array(BusinessType),
  integrations: z.array(Integration),
  tool_kind: ToolKind,
  host_platform: Integration.nullable(),
  marketplace_listing_url: s,
  data_access: z.array(DataAccess),
  connects_via: z.array(ConnectsVia),
  pricing_model: PricingModel,
  price_monthly_min_usd: n,
  price_monthly_max_usd: n,
  setup_cost_usd: n,
  free_trial: YesNoUnknown,
  pricing_source_url: s,
  pricing_plans: z.array(z.object({ name: z.string(), price_monthly_usd: n })),
  setup_difficulty: SetupDifficulty,
  setup_minutes: n,
  setup_steps: z.array(z.object({ text: z.string(), est_minutes: n })),
  prerequisites: z.array(z.string()),
  setup_guide_url: s,
  trial_or_signup_url: s,
  demo_booking_url: s,
  commitment_terms: s,
  privacy_policy_url: s,
  trains_on_customer_data: TrainsOnData,
  security_certification: SecurityCert,
  support_channels: z.array(SupportChannel),
  review_rating: n,
  review_count: n,
  review_source_url: s,
  languages: z.array(Language),
});

const SYSTEM = `You fill in a database record about one software product for a directory that helps non-technical small business owners (cafés, barbers, HVAC companies, farms) find AI tools.

You are given the text of a few pages from the vendor's own website. Rules:
- Use ONLY information written in these pages. Never use outside knowledge. Never guess.
- If something is not stated, use null, "unknown", or an empty list.
- Prices are US dollars per month. Copy numbers exactly as written on the page. If the cheapest plan is only shown as a yearly total, leave monthly prices null.
- price_monthly_min_usd: cheapest plan on a monthly, no-commitment basis (0 only if there is a free plan).
- URLs must be copied exactly from the PAGE or LINKS sections. pricing_source_url is the page where you read the prices.
- one_line_description: what it does FOR THE OWNER in plain words, 20 words or fewer, no jargon (no "AI-powered", "platform", "solution", "leverage", "workflow"). No em dashes.
- problem_categories: only the 1-3 problems the product MAINLY solves, not every feature it mentions.
- business_types / integrations / data_access: only values from the allowed lists, only when the pages support it. integrations = software the product says it connects with directly.
- connects_via: "zapier" or "make" if the pages say it connects through them; "api" if it offers an open API for developers; "mcp" if it offers an MCP server for AI assistants; "webhooks" if it offers webhooks.
- tool_kind: "standalone" for its own product; "marketplace_addon" if it is installed from inside another product's app store (set host_platform); "built_in_feature" if it is a feature inside a bigger product (set host_platform); "general_assistant" for general chatbots like ChatGPT.
- trains_on_customer_data: "no" only if the pages clearly say customer data is not used to train AI; "opt_out" if it is used but can be turned off; "yes" if it is used; otherwise "unknown".
- setup_steps: 3-5 short steps an owner would follow, only if the pages describe setup. est_minutes only if stated.
- setup_difficulty: "easy" if the pages say setup takes minutes or is self-serve, "needs_help" if it requires an onboarding call or technician, otherwise "medium".
- commitment_terms: 15 words or fewer about trial, card requirement, contract and cancellation, exactly as the pages state, else null.
- review_rating/review_count only if a rating with its source is shown on the page.`;

/** Owner-facing text the model wrote: no em dashes (they read as machine-written). */
const plain = (t: string) => t.replace(/\s*—\s*/g, ", ").replace(/\s+/g, " ").trim();

export type ExtractResult =
  | { ok: true; draft: Tool; notes: string[]; pages: string[]; model: string }
  | { ok: false; error: string; pages: string[] };

// ---------- page selection (plain code) ----------
const PAGE_KINDS: { kind: string; re: RegExp }[] = [
  { kind: "pricing", re: /pric|plans/i },
  { kind: "privacy", re: /privacy/i },
  { kind: "integrations", re: /integrat|app-?market|connect/i },
  { kind: "terms", re: /terms|legal/i },
  { kind: "security", re: /security|trust/i },
  { kind: "about", re: /about|company/i },
];

function pickPages(home: Page, max: number): string[] {
  const domain = rootDomain(home.url);
  const sameSite = home.links.filter((l) => rootDomain(l.url) === domain);
  const picked: string[] = [];
  for (const { re } of PAGE_KINDS) {
    if (picked.length >= max) break;
    const hit = sameSite.find((l) => (re.test(new URL(l.url).pathname) || re.test(l.text)) && !picked.includes(l.url) && l.url !== home.url);
    if (hit) picked.push(hit.url);
  }
  return picked;
}

// ---------- checks on the model's answer (plain code) ----------
const normUrl = (u: string) => {
  try {
    const x = new URL(u);
    return (x.origin + x.pathname).replace(/\/$/, "").toLowerCase();
  } catch {
    return u.toLowerCase();
  }
};

function numberAppears(value: number, text: string): boolean {
  if (value === 0) return /\bfree\b|\$0\b/i.test(text);
  const variants = new Set<string>([
    String(value),
    value.toFixed(2),
    value.toLocaleString("en-US"),
    value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  ]);
  for (const v of variants) {
    const esc = v.replace(/[.,]/g, (c) => "\\" + c);
    if (new RegExp(`(?<![\\d.,])${esc}(?![\\d])`).test(text)) return true;
  }
  return false;
}

function keepAllowed(values: unknown, allowed: string[], field: string, notes: string[]): string[] {
  if (!Array.isArray(values)) return [];
  const out: string[] = [];
  for (const v of values) {
    const val = String(v).toLowerCase();
    if (allowed.includes(val)) out.push(val);
    else notes.push(`${field}: removed "${v}" (not in our list)`);
  }
  return [...new Set(out)];
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T, field: string, notes: string[]): T {
  const v = String(value ?? "").toLowerCase() as T;
  if (allowed.includes(v)) return v;
  if (value !== null && value !== undefined && value !== "") notes.push(`${field}: "${value}" not allowed, set to ${fallback}`);
  return fallback;
}

/** lookingFor: what the admin searched for when this tool was found. The description should say
 *  whether the product does that, but only if its own pages show it. */
export async function extractTool(url: string, opts: { pastedText?: string; lookingFor?: string | null } = {}): Promise<ExtractResult> {
  const maxChars = discovery.max_chars_per_page;
  const pages: Page[] = [];
  const fetchErrors: string[] = [];

  if (opts.pastedText) {
    // Fallback when a vendor blocks automated fetches: the admin pastes the page text.
    pages.push({ url, text: opts.pastedText.slice(0, maxChars * 3), links: [] });
  } else {
    try {
      const home = await fetchPage(url, maxChars);
      pages.push(home);
      for (const u of pickPages(home, discovery.pages_per_vendor)) {
        try {
          pages.push(await fetchPage(u, maxChars));
        } catch (e) {
          fetchErrors.push(`${u}: ${e instanceof Error ? e.message : e}`);
        }
      }
    } catch (e) {
      return {
        ok: false,
        error: `Couldn't open ${url} (${e instanceof Error ? e.message : e}). The site may block automated visits. Paste the page text instead.`,
        pages: [],
      };
    }
  }

  const allText = pages.map((p) => p.text).join("\n");
  const seenUrls = new Set<string>([url, ...pages.map((p) => p.url), ...pages.flatMap((p) => p.links.map((l) => l.url))].map(normUrl));

  const userMsg = [
    `Allowed problem_categories: ${ids(problemCategories).join(", ")}`,
    `Allowed business_types: ${ids(businessTypes).join(", ")}`,
    `Allowed integrations: ${ids(integrationList).filter((x) => x !== "paper_none").join(", ")}`,
    "",
    ...(opts.lookingFor
      ? [
          `An owner needed a tool for this, and we found this product while searching for it: "${opts.lookingFor.slice(0, 300)}".`,
          "If the pages clearly show the product does that, the one_line_description must say so plainly. If the pages don't show it, ignore this line and describe the product as usual. Never claim something the pages don't say.",
          "",
        ]
      : []),
    ...pages.flatMap((p) => [
      `=== PAGE: ${p.url} ===`,
      p.text,
      "",
      `=== LINKS ON ${p.url} ===`,
      p.links.slice(0, 120).map((l) => `${l.text} -> ${l.url}`).join("\n"),
      "",
    ]),
  ].join("\n");

  const res = await chatJSON({ system: SYSTEM, user: userMsg, schema: ExtractionSchema, schemaName: "tool_record", maxTokens: 4000 });
  if (!res.ok) return { ok: false, error: `The AI step failed: ${res.error}`, pages: pages.map((p) => p.url) };

  const m = (res.data ?? {}) as Record<string, unknown>;
  const notes: string[] = [];
  if (fetchErrors.length) notes.push(`Couldn't open: ${fetchErrors.join("; ")}`);

  // numbers must appear in the page text
  const checkedNum = (field: string, v: unknown): number | null => {
    if (v === null || v === undefined || v === "") return null;
    const num = Number(v);
    if (Number.isNaN(num) || num < 0) {
      notes.push(`${field}: "${v}" is not a number, removed`);
      return null;
    }
    if (!numberAppears(num, allText)) {
      notes.push(`${field}: ${num} not found on the pages, removed`);
      return null;
    }
    return num;
  };
  // URLs must be ones we actually saw
  const checkedUrl = (field: string, v: unknown): string | null => {
    if (!v || typeof v !== "string") return null;
    if (!seenUrls.has(normUrl(v))) {
      notes.push(`${field}: ${v} wasn't a link on the pages, removed`);
      return null;
    }
    return v;
  };

  const name = String(m.name ?? "").trim() || new URL(url).hostname;
  const plans = Array.isArray(m.pricing_plans) ? m.pricing_plans : [];
  const steps = Array.isArray(m.setup_steps) ? m.setup_steps : [];
  const toolKind = oneOf(m.tool_kind, ToolKind.options, "standalone", "tool_kind", notes);
  const hostRaw = m.host_platform ? oneOf(m.host_platform, Integration.options, "paper_none", "host_platform", notes) : null;

  const draft = {
    id: slugify(name),
    name,
    vendor: {
      name: String(m.vendor_name ?? "").trim() || name,
      website_url: url,
      hq_country: typeof m.vendor_hq_country === "string" && m.vendor_hq_country.trim() ? m.vendor_hq_country.trim() : null,
      founded_year: checkedNum("vendor_founded_year", m.vendor_founded_year),
      verification_source_url: null, // must come from a third party; an admin fills this in
    },
    website_url: url,
    one_line_description: plain(String(m.one_line_description ?? "")),
    status: "pending" as const,

    business_types: keepAllowed(m.business_types, BusinessType.options, "business_types", notes),
    problem_categories: (() => {
      const pc = keepAllowed(m.problem_categories, ProblemCategory.options, "problem_categories", notes);
      if (pc.length > 3) notes.push(`problem_categories: model listed ${pc.length}; kept the first 3 (${pc.slice(3).join(", ")} dropped)`);
      return pc.slice(0, 3);
    })(),
    integrations: keepAllowed(m.integrations, Integration.options, "integrations", notes).filter((x) => x !== "paper_none"),
    tool_kind: toolKind,
    host_platform: hostRaw === "paper_none" ? null : hostRaw,
    marketplace_listing_url: checkedUrl("marketplace_listing_url", m.marketplace_listing_url),
    connects_via: keepAllowed(m.connects_via, ConnectsVia.options, "connects_via", notes),
    data_access: (() => {
      const d = keepAllowed(m.data_access, DataAccess.options, "data_access", notes);
      return d.length ? d : ["unknown"];
    })(),

    pricing_model: oneOf(m.pricing_model, PricingModel.options, "unknown", "pricing_model", notes),
    price_monthly_min_usd: checkedNum("price_monthly_min_usd", m.price_monthly_min_usd),
    price_monthly_max_usd: checkedNum("price_monthly_max_usd", m.price_monthly_max_usd),
    setup_cost_usd: checkedNum("setup_cost_usd", m.setup_cost_usd),
    free_trial: oneOf(m.free_trial, YesNoUnknown.options, "unknown", "free_trial", notes),
    pricing_source_url: checkedUrl("pricing_source_url", m.pricing_source_url),
    pricing_plans: plans
      .filter((p): p is { name: unknown; price_monthly_usd: unknown } => !!p && typeof p === "object")
      .map((p) => ({ name: String(p.name ?? "").trim(), price_monthly_usd: checkedNum(`pricing_plans "${p.name}"`, p.price_monthly_usd) }))
      .filter((p) => p.name),

    setup_difficulty: oneOf(m.setup_difficulty, SetupDifficulty.options, "medium", "setup_difficulty", notes),
    setup_minutes: typeof m.setup_minutes === "number" && m.setup_minutes > 0 ? Math.round(m.setup_minutes) : null,
    setup_steps: steps
      .filter((st): st is { text: unknown; est_minutes: unknown } => !!st && typeof st === "object")
      .map((st) => ({
        text: String(st.text ?? "").trim(),
        est_minutes: typeof st.est_minutes === "number" && st.est_minutes > 0 ? Math.round(st.est_minutes) : null,
      }))
      .filter((st) => st.text)
      .slice(0, 6),
    prerequisites: Array.isArray(m.prerequisites) ? m.prerequisites.map(String).filter(Boolean) : [],
    setup_guide_url: checkedUrl("setup_guide_url", m.setup_guide_url),
    trial_or_signup_url: checkedUrl("trial_or_signup_url", m.trial_or_signup_url),
    demo_booking_url: checkedUrl("demo_booking_url", m.demo_booking_url),
    commitment_terms: typeof m.commitment_terms === "string" && m.commitment_terms.trim() ? plain(m.commitment_terms) : null,

    privacy_policy_url: checkedUrl("privacy_policy_url", m.privacy_policy_url),
    trains_on_customer_data: oneOf(m.trains_on_customer_data, TrainsOnData.options, "unknown", "trains_on_customer_data", notes),
    security_certification: oneOf(m.security_certification, SecurityCert.options, "unknown", "security_certification", notes),
    support_channels: keepAllowed(m.support_channels, SupportChannel.options, "support_channels", notes),
    review_rating: (() => {
      const r = checkedNum("review_rating", m.review_rating);
      return r !== null && r <= 5 ? r : null;
    })(),
    review_count: checkedNum("review_count", m.review_count),
    review_source_url: checkedUrl("review_source_url", m.review_source_url),

    languages: (() => {
      const l = keepAllowed(m.languages, Language.options, "languages", notes);
      return l.length ? l : ["en"];
    })(),
    // the extractor "checked" a part when it read the page that would hold that information
    checked: [
      ...(pages.some((p) => /pric|plan/i.test(p.url)) ? ["pricing" as const] : []),
      ...(pages.some((p) => /privacy/i.test(p.url)) ? ["privacy" as const] : []),
      ...(pages.some((p) => /integrat|connect|app/i.test(p.url)) ? ["works_with" as const] : []),
    ],
    last_verified: null,
    verified_by: null,
    notes: null,
  };

  if ((draft.tool_kind === "marketplace_addon" || draft.tool_kind === "built_in_feature") && !draft.host_platform)
    notes.push(`tool_kind is ${draft.tool_kind} but no host software was found, check it`);

  // Anything still missing for publishing is listed for the admin (the draft is kept either way).
  const check = ToolSchema.safeParse(draft);
  if (!check.success) {
    for (const issue of check.error.issues) notes.push(`needs a value before publishing: ${issue.path.join(".")} (${issue.message})`);
  }

  return { ok: true, draft: draft as Tool, notes, pages: pages.map((p) => p.url), model: res.model };
}
