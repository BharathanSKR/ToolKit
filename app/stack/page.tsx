"use client";
// The step-by-step plan: the recommended tools in the order to set them up, why that order,
// how they connect, totals, and things to know. Same answers (in the link) as the results page.
import { SBA } from "@/lib/sba";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { fromQuery, toQuery, type ClientProfile } from "@/lib/profileClient";
import { money, minutesText, type CardData } from "@/lib/display";
import { LinkButton } from "@/components/ui";
import { SaveButton, useCanSave, useLocked } from "@/components/SaveButton";
import { useMyTools } from "@/lib/myTools";

type Step = { order: number; tool: CardData; covers_labels: string[]; minutes: number | null; reason: string };
type Conn = { a: string; b: string; level: string; text: string; needed: boolean; why: string | null };
type Stack = {
  steps: Step[]; total_monthly: number; total_setup: number; total_minutes: number;
  unknown_prices: string[]; over_budget_by: number | null; connections: Conn[]; warnings: string[];
};

const LINK: Record<string, { icon: string; tone: string; label: string }> = {
  direct: { icon: "🔗", tone: "text-good bg-good-soft", label: "Connect directly" },
  hub: { icon: "🔗", tone: "text-good bg-good-soft", label: "Connect through your software" },
  connector: { icon: "🔌", tone: "text-warn bg-warn-soft", label: "Can be linked with a connector" },
  developer: { icon: "🛠️", tone: "text-warn bg-warn-soft", label: "Needs someone technical" },
  none: { icon: "✍️", tone: "text-bad bg-bad-soft", label: "Copy things by hand" },
  nothing_to_connect: { icon: "🧩", tone: "text-muted bg-cream", label: "Works on its own" },
};

function StackPlan() {
  const sp = useSearchParams();
  const profile = useMemo(() => fromQuery(sp), [sp]);
  const query = useMemo(() => toQuery(profile), [profile]);
  const [stack, setStack] = useState<Stack | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile.problems.length && !profile.custom_problems.length) return setError("Pick at least one task first.");
    fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: {
          business_type: profile.business_type ?? null, budget: profile.budget ?? null, software: profile.software,
          match_software: profile.match_software ?? true, problems: profile.problems, custom_problems: profile.custom_problems,
          business_description: profile.business_description ?? null,
        },
      }),
    })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Something went wrong.");
        setStack(j.stack);
      })
      .catch((e) => setError(e.message));
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = (id: string) => stack?.steps.find((s) => s.tool.id === id)?.tool.name ?? id;

  return (
    <div className="flex flex-col gap-8">
      <Link href={`/results?${query}`} className="inline-flex min-h-11 items-center gap-1 text-lg font-medium text-brand">‹ Back to your results</Link>

      {error && (
        <div className="rounded-3xl border-2 border-line bg-paper p-6 text-center">
          <p className="text-lg">{error}</p>
          <LinkButton href="/start" className="mt-4">Start over</LinkButton>
        </div>
      )}
      {!stack && !error && <div className="skeleton h-96 rounded-3xl" aria-busy="true" aria-label="Building your plan" />}

      {stack && stack.steps.length === 0 && (
        <div className="rounded-3xl border-2 border-dashed border-line bg-paper p-6 text-center">
          <p className="text-lg font-semibold">We don&apos;t have a plan for this search yet.</p>
          <p className="mt-1 text-base text-muted">We only suggest tools we&apos;ve checked. A free local advisor can help in the meantime.</p>
          <LinkButton href="/help" className="mt-4">Get free help</LinkButton>
        </div>
      )}

      {stack && stack.steps.length > 0 && (
        <>
          <header className="rise">
            <h1 className="font-display text-3xl font-extrabold sm:text-4xl">Your step-by-step plan</h1>
            <p className="mt-2 text-lg text-muted">
              {stack.steps.length > 1 ? "Set these up in this order. Later tools build on earlier ones." : "One tool covers what you asked for."}
            </p>
            <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
              <Total label="per month" value={stack.total_monthly ? money(stack.total_monthly) : "$0"} note={stack.unknown_prices.length ? "+ prices to ask about" : undefined} />
              <Total label="setup fees" value={money(stack.total_setup)} />
              <Total label="to set up" value={minutesText(stack.total_minutes) ?? "-"} />
            </dl>
          </header>

          <ol className="relative grid gap-5" aria-label="Steps">
            {stack.steps.map((s, i) => {
              const links = stack.connections.filter((c) => c.needed && (c.a === s.tool.id || c.b === s.tool.id))
                .filter((c) => {
                  const other = c.a === s.tool.id ? c.b : c.a;
                  return stack.steps.findIndex((x) => x.tool.id === other) < i; // only links to earlier steps
                });
              const price = s.tool.price_monthly_min_usd === null ? (s.tool.tool_kind === "built_in_feature" ? "Comes with your software" : "Price: ask them")
                : s.tool.price_monthly_min_usd === 0 ? "Free to start" : `From ${money(s.tool.price_monthly_min_usd)}/month`;
              return (
                <li key={s.order} className="rise relative flex gap-4">
                  {/* the numbered timeline needs room; on a phone the step number sits inside the card instead */}
                  <div className="hidden flex-col items-center sm:flex">
                    <span className="bg-sunrise grid h-12 w-12 shrink-0 place-items-center rounded-full text-xl font-extrabold text-white shadow-md">{s.order}</span>
                    {i < stack.steps.length - 1 && <span aria-hidden className="mt-2 w-1 flex-1 rounded-full bg-line" />}
                  </div>
                  <article className="min-w-0 flex-1 rounded-3xl border-2 border-line bg-paper p-5 shadow-[0_10px_30px_-18px_rgba(194,65,12,0.35)]">
                    <p className="mb-2 flex items-center gap-2 sm:hidden">
                      <span className="bg-sunrise grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg font-extrabold text-white shadow-md">{s.order}</span>
                      <span className="text-sm font-bold uppercase tracking-wide text-muted">Step {s.order} of {stack.steps.length}</span>
                    </p>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link href={`/tool/${s.tool.id}?${query}`} className="text-2xl font-bold hover:text-brand">{s.tool.name}</Link>
                        <p className="text-sm text-muted">by {s.tool.vendor}</p>
                      </div>
                      {s.tool.trust.unverified && <span className="rounded-full bg-bad-soft px-3 py-1 text-sm font-semibold text-bad">⚠ Unverified</span>}
                    </div>
                    <p className="mt-3 rounded-2xl bg-accent-soft px-4 py-3 text-base font-medium text-accent">{s.reason}</p>
                    <p className="mt-3 flex flex-wrap gap-2 text-sm">
                      {s.covers_labels.map((c) => <span key={c} className="rounded-full bg-cream px-3 py-1">{c}</span>)}
                    </p>
                    <p className="mt-3 text-base text-muted">{[s.minutes ? `About ${minutesText(s.minutes)} to set up` : null, price].filter(Boolean).join(" · ")}</p>
                    {links.length > 0 && (
                      <ul className="mt-3 grid gap-1 text-base">
                        {links.map((c) => (
                          <li key={c.a + c.b} className={`rounded-xl px-3 py-2 ${LINK[c.level]?.tone ?? ""}`}>
                            <span aria-hidden className="mr-1">{LINK[c.level]?.icon}</span>{c.text}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link href={`/tool/${s.tool.id}?${query}#get-started`} className="inline-flex min-h-12 items-center rounded-2xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark">
                        How to set this up →
                      </Link>
                      <SaveButton toolId={s.tool.id} profile={profile} />
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>

          {stack.connections.some((c) => c.needed) && (
            <section aria-labelledby="link-h" className="rounded-3xl bg-paper p-5">
              <h2 id="link-h" className="font-display text-2xl font-bold">How your tools work together</h2>
              <ul className="mt-3 grid gap-2">
                {stack.connections.filter((c) => c.needed).map((c) => (
                  <li key={c.a + c.b} className={`rounded-2xl px-4 py-3 ${LINK[c.level]?.tone ?? ""}`}>
                    <p className="font-semibold"><span aria-hidden className="mr-1">{LINK[c.level]?.icon}</span>{name(c.a)} + {name(c.b)}: {LINK[c.level]?.label}</p>
                    <p className="text-base">{c.why ? `So ${c.why}. ` : ""}{c.text}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {stack.warnings.length > 0 && (
            <section aria-labelledby="know-h" className="rounded-3xl border-2 border-warn/30 bg-warn-soft p-5">
              <h2 id="know-h" className="font-display text-xl font-bold text-warn">Things to know</h2>
              <ul className="mt-2 grid gap-1 text-base text-warn">
                {stack.warnings.map((w) => <li key={w}>• {w}</li>)}
              </ul>
            </section>
          )}

          <SavePlanBar profile={profile} />

          <section className="rounded-3xl border-2 border-dashed border-line p-5 text-center">
            <p className="text-lg font-semibold">Want a hand setting things up?</p>
            <p className="mt-1 text-base text-muted">
              Small Business Development Centers and SCORE mentors are free, backed by the U.S. Small Business Administration (SBA),
              and can walk you through this plan.
            </p>
            <div className="mt-3 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
              <a href={SBA.localHelp} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center rounded-2xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark">Find a free advisor near you ↗</a>
              <LinkButton href="/help" variant="secondary">See all free help</LinkButton>
            </div>
          </section>
        </>
      )}
    </div>
  );

}

function SavePlanBar({ profile }: { profile: ClientProfile }) {
  const canSave = useCanSave();
  const { savePlan } = useMyTools();
  const { busy, run } = useLocked();
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!canSave) return null;
  return saved ? (
    <LinkButton href="/account#plans" className="w-full">★ Plan saved. See My tools</LinkButton>
  ) : (
    <button
      disabled={busy}
      onClick={() => run(async () => {
        setFailed(false);
        try {
          await savePlan(profile);
          setSaved(true);
        } catch {
          setFailed(true);
        }
      })}
      className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-dark disabled:cursor-wait disabled:opacity-60"
    >
      {busy ? "Saving…" : failed ? "Couldn't save. Try again" : "☆ Save my plan"}
    </button>
  );
}

function Total({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border-2 border-line bg-paper px-1 py-3">
      <dd className="text-xl font-extrabold sm:text-2xl">{value}</dd>
      <dt className="text-sm text-muted">{label}{note ? ` ${note}` : ""}</dt>
    </div>
  );
}

export default function StackPage() {
  return (
    <Suspense fallback={null}>
      <StackPlan />
    </Suspense>
  );
}
