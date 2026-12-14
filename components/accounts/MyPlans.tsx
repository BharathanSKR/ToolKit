"use client";
// Saved plans on "My tools": a reminder: what you looked for, and the tools we suggested in setup order.
// No prices (they change); "Open these results again" re-runs the search with today's info.
import Link from "next/link";
import { apiFetch } from "@/lib/session";
import { toQuery, type ClientProfile } from "@/lib/profileClient";
import { useLocked } from "@/components/SaveButton";

export type Plan = {
  id: string; title: string; created_at: string; looked_for: string[];
  tools: { order: number; tool_id: string; tool_name: string; live?: boolean }[];
  profile: Partial<ClientProfile> & { business_type?: string | null; business_description?: string | null; budget?: string | null };
};

const linkFor = (p: Plan["profile"]) =>
  `/results?${toQuery({
    ...p,
    business_type: p.business_type ?? undefined,
    business_description: p.business_description ?? undefined,
    budget: p.budget ?? undefined,
    software: p.software ?? [],
    problems: p.problems ?? [],
    custom_problems: p.custom_problems ?? [],
  })}`;

export function MyPlans({ plans, onChanged }: { plans: Plan[]; onChanged: () => void }) {
  if (!plans.length) return null;
  return (
    <section id="plans" aria-label="My plans" className="scroll-mt-24">
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold"><span aria-hidden className="text-brand">🗺️</span>My plans <span className="text-lg font-semibold text-muted">({plans.length})</span></h2>
      <p className="text-base text-muted">A reminder of what you looked up and what we suggested.</p>
      <ul className="mt-3 grid gap-3">
        {plans.map((p) => <PlanCard key={p.id} plan={p} onChanged={onChanged} />)}
      </ul>
    </section>
  );
}

function PlanCard({ plan, onChanged }: { plan: Plan; onChanged: () => void }) {
  const { busy, run } = useLocked();
  const remove = () => {
    if (!confirm("Delete this plan? Your saved tools stay where they are.")) return;
    run(async () => {
      await apiFetch(`/api/me/plans/${plan.id}`, { method: "DELETE" });
      onChanged();
    });
  };
  return (
    <li className="rounded-3xl border-2 border-line bg-paper p-5">
      <p className="text-sm text-muted">{new Date(plan.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>
      <p className="mt-2 text-sm font-semibold uppercase tracking-wide text-muted">You looked for</p>
      <ul className="mt-1 flex flex-wrap gap-2">
        {plan.looked_for.map((x) => <li key={x} className="rounded-full bg-cream px-3 py-1 text-base">{x}</li>)}
      </ul>
      <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-muted">{plan.tools.length > 1 ? "Tools, in the order to set them up" : "Tool"}</p>
      <ol className="mt-2 grid gap-2">
        {plan.tools.map((t) => (
          <li key={t.order} className="flex items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand-dark">{t.order}</span>
            {t.live === false ? (
              <span className="text-lg text-muted">{t.tool_name} <span className="text-sm">(no longer listed)</span></span>
            ) : (
              <Link href={`/tool/${t.tool_id}`} className="text-lg font-semibold hover:text-brand">{t.tool_name}</Link>
            )}
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
        <Link href={linkFor(plan.profile)} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark">Open these results again</Link>
        <button onClick={remove} disabled={busy} className="min-h-11 rounded-xl px-3 text-base text-muted underline hover:text-ink disabled:opacity-60">
          {busy ? "Deleting…" : "Delete plan"}
        </button>
      </div>
    </li>
  );
}
