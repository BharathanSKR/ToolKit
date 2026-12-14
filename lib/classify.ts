// "What's eating your time?" free text -> our problem categories (+ software and business type
// if mentioned). The model only picks from our fixed lists; keyword matching is the fallback
// when the model call fails. If the model finds nothing, the owner's words are kept as their own
// problem. Server-only (uses the OpenRouter key).
import { z } from "zod";
import { chatJSON } from "@/lib/llm";
import { problemCategories, integrations, businessTypes, ids } from "@/lib/config";
import { ProblemCategory, Integration, BusinessType } from "@/lib/schema";

export type Classification = {
  problems: string[];
  software: string[];
  business_type: string | null;
  method: "ai" | "keywords" | "none";
};

const Schema = z.object({
  problems: z.array(ProblemCategory),
  software: z.array(Integration),
  business_type: BusinessType.nullable(),
});

const SYSTEM = `A small business owner describes what takes up their time. Map their words to our fixed lists.
- problems: every category they clearly describe (usually 1-3). Don't add ones they didn't mention.
- software: only software they say they use. "paper_none" if they say they use paper or nothing.
- Money worries count as sales_insights: "losing money", "not making a profit", "margins are thin", "don't know what makes money".
- business_type: only if they say what kind of business they run; otherwise null. Never use "all". Use the closest type: a bakery, coffee shop, food truck, deli or pizzeria is restaurant_cafe; a plumber, electrician, roofer, cleaner or landscaper is home_services; a nail salon or spa is salon_barber; a boutique or store is retail_shop.
Allowed problems:
${problemCategories.map((c) => `${c.id}: ${c.label}`).join("\n")}
Allowed software: ${ids(integrations).join(", ")}
Allowed business types: ${ids(businessTypes).filter((b) => b !== "all").join(", ")}`;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hits = (text: string, words: string[]) =>
  words.some((w) => new RegExp(`(^|[^a-z])${escape(w.toLowerCase())}($|[^a-z])`).test(text));

/** Plain keyword matching: the fallback. Uses the keyword lists in config/. */
export function classifyByKeywords(text: string): Classification {
  const t = text.toLowerCase();
  const problems = problemCategories.filter((c) => hits(t, c.keywords)).map((c) => c.id);
  const software = integrations.filter((s) => hits(t, (s as { keywords?: string[] }).keywords ?? [])).map((s) => s.id);
  return { problems, software, business_type: null, method: problems.length || software.length ? "keywords" : "none" };
}

export async function classify(text: string): Promise<Classification> {
  const clean = text.trim().slice(0, 1500);
  if (!clean) return { problems: [], software: [], business_type: null, method: "none" };

  const res = await chatJSON({ system: SYSTEM, user: clean, schema: Schema, schemaName: "classification", maxTokens: 300, timeoutMs: 15_000 });
  if (res.ok) {
    const d = (res.data ?? {}) as Record<string, unknown>;
    const keep = (v: unknown, allowed: readonly string[]) =>
      Array.isArray(v) ? [...new Set(v.map((x) => String(x)).filter((x) => allowed.includes(x)))] : [];
    const problems = keep(d.problems, ProblemCategory.options);
    const software = keep(d.software, Integration.options);
    const bt = typeof d.business_type === "string" && BusinessType.options.includes(d.business_type) && d.business_type !== "all"
      ? d.business_type
      : null;
    // The model answered. If it found no category, that is the answer: the owner's words are kept as
    // their own problem. (Keywords used to override it: "crew" ticked staff scheduling for a translation need.)
    return { problems, software, business_type: bt, method: problems.length ? "ai" : "none" };
  }
  return classifyByKeywords(clean); // the model failed: keyword matching instead
}


// ---------- "Something else" business -> the closest of our business types ----------
const BUSINESS_SYSTEM = `A small business owner described their business in their own words. Pick the ONE business type from our list whose tools would suit them best.
Be strict: pick a type only if most tools made for that type would make sense for this business (a food truck is close to a restaurant; a law office is close to none). Otherwise answer null.
Allowed business types:
${businessTypes.filter((b) => b.id !== "all").map((b) => `${b.id}: ${b.label}`).join("\n")}`;
const BusinessSchema = z.object({ business_type: BusinessType.nullable() });

/** The closest business type for a description, or null (then they get tools for any business). Never throws. */
export async function closestBusinessType(text: string): Promise<{ business_type: string | null; method: "ai" | "none" }> {
  const clean = text.trim().slice(0, 300);
  if (!clean) return { business_type: null, method: "none" };
  const res = await chatJSON({ system: BUSINESS_SYSTEM, user: clean, schema: BusinessSchema, schemaName: "closest_business_type", maxTokens: 300, timeoutMs: 15_000 });
  const bt = res.ok ? (res.data as { business_type?: unknown })?.business_type : null;
  return typeof bt === "string" && bt !== "all" && BusinessType.options.includes(bt as never)
    ? { business_type: bt, method: "ai" }
    : { business_type: null, method: res.ok ? "ai" : "none" };
}
