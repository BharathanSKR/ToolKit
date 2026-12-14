"use client";
// Recommendations grouped by problem, with the recommended plan on top.
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ToolCard } from "@/components/ToolCard";
import { Badge, LinkButton } from "@/components/ui";
import { businessTypes, problemCategories, budgets, labelFor } from "@/lib/config";
import { fromQuery, toQuery, type ClientProfile } from "@/lib/profileClient";
import { useMyTools } from "@/lib/myTools";
import { useLocked, useCanSave } from "@/components/SaveButton";
import { money, minutesText, SOFTWARE, type CardData } from "@/lib/display";
import testProfiles from "@/config/test_profiles.json";

type ProblemBlock = {
  category: string;
  label: string;
  picks: CardData[];
  considered: number;
  already_using: { id: string; name: string }[];
  none_found_reason: string | null;
};
type StackData = {
  steps: { order: number; tool: CardData; covers_labels: string[]; minutes: number | null; reason: string }[];
  total_monthly: number;
  total_setup: number;
  total_minutes: number;
  unknown_prices: string[];
  over_budget_by: number | null;
  warnings: string[];
};
type OwnWordsMatch = { tool: CardData; similarity: number; why: string; quote: string };
type Rec = { problems: ProblemBlock[]; stack: StackData; custom_problems?: { text: string; message: string; suggestions?: OwnWordsMatch[] }[] };

function Results() {
  const sp = useSearchParams();
  const profile = useMemo(() => fromQuery(sp), [sp]);
  const query = useMemo(() => toQuery(profile), [profile]);
  const demo = testProfiles.find((t) => t.id === sp.get("demo"));
  const [data, setData] = useState<Rec | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile.problems.length && !profile.custom_problems.length) {
      setError("Pick at least one problem first.");
      return;
    }
    setData(null);
    setError(null);
    fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: {
          business_type: profile.business_type ?? null,
          team_size: profile.team_size ?? null,
          budget: profile.budget ?? null,
          setup_by: profile.setup_by ?? null,
          software: profile.software,
          match_software: profile.match_software ?? true,
          problems: profile.problems,
          custom_problems: profile.custom_problems,
          business_description: profile.business_description ?? null,
        },
      }),
    })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Something went wrong.");
        setData(j);
      })
      .catch((e) => setError(e.message));
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const typeLabel = (id: string) => labelFor(businessTypes.map((b) => ({ id: b.id, label: b.short ?? b.label })), id);
  // "Something else" + a description, mapped to our closest type (a guess the owner can undo)
  const closest = profile.business_type && profile.business_type !== "all" && profile.business_description ? profile.business_type : null;
  const summary = [
    profile.business_description && (profile.business_type === "all" || closest)
      ? profile.business_description
      : profile.business_type && typeLabel(profile.business_type),
    profile.budget && labelFor(budgets, profile.budget),
    profile.software.length ? `Uses ${profile.software.map(SOFTWARE).join(", ")}` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="flex flex-col gap-8">
      {demo && (
        <p className="rise rounded-2xl bg-accent-soft p-4 text-base text-accent">
          <strong>Example:</strong> {demo.name}. Based on a real business we talked to.{" "}
          <Link href="/start" className="font-semibold underline">Try it with your own business →</Link>
        </p>
      )}

      <header className="rise">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Here&apos;s what we found for you</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {summary.map((s) => (
            <Badge key={s}>{s}</Badge>
          ))}
          <Link href={`/start?${query}&step=1`} className="min-h-11 content-center px-2 text-base font-semibold text-brand underline">
            Change answers
          </Link>
        </div>
      </header>

      {closest && (
        <p className="rise rounded-2xl bg-accent-soft p-4 text-base text-accent">
          We matched &ldquo;{profile.business_description}&rdquo; to <strong>{typeLabel(closest)}</strong>, the closest type we have, so you&apos;ll
          also see tools made for them.{" "}
          <Link href={`/results?${toQuery({ ...profile, business_type: "all" })}`} className="font-semibold underline">Show tools for any business instead</Link>
        </p>
      )}

      {error && (
        <div className="rounded-3xl border-2 border-line bg-paper p-6 text-center">
          <p className="text-lg">{error}</p>
          <LinkButton href="/start" className="mt-4">Start over</LinkButton>
        </div>
      )}

      {!data && !error && <Loading />}

      {data && (
        <>
          {data.stack.steps.length > 0 && <PlanSummary stack={data.stack} query={query} profile={profile} />}

          {data.problems.map((p) => {
            const icon = problemCategories.find((c) => c.id === p.category)?.icon;
            return (
              <section key={p.category} aria-labelledby={`h-${p.category}`} className="flex flex-col gap-4">
                <h2 id={`h-${p.category}`} className="flex items-center gap-3 font-display text-2xl font-bold">
                  <span aria-hidden className="grid h-11 w-11 place-items-center rounded-2xl bg-paper text-2xl shadow-sm">{icon}</span>
                  {p.label}
                </h2>
                {p.picks.length >= 2 && (
                  <Link href={`/compare?ids=${p.picks.map((t) => t.id).join(",")}&${query}`}
                    className="-mt-2 inline-flex min-h-11 items-center self-start text-base font-semibold text-brand underline">
                    Compare these {p.picks.length} side by side →
                  </Link>
                )}
                {p.already_using.length > 0 && (
                  <p className="rounded-2xl bg-good-soft p-4 text-base text-good">✓ You already use {p.already_using.map((u) => u.name).join(" and ")} for this.</p>
                )}
                {p.picks.map((t) => (
                  <ToolCard key={t.id} tool={t} query={query} profile={profile} />
                ))}
                {p.picks.length === 0 && !p.already_using.length && (
                  <div className="rounded-3xl border-2 border-dashed border-line bg-paper/60 p-5">
                    <p className="text-lg font-semibold">We haven&apos;t checked a tool for this yet.</p>
                    <p className="mt-1 text-base text-muted">
                      We only show tools we&apos;ve looked into, and we don&apos;t guess. We add new tools as we check them.
                      In the meantime, free advisors can help.
                    </p>
                    <Link href="/help" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand underline">
                      Get free help from a local advisor →
                    </Link>
                  </div>
                )}
              </section>
            );
          })}

          {(data.custom_problems ?? []).map((c) => (
            <section key={c.text} className="flex flex-col gap-4">
              <h2 className="flex items-center gap-3 font-display text-2xl font-bold">
                <span aria-hidden className="grid h-11 w-11 place-items-center rounded-2xl bg-paper text-2xl shadow-sm">✍️</span>
                &ldquo;{c.text}&rdquo;
              </h2>
              {c.suggestions?.length ? (
                <>
                  <p className="rounded-2xl bg-accent-soft p-4 text-base text-accent">
                    You described this in your own words, so we <strong>matched tools to what you wrote</strong>: we compared it with each
                    tool&apos;s description and double-checked every match. Take a closer look before you sign up.
                  </p>
                  {c.suggestions.map((s) => (
                    <div key={s.tool.id} className="flex flex-col gap-2">
                      <p className="text-base">
                        <span className="font-semibold">Why it might help:</span> {s.why}{" "}
                        <span className="text-muted">(From their description: &ldquo;{s.quote}&rdquo;)</span>
                      </p>
                      <ToolCard tool={s.tool} query={query} profile={profile} />
                    </div>
                  ))}
                  <Link href="/help" className="inline-flex min-h-11 items-center font-semibold text-brand underline">
                    Not quite right? A free local advisor can help →
                  </Link>
                </>
              ) : (
                <div className="rounded-3xl border-2 border-dashed border-line bg-paper/60 p-5">
                  <p className="text-lg font-semibold">We heard you. We won&apos;t guess at a tool for this.</p>
                  <p className="mt-1 text-base text-muted">{c.message} Until then, a free local advisor can point you in the right direction.</p>
                  <Link href="/help" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand underline">
                    Get free help from a local advisor →
                  </Link>
                </div>
              )}
            </section>
          ))}

        </>
      )}
    </div>
  );
}

function PlanSummary({ stack, query, profile }: { stack: StackData; query: string; profile: ClientProfile }) {
  const n = stack.steps.length;
  const { savePlan } = useMyTools();
  const [saving, setSaving] = useState<"idle" | "saving" | "error">("idle");
  const [savedTitle, setSavedTitle] = useState<string | null>(null);
  const canSave = useCanSave();
  const { busy, run } = useLocked();
  return (
    <section className="bg-sunrise rise overflow-hidden rounded-[2rem] text-white shadow-xl shadow-brand/25" aria-labelledby="plan-h">
      <div className="p-6">
        <p className="text-base font-semibold uppercase tracking-wider text-white/75">Your recommended plan</p>
        <h2 id="plan-h" className="mt-1 font-display text-2xl font-bold sm:text-3xl">
          {n === 1 ? "Start with 1 tool" : `${n} tools that work together`}
        </h2>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
          <Stat label="per month" value={stack.total_monthly === 0 ? "$0" : money(stack.total_monthly)} note={stack.unknown_prices.length ? "+ unknown" : undefined} />
          <Stat label="setup fees" value={money(stack.total_setup)} />
          <Stat label="to set up" value={minutesText(stack.total_minutes) ?? "-"} />
        </dl>
        <ol className="mt-5 grid gap-2">
          {stack.steps.map((s) => (
            <li key={s.order} className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-base font-bold text-brand-dark">{s.order}</span>
              <span className="flex-1">
                <span className="block font-semibold">{s.tool.name}</span>
                <span className="block text-sm text-white/80">{s.covers_labels.join(" · ")}</span>
              </span>
            </li>
          ))}
        </ol>
        {stack.over_budget_by && (
          <p className="mt-4 rounded-xl bg-white/15 p-3 text-base">⚠ About {money(stack.over_budget_by)}/month over your budget. You can start with step 1.</p>
        )}
      </div>
      <div className={`grid ${canSave ? "grid-cols-2" : "grid-cols-1"} border-t border-white/15`}>
        {!canSave ? null : savedTitle && !busy ? (
          <Link href="/account#plans" className="flex min-h-14 items-center justify-center gap-2 bg-black/10 text-lg font-semibold hover:bg-black/25">
            ★ Plan saved
          </Link>
        ) : (
          <button
            onClick={() =>
              run(async () => {
                setSaving("saving");
                try {
                  const plan = await savePlan(profile);
                  setSavedTitle(plan.title);
                  setSaving("idle");
                } catch {
                  setSaving("error");
                }
              })
            }
            disabled={busy}
            aria-busy={busy}
            className="flex min-h-14 items-center justify-center gap-2 bg-black/10 text-lg font-semibold hover:bg-black/25 disabled:cursor-wait disabled:opacity-70"
          >
            {saving === "saving" ? "Saving…" : saving === "error" ? "Couldn't save. Try again" : "☆ Save my plan"}
          </button>
        )}
        <Link href={`/stack?${query}`} className="flex min-h-14 items-center justify-center gap-2 border-l border-white/15 bg-black/15 text-lg font-semibold hover:bg-black/25">
          Step-by-step →
        </Link>
      </div>
    </section>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-white/10 p-3">
      <dd className="text-2xl font-bold">{value}</dd>
      <dt className="text-sm text-white/80">{label}{note ? ` ${note}` : ""}</dt>
    </div>
  );
}

function Loading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Finding your tools">
      <p className="text-lg text-muted">Checking our tools against your business…</p>
      <div className="skeleton h-56 rounded-[2rem]" />
      <div className="skeleton h-72 rounded-3xl" />
      <div className="skeleton h-72 rounded-3xl" />
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Results />
    </Suspense>
  );
}
