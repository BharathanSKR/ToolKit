"use client";
// Small shared pieces for admin pages.
import type { ReactNode } from "react";

export const TYPE_LABEL: Record<string, string> = {
  add_tool: "New tool",
  update_tool: "Tool update",
  remove_tool: "Remove tool",
  claim_vendor: "Ownership claim",
  add_vendor: "New company",
  update_vendor: "Company update",
};
export const ORIGIN_LABEL: Record<string, string> = {
  discovery: "Found by search",
  admin_url: "Pasted link",
  vendor: "From vendor",
  refresh: "Price re-check",
  admin: "Admin",
};

export function ErrorBox({ error, fields }: { error: string | null; fields?: string[] }) {
  if (!error) return null;
  return (
    <div className="rounded-2xl bg-bad-soft p-4 text-base text-bad" role="alert">
      <p className="font-semibold">{error}</p>
      {fields && fields.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-sm">
          {fields.map((f) => <li key={f}>{f}</li>)}
        </ul>
      )}
    </div>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex flex-wrap gap-3 border-t border-line bg-cream/95 px-4 py-3 backdrop-blur">{children}</div>;
}

export function Btn({ children, tone = "primary", ...rest }: { children: ReactNode; tone?: "primary" | "danger" | "plain" } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = {
    primary: "bg-brand text-white hover:bg-brand-dark",
    danger: "border-2 border-bad text-bad hover:bg-bad-soft",
    plain: "border-2 border-line bg-paper text-ink hover:border-brand",
  }[tone];
  return (
    <button className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 font-semibold disabled:opacity-50 ${cls}`} {...rest}>
      {children}
    </button>
  );
}

export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
