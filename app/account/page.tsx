"use client";
// "My tools": what the owner saved, what they use, and what they tried. No sign-up needed:
// it's tied to the invisible account their browser created on their first save.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, useHomeRedirect, useSession } from "@/lib/session";
import { useMyTools, type ListName } from "@/lib/myTools";
import { LinkButton, Badge } from "@/components/ui";
import { ListAction } from "@/components/SaveButton";
import { BusinessSignup } from "@/components/accounts/BusinessSignup";
import { MyBusinessCard } from "@/components/accounts/MyBusinessCard";
import { MyPlans, type Plan } from "@/components/accounts/MyPlans";
import { toQuery, type ClientProfile } from "@/lib/profileClient";
import { businessTypes, budgets, integrations, problemCategories, labelFor } from "@/lib/config";
import { money } from "@/lib/display";

type Summary = {
  id: string; name: string; vendor: string; one_line_description: string; price_monthly_min_usd: number | null;
  pricing_model: string; tool_kind: string; host_platform: string | null; trust: { score: number; unverified: boolean };
};
type Business = {
  name?: string | null;
  business_type: string | null; business_description: string | null; budget: string | null;
  software: string[]; problems: string[]; custom_problems: string[];
};
type Me = {
  signed_in: boolean;
  business: Business | null;
  tools: { tool_id: string; list: ListName; updated_at: string }[];
  tool_summaries: Record<string, Summary>;
  history: { tool_id: string; event: string; created_at: string }[];
};

const EVENT: Record<string, string> = {
  shortlisted: "Saved", unshortlisted: "Removed", started_using: "Started using", stopped_using: "Stopped using",
  clicked_try: "Opened the sign-up page for", requested_help: "Asked for help with", viewed: "Looked at",
};

const toProfile = (b: Business): ClientProfile => ({
  business_type: b.business_type ?? undefined,
  business_description: b.business_description ?? undefined,
  budget: b.budget ?? undefined,
  software: b.software ?? [],
  problems: b.problems ?? [],
  custom_problems: b.custom_problems ?? [],
});

export default function AccountPage() {
  const { session, loading, anonymous, email } = useSession();
  const [justCreated, setJustCreated] = useState(false);
  const [showSignup, setShowSignup] = useState(false); // the create-account form opens from a one-line banner
  const { lists, version, ready } = useMyTools();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [plans, setPlans] = useState<Plan[]>([]);
  const load = useCallback(() => {
    apiFetch<Me>("/api/me").then(setMe).catch((e) => setError(e.message));
    apiFetch<{ plans: Plan[] }>("/api/me/plans").then((r) => setPlans(r.plans)).catch(() => setPlans([]));
  }, []);
  // details (names, prices…) come from the server; which section a tool sits in comes from `lists`,
  // which updates the moment you tap. Re-load details after each confirmed change.
  useEffect(() => {
    if (session) load();
  }, [session, load, version]);

  const redirecting = useHomeRedirect("/account");
  if (loading || redirecting) return <div className="skeleton h-64 rounded-3xl" />;

  const empty = !session || (anonymous && ready && me && Object.keys(lists).length === 0 && plans.length === 0);
  if (empty && (!session || me)) {
    return (
      <div className="rise mx-auto max-w-xl pt-6 text-center">
        <p className="text-5xl" aria-hidden>☆</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold">Nothing saved yet</h1>
        <p className="mt-2 text-lg text-muted">Tap <strong>☆ Save</strong> on any tool, or <strong>Save my plan</strong> on your results. No sign-up needed.</p>
        <LinkButton href="/start" className="mt-6">Find my tools →</LinkButton>
        <p className="mt-6 text-base text-muted">Already have an account? <Link href="/login" className="font-semibold text-brand underline">Sign in</Link></p>
      </div>
    );
  }
  if (error) return <p className="rounded-2xl bg-bad-soft p-4 text-bad">{error}</p>;
  if (!me) return <div className="skeleton h-64 rounded-3xl" />;

  const profile = me.business ? toProfile(me.business) : null;
  const q = profile ? toQuery(profile) : "";
  const byList = (l: ListName) =>
    Object.entries(lists).filter(([id, list]) => list === l && me.tool_summaries[id]).map(([tool_id]) => ({ tool_id }));
  const using = byList("using");
  const saved = byList("shortlist");
  const stopped = byList("stopped");
  const monthly = [...using, ...saved].reduce((a, t) => a + (me.tool_summaries[t.tool_id].price_monthly_min_usd ?? 0), 0);

  const answers = profile
    ? [
        profile.business_type === "all" && profile.business_description ? profile.business_description : profile.business_type ? labelFor(businessTypes.map((b) => ({ id: b.id, label: b.short ?? b.label })), profile.business_type) : null,
        profile.budget ? labelFor(budgets, profile.budget) : null,
        profile.software.length ? `Uses ${profile.software.map((s) => labelFor(integrations, s)).join(", ")}` : null,
      ].filter(Boolean)
    : [];

  return (
    <div className="flex flex-col gap-8">
      <header className="rise">
        <h1 className="font-display text-3xl font-extrabold sm:text-4xl">My tools</h1>
        <p className="mt-2 text-lg text-muted">
          {plans.length > 0 ? `${plans.length} plan${plans.length === 1 ? "" : "s"} · ` : ""}{using.length} in use · {saved.length} saved{monthly > 0 ? ` · about ${money(Math.round(monthly))}/month if you use them all` : ""}
        </p>
        {justCreated && (
          <p className="rise mt-3 rounded-2xl bg-good-soft p-4 text-base text-good" role="status">
            ✓ <strong>Your account is ready.</strong> Sign in with {email} on any device to see your tools.
          </p>
        )}
      </header>

      {anonymous ? (
        // a one-line reminder, so their tools come first; tapping it opens the form right here
        <section className="-mt-4 rounded-2xl border-2 border-sun bg-accent-soft/60 px-4 py-3" aria-label="Create an account">
          <p className="text-base text-accent">
            <span aria-hidden>📱 </span>Saved on this device only.{" "}
            <button type="button" onClick={() => setShowSignup((v) => !v)} aria-expanded={showSignup}
              className="relative font-semibold underline after:absolute after:-inset-x-2 after:-inset-y-3 after:content-['']">
              {showSignup ? "Not now" : "Keep them on any device →"}
            </button>
            <span className="text-muted">
              {" · "}Already have an account?{" "}
              <Link href="/login" className="relative font-semibold text-brand underline after:absolute after:-inset-x-2 after:-inset-y-3 after:content-['']">Sign in</Link>
            </span>
          </p>
          {showSignup && (
            <div className="rise mt-3 border-t border-sun/60 pt-4">
              <p className="mb-4 text-base text-muted">
                Create a free account and everything here comes with you. Nothing to redo.
              </p>
              <BusinessSignup submitLabel="Create my account" onDone={() => { setJustCreated(true); setShowSignup(false); load(); }} />
            </div>
          )}
        </section>
      ) : (
        <MyBusinessCard business={me.business} email={email} onSaved={load} />
      )}

      {profile && (profile.problems.length > 0 || profile.custom_problems.length > 0) && (
        <section className="rounded-3xl border-2 border-line bg-paper p-5">
          <h2 className="font-display text-xl font-bold">What you asked for</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {profile.problems.map((p) => <Badge key={p}>{problemCategories.find((c) => c.id === p)?.icon} {labelFor(problemCategories, p)}</Badge>)}
            {profile.custom_problems.map((c) => <Badge key={c} tone="accent">✍️ &ldquo;{c}&rdquo;</Badge>)}
          </div>
          {answers.length > 0 && <p className="mt-2 text-base text-muted">{answers.join(" · ")}</p>}
          <Link href={`/results?${q}`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand underline">See my recommendations again →</Link>
        </section>
      )}

      <MyPlans plans={plans} onChanged={load} />

      <CompareGroups lists={lists} summaries={me.tool_summaries} query={q} />

      <ToolList title="Tools you use" icon="✓" rows={using} summaries={me.tool_summaries} query={q}
        empty="When you start using a tool, tap “I'm using this” on its page and we'll build your next suggestions around it."
        actions={(id) => (
          <>
            <ListAction toolId={id} list="stopped" label="I stopped using it" />
            <ListAction toolId={id} list={null} label="Remove" />
          </>
        )} />

      <ToolList title="Saved" icon="★" rows={saved} summaries={me.tool_summaries} query={q}
        empty="Nothing saved right now."
        actions={(id) => (
          <>
            <ListAction toolId={id} list="using" label="I'm using this" primary />
            <ListAction toolId={id} list={null} label="Remove" />
          </>
        )} />

      {stopped.length > 0 && (
        <ToolList title="Tried, then stopped" icon="↩" rows={stopped} summaries={me.tool_summaries} query={q} muted
          actions={(id) => (
            <>
              <ListAction toolId={id} list="using" label="I'm using it again" />
              <ListAction toolId={id} list={null} label="Remove" />
            </>
          )} />
      )}

      <section className="rounded-3xl border-2 border-dashed border-line p-5">
        <h2 className="font-display text-xl font-bold">Is it saving you time?</h2>
        <p className="mt-1 text-base text-muted">After 30 days with a tool, we&apos;ll ask how it&apos;s going. Your answer helps other businesses like yours pick the right tools.</p>
      </section>

      {me.history.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-bold">Recent activity</h2>
          <ul className="mt-3 grid gap-2 text-base">
            {me.history.slice(0, 10).map((h, i) => (
              <li key={i} className="flex gap-3">
                <span className="w-20 shrink-0 text-sm text-muted">{new Date(h.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                <span>{EVENT[h.event] ?? h.event} <strong>{me.tool_summaries[h.tool_id]?.name ?? h.tool_id}</strong></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** "Compare your tools for: missed calls (3)": only tools you saved or use, grouped by the task they solve. */
function CompareGroups({ lists, summaries, query }: { lists: Record<string, ListName>; summaries: Record<string, Summary & { problem_categories?: string[] }>; query: string }) {
  const groups = problemCategories
    .map((c) => ({
      id: c.id,
      label: c.label,
      icon: c.icon,
      ids: Object.entries(lists)
        .filter(([id, l]) => l !== "stopped" && summaries[id]?.problem_categories?.includes(c.id))
        .map(([id]) => id)
        .slice(0, 3),
    }))
    .filter((g) => g.ids.length >= 2);
  if (!groups.length) return null;
  return (
    <section aria-label="Compare" className="rounded-3xl border-2 border-line bg-paper p-5">
      <h2 className="font-display text-xl font-bold">Compare your tools</h2>
      <p className="text-base text-muted">Side by side, for tools that do the same job.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {groups.map((g) => (
          <Link key={g.id} href={`/compare?ids=${g.ids.join(",")}${query ? `&${query}` : ""}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-line px-4 font-semibold hover:border-brand">
            <span aria-hidden>{g.icon}</span>{g.label} ({g.ids.length})
          </Link>
        ))}
      </div>
    </section>
  );
}

function ToolList({ title, icon, rows, summaries, query, empty, actions, muted }: {
  title: string; icon: string; rows: { tool_id: string }[]; summaries: Record<string, Summary>; query: string;
  empty?: string; actions: (id: string) => React.ReactNode; muted?: boolean;
}) {
  return (
    <section aria-label={title}>
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold"><span aria-hidden className="text-brand">{icon}</span>{title} <span className="text-lg font-semibold text-muted">({rows.length})</span></h2>
      {rows.length === 0 && empty && <p className="mt-2 text-base text-muted">{empty}</p>}
      <ul className="mt-3 grid gap-3">
        {rows.map(({ tool_id }) => {
          const t = summaries[tool_id];
          return (
            <li key={tool_id} className={`rounded-3xl border-2 border-line bg-paper p-4 ${muted ? "opacity-75" : ""}`}>
              <Link href={`/tool/${t.id}${query ? `?${query}` : ""}`} className="text-xl font-bold hover:text-brand">{t.name}</Link>
              <p className="text-sm text-muted">by {t.vendor}</p>
              <p className="mt-1 text-base">{t.one_line_description}</p>
              <p className="mt-2 flex flex-wrap gap-2 text-sm">
                <Badge>{t.price_monthly_min_usd === null ? (t.pricing_model === "quote" ? "Ask them for a price" : "Price not posted") : t.price_monthly_min_usd === 0 ? "Free to start" : `From ${money(t.price_monthly_min_usd)}/mo`}</Badge>
                <Badge tone={t.trust.unverified ? "bad" : t.trust.score >= 70 ? "good" : "warn"}>{t.trust.unverified ? "Unverified" : `Trust ${t.trust.score}`}</Badge>
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Link href={`/tool/${t.id}${query ? `?${query}` : ""}#get-started`} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark">How to start</Link>
                {actions(tool_id)}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
