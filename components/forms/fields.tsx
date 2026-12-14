"use client";
// Form fields shared by the admin console, vendor dashboard and business profile.
// Unknown / empty values get an amber "unknown" highlight so gaps are visible at a glance;
// an `error` shows in red right under the field.
import type { ReactNode } from "react";

export const isUnknown = (v: unknown) =>
  v === null || v === undefined || v === "" || v === "unknown" ||
  (Array.isArray(v) && (v.length === 0 || (v.length === 1 && v[0] === "unknown")));

const box = (unknown: boolean, error?: string) =>
  `w-full rounded-xl border-2 bg-paper px-3 py-2 text-base outline-none focus:border-brand ${
    error ? "border-bad bg-bad-soft/40" : unknown ? "border-amber-300 bg-amber-50" : "border-line"
  }`;

function Label({ label, unknown, hint, error, children }: { label: string; unknown: boolean; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1">
      <span className="flex items-center gap-2 text-sm font-semibold text-ink">
        {label}
        {unknown && !error && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold uppercase text-amber-800">unknown</span>}
      </span>
      {children}
      {error ? <span className="text-sm font-semibold text-bad" role="alert">⚠ {error}</span> : hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** Turn issue strings ("vendor.name: Required", "integrations.1: Invalid option") into { "vendor.name": "Required", "integrations": ... }. */
export function fieldErrors(lines: string[] | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of lines ?? []) {
    const i = l.indexOf(":");
    if (i === -1) continue;
    const path = l.slice(0, i).trim().replace(/\.\d+.*$/, "");
    if (!out[path]) out[path] = l.slice(i + 1).trim().replace(/^Invalid input:\s*/, "");
  }
  return out;
}

type Common = { label: string; hint?: string; error?: string };

export function TextField({ label, value, onChange, hint, multiline, type = "text", required, error }: Common & {
  value: string | null | undefined; onChange: (v: string | null) => void; multiline?: boolean; type?: string; required?: boolean;
}) {
  const u = !required && isUnknown(value);
  return (
    <Label label={label} unknown={u} hint={hint} error={error}>
      {multiline ? (
        <textarea rows={3} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={box(u, error)} />
      ) : (
        <input type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={`${box(u, error)} min-h-11`} />
      )}
    </Label>
  );
}

export function NumberField({ label, value, onChange, hint, error }: Common & { value: number | null | undefined; onChange: (v: number | null) => void }) {
  const u = value === null || value === undefined;
  return (
    <Label label={label} unknown={u} hint={hint} error={error}>
      <input type="number" step="any" min={0} value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className={`${box(u, error)} min-h-11`} />
    </Label>
  );
}

export function SelectField({ label, value, onChange, options, allowEmpty, hint, error }: Common & {
  value: string | null | undefined; onChange: (v: string | null) => void; options: { id: string; label: string }[]; allowEmpty?: boolean;
}) {
  const u = isUnknown(value);
  return (
    <Label label={label} unknown={u} hint={hint} error={error}>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={`${box(u, error)} min-h-11`}>
        {allowEmpty && <option value="">None</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
    </Label>
  );
}

export function MultiField({ label, value, onChange, options, hint, error }: Common & {
  value: string[] | undefined; onChange: (v: string[]) => void; options: { id: string; label: string }[];
}) {
  const v = value ?? [];
  const u = isUnknown(v);
  return (
    <Label label={label} unknown={u} hint={hint} error={error}>
      <div className={`flex flex-wrap gap-2 rounded-xl border-2 p-2 ${error ? "border-bad bg-bad-soft/40" : u ? "border-amber-300 bg-amber-50" : "border-line bg-paper"}`}>
        {options.map((o) => {
          const on = v.includes(o.id);
          return (
            <button type="button" key={o.id} onClick={() => onChange(on ? v.filter((x) => x !== o.id) : [...v, o.id])}
              className={`min-h-9 rounded-full border px-3 text-sm font-medium ${on ? "border-brand bg-brand text-white" : "border-line bg-cream text-ink hover:border-brand"}`}>
              {o.label}
            </button>
          );
        })}
      </div>
    </Label>
  );
}

/** A list of strings, one per line. */
export function LinesField({ label, value, onChange, hint, error }: Common & { value: string[] | undefined; onChange: (v: string[]) => void }) {
  const u = isUnknown(value);
  return (
    <Label label={label} unknown={u} hint={hint} error={error}>
      <textarea rows={4} value={(value ?? []).join("\n")}
        onChange={(e) => onChange(e.target.value.split("\n").map((s) => s.trimStart()).filter((s, i, a) => s || i < a.length - 1))}
        className={box(u, error)} />
    </Label>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-line bg-paper p-4">
      <legend className="px-2 font-display text-lg font-bold">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export const opts = (list: string[]) => list.map((x) => ({ id: x, label: x.replace(/_/g, " ") }));
