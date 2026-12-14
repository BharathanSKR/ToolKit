"use client";
// Business profile form: used by admins and (soon) by owners on their own "My tools" page.
import { TextField, SelectField, MultiField, LinesField, Section } from "@/components/forms/fields";
import { businessTypes, teamSizes, budgets, integrations, problemCategories } from "@/lib/config";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type BusinessDraft = Record<string, any>;

const FIELDS = ["name", "business_type", "business_description", "team_size", "budget", "setup_by", "software", "problems", "custom_problems", "problem_text", "zip", "contact_name", "contact_email", "contact_phone"];
const LISTS = ["software", "problems", "custom_problems"];

export const emptyBusiness = (): BusinessDraft => ({ software: [], problems: [], custom_problems: [] });
export const businessPayload = (b: BusinessDraft) => Object.fromEntries(FIELDS.map((k) => [k, b[k] ?? (LISTS.includes(k) ? [] : null)]));

export function BusinessForm({ business, onChange, errors = {}, showContact = true }: {
  business: BusinessDraft; onChange: (b: BusinessDraft) => void; errors?: Record<string, string>; showContact?: boolean;
}) {
  const set = (k: string) => (v: unknown) => onChange({ ...business, [k]: v });
  return (
    <div className="grid gap-5">
      <Section title="The business">
        <TextField label="Name" value={business.name} onChange={set("name")} error={errors.name} />
        <SelectField label="Type" allowEmpty value={business.business_type} onChange={set("business_type")} error={errors.business_type}
          options={businessTypes.map((b) => ({ id: b.id, label: b.short ?? b.label }))} />
        <TextField label="In their words (if 'Something else')" value={business.business_description} onChange={set("business_description")} error={errors.business_description} />
        <SelectField label="Team size" allowEmpty value={business.team_size} onChange={set("team_size")} options={teamSizes} error={errors.team_size} />
        <SelectField label="Monthly budget" allowEmpty value={business.budget} onChange={set("budget")} options={budgets} error={errors.budget} />
        <SelectField label="Who sets tools up" allowEmpty value={business.setup_by} onChange={set("setup_by")} error={errors.setup_by}
          options={[{ id: "self", label: "Me" }, { id: "team", label: "Someone on my team" }, { id: "help", label: "I'd like help" }]} />
        <div className="sm:col-span-2"><MultiField label="Software they use" value={business.software} onChange={set("software")} options={integrations} error={errors.software} /></div>
        <div className="sm:col-span-2"><MultiField label="Problems" value={business.problems} onChange={set("problems")} options={problemCategories} error={errors.problems} /></div>
        <LinesField label="Problems in their own words (one per line)" value={business.custom_problems} onChange={set("custom_problems")} error={errors.custom_problems} />
        <TextField label="What they typed" multiline value={business.problem_text} onChange={set("problem_text")} error={errors.problem_text} />
      </Section>
      {showContact && (
        <Section title="Contact (optional)">
          <TextField label="Contact name" value={business.contact_name} onChange={set("contact_name")} error={errors.contact_name} />
          <TextField label="Email" type="email" value={business.contact_email} onChange={set("contact_email")} error={errors.contact_email} />
          <TextField label="Phone" value={business.contact_phone} onChange={set("contact_phone")} error={errors.contact_phone} />
          <TextField label="ZIP code" value={business.zip} onChange={set("zip")} error={errors.zip} />
        </Section>
      )}
    </div>
  );
}
