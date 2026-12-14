"use client";
// Company (vendor) form: used by admins, by vendors for their own company, and in request review.
import { TextField, NumberField, MultiField, Section } from "@/components/forms/fields";
import { problemCategories } from "@/lib/config";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type VendorDraft = Record<string, any>;

export const emptyVendor = (): VendorDraft => ({
  name: "", website_url: null, hq_country: null, founded_year: null, verification_source_url: null, contact_email: null, categories: [],
});

export function VendorForm({ vendor, onChange, errors = {} }: { vendor: VendorDraft; onChange: (v: VendorDraft) => void; errors?: Record<string, string> }) {
  const set = (k: string) => (v: unknown) => onChange({ ...vendor, [k]: v });
  return (
    <Section title="Company">
      <TextField label="Company name" required value={vendor.name} onChange={(v) => set("name")(v ?? "")} error={errors.name} />
      <TextField label="Website" type="url" value={vendor.website_url} onChange={set("website_url")} error={errors.website_url} />
      <TextField label="Headquarters country" value={vendor.hq_country} onChange={set("hq_country")} error={errors.hq_country} />
      <NumberField label="Year founded" value={vendor.founded_year} onChange={set("founded_year")} error={errors.founded_year} />
      <TextField label="Outside proof it's real (LinkedIn, Crunchbase, news)" type="url" value={vendor.verification_source_url}
        onChange={set("verification_source_url")} error={errors.verification_source_url} />
      <TextField label="Contact email" type="email" value={vendor.contact_email} onChange={set("contact_email")} error={errors.contact_email} />
      <div className="sm:col-span-2">
        <MultiField label="Kinds of tools they offer" value={vendor.categories} onChange={set("categories")} options={problemCategories} error={errors.categories} />
      </div>
    </Section>
  );
}

/** Only the fields the API accepts for a vendor. */
export const vendorPayload = (v: VendorDraft) => ({
  name: v.name, website_url: v.website_url ?? null, hq_country: v.hq_country ?? null, founded_year: v.founded_year ?? null,
  verification_source_url: v.verification_source_url ?? null, contact_email: v.contact_email ?? null,
  categories: v.categories ?? [],
});

/** Search links that help find outside proof a company is real. */
export function proofSearchLinks(name: string) {
  const q = encodeURIComponent(name);
  return [
    { label: "LinkedIn", url: `https://www.linkedin.com/search/results/companies/?keywords=${q}` },
    { label: "Crunchbase", url: `https://www.crunchbase.com/textsearch?q=${q}` },
    { label: "News", url: `https://news.google.com/search?q=${q}` },
    { label: "Maryland business search", url: `https://egov.maryland.gov/BusinessExpress/EntitySearch` },
  ];
}
