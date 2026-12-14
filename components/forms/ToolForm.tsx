"use client";
// One form for every tool edit: admin add/edit, and reviewing a submitted/discovered tool.
// Fields mirror ToolSchema (lib/schema.ts); the server validates on save.
import { problemCategories, businessTypes, integrations, toolKinds, dataAccess } from "@/lib/config";
import { TextField, NumberField, SelectField, MultiField, LinesField, Section, opts } from "@/components/forms/fields";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type ToolDraft = Record<string, any>;

const software = integrations.filter((i) => i.id !== "paper_none");
const stepsToLines = (s: { text: string; est_minutes: number | null }[] = []) => s.map((x) => (x.est_minutes ? `${x.text} ~${x.est_minutes}` : x.text));
const linesToSteps = (l: string[]) =>
  l.filter((x) => x.trim()).map((x) => {
    const m = x.match(/^(.*?)\s*~\s*(\d+)\s*$/);
    return m ? { text: m[1].trim(), est_minutes: Number(m[2]) } : { text: x.trim(), est_minutes: null };
  });
const plansToLines = (p: { name: string; price_monthly_usd: number | null }[] = []) => p.map((x) => `${x.name}: ${x.price_monthly_usd ?? "quote"}`);
const linesToPlans = (l: string[]) =>
  l.filter((x) => x.trim()).map((x) => {
    const i = x.lastIndexOf(":");
    if (i === -1) return { name: x.trim(), price_monthly_usd: null };
    const n = Number(x.slice(i + 1).replace(/[$,\s]/g, ""));
    return { name: x.slice(0, i).trim(), price_monthly_usd: Number.isNaN(n) || x.slice(i + 1).trim() === "" ? null : n };
  });

export function slugify(name: string) {
  return name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function emptyTool(): ToolDraft {
  return {
    id: "", name: "", vendor: { name: "", website_url: null, hq_country: null, founded_year: null, verification_source_url: null },
    website_url: null, one_line_description: "", status: "published",
    business_types: [], problem_categories: [], integrations: [], tool_kind: "standalone", host_platform: null,
    marketplace_listing_url: null, data_access: ["unknown"], connects_via: [],
    pricing_model: "unknown", price_monthly_min_usd: null, price_monthly_max_usd: null, setup_cost_usd: null, free_trial: "unknown",
    pricing_source_url: null, pricing_plans: [], setup_difficulty: "medium", setup_minutes: null, setup_steps: [], prerequisites: [],
    setup_guide_url: null, trial_or_signup_url: null, demo_booking_url: null, commitment_terms: null,
    privacy_policy_url: null, trains_on_customer_data: "unknown", security_certification: "unknown", support_channels: [],
    review_rating: null, review_count: null, review_source_url: null, languages: ["en"], checked: [], last_verified: null, verified_by: null, notes: null,
  };
}

export function ToolForm({ tool, onChange, vendorEditable, isNew, errors = {} }: {
  tool: ToolDraft; onChange: (t: ToolDraft) => void; vendorEditable: boolean; isNew?: boolean; errors?: Record<string, string>;
}) {
  const set = (k: string) => (v: unknown) => onChange({ ...tool, [k]: v });
  const err = (k: string) => errors[k];
  const setVendor = (k: string) => (v: unknown) => onChange({ ...tool, vendor: { ...tool.vendor, [k]: v } });

  return (
    <div className="grid gap-5">
      <Section title="What it is">
        <TextField label="Tool name" required value={tool.name} onChange={(v) => onChange({ ...tool, name: v ?? "", ...(isNew ? { id: slugify(v ?? "") } : {}) })}  error={err("name")} />
        <TextField label="Id (used in links)" required value={tool.id} onChange={(v) => set("id")(v ?? "")} hint={isNew ? "Made from the name. Can't change later." : "Fixed"}  error={err("id")} />
        <div className="sm:col-span-2">
          <TextField label="What it does for the owner (20 words or fewer)" required multiline value={tool.one_line_description} onChange={(v) => set("one_line_description")(v ?? "")}  error={err("one_line_description")} />
        </div>
        <TextField label="Website" type="url" value={tool.website_url} onChange={set("website_url")}  error={err("website_url")} />
        <SelectField label="Kind of tool" value={tool.tool_kind} onChange={(v) => set("tool_kind")(v ?? "standalone")} options={toolKinds}  error={err("tool_kind")} />
        <SelectField label="Lives inside (add-ons / built-in)" allowEmpty value={tool.host_platform} onChange={set("host_platform")} options={software}  error={err("host_platform")} />
        <TextField label="App store listing (add-ons)" type="url" value={tool.marketplace_listing_url} onChange={set("marketplace_listing_url")}  error={err("marketplace_listing_url")} />
      </Section>

      <Section title="Who it's for">
        <div className="sm:col-span-2"><MultiField label="Problems it solves (up to 3; leave empty if none fit, and owners can still find it from their own words)" value={tool.problem_categories} onChange={set("problem_categories")} options={problemCategories}  error={err("problem_categories")} /></div>
        <div className="sm:col-span-2"><MultiField label="Business types" value={tool.business_types} onChange={set("business_types")} options={businessTypes.map((b) => ({ id: b.id, label: b.id === "all" ? "Any business" : b.short ?? b.label }))}  error={err("business_types")} /></div>
        <div className="sm:col-span-2"><MultiField label="Works with (directly)" value={tool.integrations} onChange={set("integrations")} options={software}  error={err("integrations")} /></div>
        <MultiField label="Other ways to connect" value={tool.connects_via} onChange={set("connects_via")} options={opts(["zapier", "make", "api", "mcp", "webhooks"])}  error={err("connects_via")} />
        <MultiField label="What it can see" value={tool.data_access} onChange={set("data_access")} options={dataAccess.map((d) => ({ id: d.id, label: d.id }))}  error={err("data_access")} />
      </Section>

      <Section title="Price">
        <SelectField label="How they charge" value={tool.pricing_model} onChange={(v) => set("pricing_model")(v ?? "unknown")} options={opts(["free", "freemium", "subscription", "per_use", "quote", "unknown"])}  error={err("pricing_model")} />
        <SelectField label="Free trial" value={tool.free_trial} onChange={(v) => set("free_trial")(v ?? "unknown")} options={opts(["yes", "no", "unknown"])}  error={err("free_trial")} />
        <NumberField label="Cheapest monthly price ($)" value={tool.price_monthly_min_usd} onChange={set("price_monthly_min_usd")} hint="No-commitment monthly plan. 0 = free plan."  error={err("price_monthly_min_usd")} />
        <NumberField label="Highest monthly price ($)" value={tool.price_monthly_max_usd} onChange={set("price_monthly_max_usd")}  error={err("price_monthly_max_usd")} />
        <NumberField label="One-time setup cost ($)" value={tool.setup_cost_usd} onChange={set("setup_cost_usd")}  error={err("setup_cost_usd")} />
        <TextField label="Pricing page (source)" type="url" value={tool.pricing_source_url} onChange={set("pricing_source_url")}  error={err("pricing_source_url")} />
        <LinesField label="Plans (one per line: Name: price)" value={plansToLines(tool.pricing_plans)} onChange={(l) => set("pricing_plans")(linesToPlans(l))}  error={err("pricing_plans")} />
        <TextField label="Contract terms (15 words)" multiline value={tool.commitment_terms} onChange={set("commitment_terms")} hint='e.g. "Free 14 days, no card needed, cancel anytime"'  error={err("commitment_terms")} />
      </Section>

      <Section title="Getting started">
        <SelectField label="Setup difficulty" value={tool.setup_difficulty} onChange={(v) => set("setup_difficulty")(v ?? "medium")} options={opts(["easy", "medium", "needs_help"])}  error={err("setup_difficulty")} />
        <NumberField label="Setup minutes" value={tool.setup_minutes} onChange={set("setup_minutes")}  error={err("setup_minutes")} />
        <LinesField label="Setup steps (one per line, ~minutes at end)" value={stepsToLines(tool.setup_steps)} onChange={(l) => set("setup_steps")(linesToSteps(l))}  error={err("setup_steps")} />
        <LinesField label="What you'll need first (one per line)" value={tool.prerequisites} onChange={set("prerequisites")}  error={err("prerequisites")} />
        <TextField label="Sign-up / free trial link" type="url" value={tool.trial_or_signup_url} onChange={set("trial_or_signup_url")}  error={err("trial_or_signup_url")} />
        <TextField label="Book a demo link" type="url" value={tool.demo_booking_url} onChange={set("demo_booking_url")}  error={err("demo_booking_url")} />
        <TextField label="Official setup guide" type="url" value={tool.setup_guide_url} onChange={set("setup_guide_url")}  error={err("setup_guide_url")} />
      </Section>

      <Section title="Trust">
        {vendorEditable ? (
          <>
            <TextField label="Company name" required value={tool.vendor?.name} onChange={(v) => setVendor("name")(v ?? "")}  error={err("vendor.name")} />
            <TextField label="Company website" type="url" value={tool.vendor?.website_url} onChange={setVendor("website_url")}  error={err("vendor.website_url")} />
            <TextField label="Headquarters country" value={tool.vendor?.hq_country} onChange={setVendor("hq_country")}  error={err("vendor.hq_country")} />
            <NumberField label="Year founded" value={tool.vendor?.founded_year} onChange={setVendor("founded_year")}  error={err("vendor.founded_year")} />
            <div className="sm:col-span-2">
              <TextField label="Outside proof the company is real (LinkedIn, Crunchbase, news)" type="url" value={tool.vendor?.verification_source_url} onChange={setVendor("verification_source_url")}  error={err("vendor.verification_source_url")} />
            </div>
          </>
        ) : (
          <p className="text-base text-muted sm:col-span-2">Company: <strong className="text-ink">{tool.vendor?.name}</strong>. Edit company details on the vendor&apos;s page.</p>
        )}
        <TextField label="Privacy policy" type="url" value={tool.privacy_policy_url} onChange={set("privacy_policy_url")}  error={err("privacy_policy_url")} />
        <SelectField label="Trains AI on customer data?" value={tool.trains_on_customer_data} onChange={(v) => set("trains_on_customer_data")(v ?? "unknown")} options={opts(["no", "opt_out", "yes", "unknown"])}  error={err("trains_on_customer_data")} />
        <SelectField label="Security certification" value={tool.security_certification} onChange={(v) => set("security_certification")(v ?? "unknown")} options={opts(["soc2", "iso27001", "none", "unknown"])}  error={err("security_certification")} />
        <MultiField label="Support" value={tool.support_channels} onChange={set("support_channels")} options={opts(["phone", "chat", "email"])}  error={err("support_channels")} />
        <NumberField label="Review rating (0–5)" value={tool.review_rating} onChange={set("review_rating")}  error={err("review_rating")} />
        <NumberField label="Number of reviews" value={tool.review_count} onChange={set("review_count")}  error={err("review_count")} />
        <TextField label="Where the reviews are" type="url" value={tool.review_source_url} onChange={set("review_source_url")} hint="Must be an independent site (G2, Capterra, an app store, Google). Ratings on their own website are shown but not counted."  error={err("review_source_url")} />
        <MultiField label="Parts we actually checked" value={tool.checked} onChange={set("checked")} options={opts(["vendor", "privacy", "pricing", "support", "reviews", "works_with"])} hint="Tick a part even if you found nothing; it shows 'checked' instead of 'not checked yet'."  error={err("checked")} />
        <MultiField label="Languages" value={tool.languages} onChange={set("languages")} options={[{ id: "en", label: "English" }, { id: "es", label: "Spanish" }]}  error={err("languages")} />
        <div className="sm:col-span-2"><TextField label="Notes" multiline value={tool.notes} onChange={set("notes")}  error={err("notes")} /></div>
      </Section>
    </div>
  );
}

/** Fields the server stores; strips read-only extras (explanations, source, vendor_id, timestamps, vendor ownership). */
export function toolPayload(t: ToolDraft): ToolDraft {
  const { explanations: _e, source: _s, vendor_id: _v, created_at: _c, updated_at: _u, ...rest } = t;
  void _e; void _s; void _v; void _c; void _u;
  const { id: _vid, owner_user_id: _o, claimed_at: _ca, status: _st, source: _vs, contact_email: _ce, created_at: _vc, updated_at: _vu, ...vendor } = rest.vendor ?? {};
  void _vid; void _o; void _ca; void _st; void _vs; void _ce; void _vc; void _vu;
  return { ...rest, vendor };
}
