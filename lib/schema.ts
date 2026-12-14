// THE single definition of a tool. The CSV importer, admin review form,
// /api/extract, trust score and ranking all read from here.
// To add a field: add it to ToolSchema (and the CSV). If it's not one of the
// CORE_COLUMNS it is stored in tools.details (jsonb): no database migration needed.
import { z } from "zod";
import {
  businessTypes,
  problemCategories,
  integrations,
  toolKinds,
  dataAccess,
  teamSizes,
  budgets,
  ids,
} from "@/lib/config";

// ---- enums (derived from /config JSON) ----
export const BusinessType = z.enum(ids(businessTypes));
export const ProblemCategory = z.enum(ids(problemCategories));
export const Integration = z.enum(ids(integrations));
export const ToolKind = z.enum(ids(toolKinds));
export const DataAccess = z.enum(ids(dataAccess));

export const PricingModel = z.enum(["free", "freemium", "subscription", "per_use", "quote", "unknown"]);
export const YesNoUnknown = z.enum(["yes", "no", "unknown"]);
export const SetupDifficulty = z.enum(["easy", "medium", "needs_help"]);
export const TrainsOnData = z.enum(["no", "opt_out", "yes", "unknown"]);
export const SecurityCert = z.enum(["soc2", "iso27001", "none", "unknown"]);
export const SupportChannel = z.enum(["phone", "chat", "email"]);
export const Language = z.enum(["en", "es"]);
export const ToolStatus = z.enum(["published", "pending", "stale"]);
/** Ways a tool can be connected to other software beyond its direct "works with" list. */
export const ConnectsVia = z.enum(["zapier", "make", "api", "mcp", "webhooks"]);
/** Parts of the trust score. A part listed in a tool's `checked` was researched, even if nothing was found. */
export const TrustPartId = z.enum(["vendor", "privacy", "pricing", "support", "reviews", "works_with"]);
export type TrustPartId = z.infer<typeof TrustPartId>;

// "Unknown is a valid value": optional numbers/URLs are null when not found, never guessed.
const url = z.string().url().nullable();
const num = z.number().nonnegative().nullable();

export const SetupStep = z.object({
  text: z.string().min(1),
  est_minutes: z.number().int().nonnegative().nullable(),
});

export const PricingPlan = z.object({
  name: z.string().min(1),
  price_monthly_usd: z.number().nonnegative().nullable(),
});

export const VendorSchema = z.object({
  name: z.string().min(1),
  website_url: url,
  hq_country: z.string().nullable(), // null = unknown
  founded_year: z.number().int().min(1800).max(2100).nullable(),
  verification_source_url: url,
});

export const ToolSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), // slug, used in /tool/[id]
  name: z.string().min(1),
  vendor: VendorSchema,
  website_url: url,
  one_line_description: z.string().min(1),
  status: ToolStatus,

  // matching
  business_types: z.array(BusinessType).min(1),
  // Empty is allowed: a tool for a need none of our problems cover (e.g. translating for a crew) is
  // never listed under a problem card, only found by matching an owner's own words (lib/ownWords.ts).
  problem_categories: z.array(ProblemCategory),
  integrations: z.array(Integration),
  tool_kind: ToolKind,
  host_platform: Integration.nullable(),
  marketplace_listing_url: url,
  data_access: z.array(DataAccess),
  connects_via: z.array(ConnectsVia).default([]),

  // pricing
  pricing_model: PricingModel,
  price_monthly_min_usd: num,
  price_monthly_max_usd: num,
  setup_cost_usd: num,
  free_trial: YesNoUnknown,
  pricing_source_url: url,
  pricing_plans: z.array(PricingPlan),

  // setup
  setup_difficulty: SetupDifficulty,
  setup_minutes: num,
  setup_steps: z.array(SetupStep),
  prerequisites: z.array(z.string()),
  setup_guide_url: url,
  trial_or_signup_url: url,
  demo_booking_url: url,
  commitment_terms: z.string().nullable(), // null = unknown

  // trust
  privacy_policy_url: url,
  trains_on_customer_data: TrainsOnData,
  security_certification: SecurityCert,
  support_channels: z.array(SupportChannel),
  review_rating: z.number().min(0).max(5).nullable(),
  review_count: z.number().int().nonnegative().nullable(),
  review_source_url: url,

  languages: z.array(Language),
  /** Trust parts someone actually researched. "Checked, none found" differs from "not checked yet". */
  checked: z.array(TrustPartId).default([]),
  last_verified: z.string().nullable(), // ISO date
  verified_by: z.string().nullable(),
  notes: z.string().nullable(),
});

export type Tool = z.infer<typeof ToolSchema>;
export type Vendor = z.infer<typeof VendorSchema>;

// ---- accounts ----
export const Role = z.enum(["admin", "vendor", "business"]);
export type Role = z.infer<typeof Role>;
export const TeamSize = z.enum(ids(teamSizes));
export const Budget = z.enum(ids(budgets));
/** "Who will set this up?": me / someone on my team / I'd like help. */
export const SetupBy = z.enum(["self", "team", "help"]);
export type SetupBy = z.infer<typeof SetupBy>;

const optText = (max: number) => z.string().trim().max(max).nullable().optional();

/** What a business owner (or an admin) can set on a business profile. All fields optional. */
export const BusinessInput = z.object({
  name: optText(120),
  business_type: BusinessType.nullable().optional(),
  team_size: TeamSize.nullable().optional(),
  budget: Budget.nullable().optional(),
  setup_by: SetupBy.nullable().optional(),
  software: z.array(Integration).optional(),
  problems: z.array(ProblemCategory).optional(),
  problem_text: optText(2000),
  business_description: optText(300),
  custom_problems: z.array(z.string().trim().min(2).max(300)).max(5).optional(),
  zip: optText(10),
  contact_name: optText(120),
  contact_email: z.string().trim().email().max(200).nullable().optional(),
  contact_phone: optText(40),
});
export type BusinessInput = z.infer<typeof BusinessInput>;

/** Fields a vendor (or admin) can set on a vendor entity. */
export const VendorInput = VendorSchema.extend({
  contact_email: z.string().trim().email().max(200).nullable().optional(),
  /** Kinds of tools the company offers (picked at sign-up). */
  categories: z.array(ProblemCategory).optional(),
});
export type VendorInput = z.infer<typeof VendorInput>;

/** The answers from one search (the 4-step flow). Used by /api/recommend and saved plans. */
export const SearchProfile = z.object({
  business_type: BusinessType.nullable().optional(),
  team_size: TeamSize.nullable().optional(),
  budget: Budget.nullable().optional(),
  setup_by: SetupBy.nullable().optional(),
  software: z.array(Integration).default([]),
  match_software: z.boolean().optional(),
  problems: z.array(ProblemCategory).default([]),
  custom_problems: z.array(z.string().trim().min(2).max(300)).max(5).default([]),
  business_description: z.string().trim().max(300).nullable().optional(),
});
export type SearchProfile = z.infer<typeof SearchProfile>;

export const ToolList = z.enum(["shortlist", "using", "stopped"]);
export type ToolList = z.infer<typeof ToolList>;

export const ToolEvent = z.enum([
  "shortlisted", "unshortlisted", "started_using", "stopped_using", "clicked_try", "requested_help", "viewed",
]);

/** Review queue. Add a type here, in the migration check, and a handler in lib/requests.ts. */
export const RequestType = z.enum(["add_tool", "update_tool", "remove_tool", "claim_vendor", "add_vendor", "update_vendor"]);
export type RequestType = z.infer<typeof RequestType>;
export const RequestOrigin = z.enum(["admin_url", "discovery", "refresh", "vendor", "admin"]);
export type RequestOrigin = z.infer<typeof RequestOrigin>;

export const ClaimInput = z.object({
  vendor_id: z.string().uuid(),
  contact_name: z.string().trim().min(1).max(120),
  job_title: z.string().trim().max(120).nullable().optional(),
  work_email: z.string().trim().email().max(200),
  phone: optText(40),
  message: optText(2000),
  /** Why we should believe they speak for the company (free text for now; uploads come later). */
  proof: optText(3000),
});
export type ClaimInput = z.infer<typeof ClaimInput>;

/**
 * Fields stored as real columns on the `tools` table (we filter/sort on these).
 * Everything else in ToolSchema (minus vendor) lives in tools.details jsonb.
 */
export const CORE_COLUMNS = [
  "id",
  "name",
  "status",
  "tool_kind",
  "host_platform",
  "business_types",
  "problem_categories",
  "integrations",
  "data_access",
  "price_monthly_min_usd",
  "price_monthly_max_usd",
  "setup_cost_usd",
  "setup_difficulty",
  "last_verified",
] as const satisfies readonly (keyof Tool)[];

/** A tool is "stale" if it hasn't been re-checked in this many days (computed on read). */
export const STALE_AFTER_DAYS = 90;

export function isStale(lastVerified: string | null, now = new Date()): boolean {
  if (!lastVerified) return true;
  const ageMs = now.getTime() - new Date(lastVerified).getTime();
  return ageMs > STALE_AFTER_DAYS * 24 * 60 * 60 * 1000;
}
