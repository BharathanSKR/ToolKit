"use client";
// The tool page body. Reads the owner's profile from the URL (if they came from results) to say
// how it fits *their* setup. Sections follow CLAUDE.md: trust breakdown, what it can see
// (right above How to get started), Try it / Set it up yourself / Get help.
import { SBA } from "@/lib/sba";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge, TrustMeter, ReasonLine, Button } from "@/components/ui";
import { compatWithOwner } from "@/lib/compat";
import { dataAccess, integrations, labelFor, problemCategories } from "@/lib/config";
import { fromQuery, toQuery } from "@/lib/profileClient";
import { money, priceLines, minutesText } from "@/lib/display";
import { useSession, apiFetch } from "@/lib/session";
import { SaveButton, UsingButton } from "@/components/SaveButton";
import type { Tool } from "@/lib/schema";
import type { Trust } from "@/lib/trust";

const SEE_ICON: Record<string, string> = {
  customers: "👥", sales: "💵", payments: "💳", calendar: "📅", messages: "💬", inventory: "📦", employees: "🧑‍🔧", none: "🙈", unknown: "❓",
};
const sw = (id: string) => labelFor(integrations, id);

type ToolProp = Tool & { vendor_id?: string; source?: string };

function Detail({ tool, trust }: { tool: ToolProp; trust: Trust }) {
  const sp = useSearchParams();
  const profile = useMemo(() => fromQuery(sp), [sp]);
  const hasProfile = profile.problems.length > 0 || profile.software.length > 0;
  const query = toQuery(profile);
  const compat = hasProfile ? compatWithOwner(tool, profile.software, []) : null;
  const price = priceLines(tool);
  const host = tool.host_platform ? sw(tool.host_platform) : null;
  const ownsHost = !!tool.host_platform && profile.software.includes(tool.host_platform);
  const totalMinutes = tool.setup_steps.reduce((a, s) => a + (s.est_minutes ?? 0), 0) || tool.setup_minutes;
  const sees = tool.data_access.length ? tool.data_access : ["unknown"];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href={hasProfile ? `/results?${query}` : "/start"} className="inline-flex min-h-11 items-center gap-1 text-lg font-medium text-brand">
          ‹ {hasProfile ? "Back to your results" : "Find tools for your business"}
        </Link>
      </div>

      {/* Header */}
      <header className="rise">
        <div className="flex flex-wrap gap-2">
          {tool.tool_kind === "built_in_feature" && host && <Badge tone="accent">{ownsHost ? `Already in your ${host}. Just turn it on` : `Built into ${host}`}</Badge>}
          {tool.tool_kind === "marketplace_addon" && host && <Badge tone="accent">{ownsHost ? `Add-on for your ${host}` : `Add-on for ${host}`}</Badge>}
          {tool.tool_kind === "general_assistant" && <Badge>General AI assistant</Badge>}
          {tool.problem_categories.map((p) => <Badge key={p}>{problemCategories.find((c) => c.id === p)?.icon} {labelFor(problemCategories, p)}</Badge>)}
        </div>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-4xl font-bold leading-tight">{tool.name}</h1>
            <p className="text-lg text-muted">by {tool.vendor.name}{tool.website_url && <> · <a href={tool.website_url} target="_blank" rel="noopener noreferrer" className="underline">their website ↗</a></>}</p>
          </div>
          <TrustMeter score={trust.score} unverified={trust.unverified} size="lg" />
        </div>
        <p className="mt-4 text-xl">{tool.one_line_description}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <SaveButton toolId={tool.id} profile={hasProfile ? profile : null} size="lg" />
          <UsingButton toolId={tool.id} profile={hasProfile ? profile : null} />
        </div>
        {trust.unverified && (
          <p className="mt-4 rounded-2xl border-2 border-bad/30 bg-bad-soft p-4 text-base text-bad">
            <strong>⚠ Unverified: proceed with caution.</strong> {trust.unverified_reasons.join(" ")} We still show it so you can decide, but check them out before you sign up.
          </p>
        )}
      </header>

      {/* Quick facts */}
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Quick facts">
        <Fact title="What it costs">
          <p className="text-lg font-semibold">{price.main}</p>
          <p className="text-base text-muted">{price.setup}</p>
          {tool.price_monthly_max_usd !== null && tool.price_monthly_min_usd !== null && tool.price_monthly_max_usd > tool.price_monthly_min_usd && (
            <p className="text-base text-muted">Up to {money(tool.price_monthly_max_usd)}/month</p>
          )}
        </Fact>
        <Fact title="Works with">
          {compat ? <p className="text-base font-medium">{compat.text}</p> : tool.integrations.length ? (
            <p className="text-base">{tool.integrations.filter((x) => x !== "paper_none").map(sw).join(", ")}</p>
          ) : <p className="text-base text-muted">We haven&apos;t confirmed what it connects to.</p>}
          {tool.connects_via?.includes("zapier") && <p className="text-sm text-muted">Also connects through Zapier.</p>}
        </Fact>
        <Fact title="Setting it up">
          <p className="text-lg font-semibold">{tool.setup_difficulty === "easy" ? "Easy to do yourself" : tool.setup_difficulty === "medium" ? "Takes some setup" : "You'll want help"}</p>
          {totalMinutes ? <p className="text-base text-muted">About {minutesText(totalMinutes)}</p> : null}
        </Fact>
      </section>

      {tool.pricing_plans.length > 0 && (
        <section>
          <h2 className="font-display text-2xl font-bold">Plans</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {tool.pricing_plans.map((p) => (
              <li key={p.name} className="rounded-2xl border border-line bg-paper p-4">
                <p className="font-semibold">{p.name}</p>
                <p className="text-lg">{p.price_monthly_usd === null ? "Ask them" : p.price_monthly_usd === 0 ? "Free" : `${money(p.price_monthly_usd)}/month`}</p>
              </li>
            ))}
          </ul>
          {tool.pricing_source_url && <a href={tool.pricing_source_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-base text-brand underline">See their pricing page ↗</a>}
        </section>
      )}

      {/* Trust breakdown */}
      <section aria-labelledby="trust-h">
        <h2 id="trust-h" className="font-display text-2xl font-bold">Can I trust it? <span className="text-muted">{trust.score}/100</span></h2>
        <p className="mt-1 text-base text-muted">Tap a part to see why. Anything we couldn&apos;t confirm lowers the score. We don&apos;t guess.</p>
        <div className="mt-4 grid gap-3">
          {trust.parts.map((p) => (
            <details key={p.id} className="group rounded-2xl border-2 border-line bg-paper p-4 open:border-brand/40">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-4">
                <span className="flex-1">
                  <span className="block text-lg font-semibold">{p.label}</span>
                  {!p.checked && <span className="text-sm text-muted">Not checked yet</span>}
                </span>
                {p.score === null ? (
                  <span className="text-sm text-muted">Not counted</span>
                ) : (
                  <span className="flex items-center gap-3">
                    <span className="hidden h-2.5 w-28 overflow-hidden rounded-full bg-line sm:block" aria-hidden>
                      <span className="block h-full rounded-full" style={{ width: `${p.score}%`, background: p.score >= 70 ? "#166534" : p.score >= 40 ? "#b45309" : "#9f1d1d" }} />
                    </span>
                    <span className="w-14 text-right text-lg font-bold">{p.score}</span>
                  </span>
                )}
                <span aria-hidden className="text-xl text-brand transition group-open:rotate-90">›</span>
              </summary>
              <ul className="mt-3 grid gap-2 text-base">{p.reasons.map((r) => <ReasonLine key={r} text={r} />)}</ul>
              {p.sources.length > 0 && (
                <p className="mt-3 flex flex-wrap gap-3 text-sm">
                  {p.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="text-brand underline">{s.label} ↗</a>)}
                </p>
              )}
            </details>
          ))}
        </div>
        <p className="mt-4 rounded-2xl bg-cream p-4 text-base">
          <span aria-hidden>🛡️ </span>Before you connect any new tool to your business, read the{" "}
          <a href={SBA.cybersecurity} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline">SBA&apos;s short guide to protecting your business data ↗</a>
          . It covers simple steps like turning on two-step sign-in and keeping backups.
        </p>
        {tool.last_verified && <p className="mt-3 text-sm text-muted">Last checked {new Date(tool.last_verified).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.</p>}
      </section>

      {/* What it can see: directly above How to get started */}
      <section aria-labelledby="see-h" className="rounded-3xl bg-paper p-5">
        <h2 id="see-h" className="font-display text-2xl font-bold">What it can see</h2>
        {sees.includes("unknown") ? (
          <p className="mt-2 rounded-2xl bg-warn-soft p-4 text-base text-warn">❓ We couldn&apos;t confirm what this tool can see. Ask before connecting.</p>
        ) : (
          <>
            <p className="mt-1 text-base text-muted">Once you connect it, this tool can see:</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {sees.map((d) => <li key={d} className="rounded-full bg-cream px-4 py-2 text-base font-medium"><span aria-hidden>{SEE_ICON[d]}</span> {labelFor(dataAccess, d)}</li>)}
            </ul>
          </>
        )}
      </section>

      <GetStarted tool={tool} profileType={profile.business_type ?? null} host={host} />

      <section className="rounded-3xl border-2 border-dashed border-line p-5 text-center">
        <p className="text-lg font-semibold">Results from businesses like yours: coming soon</p>
        <p className="mt-1 text-base text-muted">After 30 days we&apos;ll ask if it&apos;s saving you time. Your answer helps other businesses like yours.</p>
      </section>

      <ManageBar tool={tool} />
    </div>
  );
}

function Fact({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <p className="text-sm font-semibold uppercase tracking-wide text-muted">{title}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function GetStarted({ tool, profileType, host }: { tool: ToolProp; profileType: string | null; host: string | null }) {
  const [open, setOpen] = useState<"setup" | "help" | null>(tool.tool_kind === "built_in_feature" ? "setup" : null);
  const tryUrl = tool.tool_kind === "marketplace_addon" ? tool.marketplace_listing_url : tool.trial_or_signup_url ?? tool.demo_booking_url;
  const tryLabel =
    tool.tool_kind === "marketplace_addon" ? `Install from the ${host ?? ""} app store` :
    tool.trial_or_signup_url ? (tool.free_trial === "yes" ? "Start the free trial" : "Sign up on their site") : "Book a demo with them";
  const hasSetup = tool.setup_steps.length > 0 || tool.prerequisites.length > 0 || !!tool.setup_guide_url;
  const total = tool.setup_steps.reduce((a, s) => a + (s.est_minutes ?? 0), 0);

  return (
    <section aria-labelledby="start-h" id="get-started">
      <h2 id="start-h" className="font-display text-2xl font-bold">How to get started</h2>
      <div className="mt-4 grid gap-3">
        {/* 1. Try it */}
        {(tryUrl || tool.tool_kind === "built_in_feature") && (
          <div className="rounded-3xl border-2 border-brand bg-paper p-5">
            <p className="text-sm font-semibold uppercase tracking-wide text-muted">1 · Try it</p>
            <p className="mt-1 text-base">
              {tool.commitment_terms ? <>📝 <strong>{tool.commitment_terms}</strong></> : "We couldn't find the contract terms. Ask before you sign up."}
            </p>
            {tool.tool_kind === "built_in_feature" ? (
              <Button className="mt-3 w-full" onClick={() => setOpen("setup")}>Turn it on in {host ?? "your software"} ↓</Button>
            ) : (
              <a href={tryUrl!} target="_blank" rel="noopener noreferrer"
                className="mt-3 flex min-h-14 w-full items-center justify-center rounded-2xl bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-dark">
                {tryLabel} ↗
              </a>
            )}
          </div>
        )}

        {/* 2. Set it up yourself */}
        {hasSetup && (
          <div className="rounded-3xl border-2 border-line bg-paper p-5">
            <button onClick={() => setOpen(open === "setup" ? null : "setup")} className="flex min-h-11 w-full items-center gap-3 text-left" aria-expanded={open === "setup"}>
              <span className="flex-1">
                <span className="block text-sm font-semibold uppercase tracking-wide text-muted">2 · Set it up yourself</span>
                <span className="block text-lg font-semibold">{tool.setup_steps.length ? `${tool.setup_steps.length} steps${total ? ` · about ${minutesText(total)}` : ""}` : "What you'll need first"}</span>
              </span>
              <span aria-hidden className={`text-2xl text-brand transition ${open === "setup" ? "rotate-90" : ""}`}>›</span>
            </button>
            {open === "setup" && (
              <div className="rise mt-4 grid gap-4">
                {tool.prerequisites.length > 0 && (
                  <div className="rounded-2xl bg-cream p-4">
                    <p className="font-semibold">What you&apos;ll need first</p>
                    <ul className="mt-2 grid gap-1">{tool.prerequisites.map((p) => <li key={p}>☐ {p}</li>)}</ul>
                  </div>
                )}
                <ol className="grid gap-3">
                  {tool.setup_steps.map((s, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand font-bold text-white">{i + 1}</span>
                      <span className="flex-1 pt-1 text-lg">{s.text}{s.est_minutes ? <span className="text-base text-muted"> · {s.est_minutes} min</span> : null}</span>
                    </li>
                  ))}
                </ol>
                {tool.setup_guide_url && (
                  <a href={tool.setup_guide_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-brand underline">
                    Their official step-by-step guide (with screenshots) ↗
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. Get help */}
        <div className="rounded-3xl border-2 border-line bg-paper p-5">
          <button onClick={() => setOpen(open === "help" ? null : "help")} className="flex min-h-11 w-full items-center gap-3 text-left" aria-expanded={open === "help"}>
            <span className="flex-1">
              <span className="block text-sm font-semibold uppercase tracking-wide text-muted">3 · Get help setting it up</span>
              <span className="block text-lg font-semibold">Have someone help you</span>
              <span className="block text-base text-muted">Free advisors near you, or leave your details</span>
            </span>
            <span aria-hidden className={`text-2xl text-brand transition ${open === "help" ? "rotate-90" : ""}`}>›</span>
          </button>
          {open === "help" && <HelpForm toolId={tool.id} businessType={profileType} />}
        </div>
      </div>
    </section>
  );
}

function HelpForm({ toolId, businessType }: { toolId: string; businessType: string | null }) {
  const [f, setF] = useState({ contact_name: "", contact_method: "", best_time: "", message: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const input = "min-h-12 w-full rounded-xl border-2 border-line bg-cream px-3 text-lg outline-none focus:border-brand";

  if (state === "sent")
    return <p className="rise mt-4 rounded-2xl bg-good-soft p-4 text-lg text-good">✓ Thanks! We&apos;ll reach out to connect you with someone who can help. <Link href="/help" className="underline">Free help available today →</Link></p>;

  return (
    <form
      className="rise mt-4 grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("sending");
        setError(null);
        try {
          await apiFetch("/api/help-request", { method: "POST", json: { tool_ids: [toolId], business_type: businessType, ...f } });
          setState("sent");
        } catch (err) {
          setError((err as Error).message);
          setState("idle");
        }
      }}
    >
      <div className="rounded-2xl border-2 border-good/30 bg-good-soft p-4 text-base text-good">
        <p className="font-semibold">Free help today</p>
        <p className="mt-1">
          Small Business Development Centers and SCORE mentors are free, backed by the U.S. Small Business Administration (SBA),
          and can help you choose and set up a tool like this one.
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <a href={SBA.localHelp} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Find a free advisor near you ↗</a>
          <Link href="/help" className="font-semibold underline">All free help →</Link>
        </p>
      </div>
      <p className="rounded-2xl bg-brand-soft p-4 text-base text-brand-dark">
        We&apos;re also building a network of trusted local helpers. Leave your details and we&apos;ll connect you.
      </p>
      <label className="grid gap-1"><span className="font-semibold">Your name</span>
        <input required value={f.contact_name} onChange={(e) => setF({ ...f, contact_name: e.target.value })} className={input} autoComplete="name" /></label>
      <label className="grid gap-1"><span className="font-semibold">Phone or email</span>
        <input required value={f.contact_method} onChange={(e) => setF({ ...f, contact_method: e.target.value })} className={input} /></label>
      <label className="grid gap-1"><span className="font-semibold">Best time to reach you</span>
        <input value={f.best_time} onChange={(e) => setF({ ...f, best_time: e.target.value })} placeholder="e.g. weekdays after 6pm" className={input} /></label>
      <label className="grid gap-1"><span className="font-semibold">Anything we should know? <span className="font-normal text-muted">(optional)</span></span>
        <textarea rows={3} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} className={`${input} py-2`} /></label>
      {error && <p className="rounded-xl bg-bad-soft p-3 text-bad" role="alert">{error}</p>}
      <Button type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Ask for help"}</Button>
    </form>
  );
}

/** Admins (any tool) and the tool's vendor see management actions, including Resync. */
function ManageBar({ tool }: { tool: ToolProp }) {
  const { role, session } = useSession();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ status: string; message: string; request_id?: string; diff?: { field: string }[] } | null>(null);
  if (!session || (role !== "admin" && role !== "vendor")) return null;

  async function resync() {
    setBusy(true);
    setResult(null);
    try {
      setResult(await apiFetch(`/api/tools/${tool.id}/resync`, { method: "POST" }));
    } catch (e) {
      setResult({ status: "failed", message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-3xl border-2 border-dashed border-brand/40 bg-brand-soft/50 p-5">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand-dark">{role === "admin" ? "Admin" : "Your listing"}</p>
      <div className="mt-2 flex flex-wrap gap-3">
        <button onClick={resync} disabled={busy} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
          {busy ? "Reading their website… (~20s)" : "↻ Resync from their website"}
        </button>
        {role === "admin" && <Link href={`/admin/tools/${tool.id}`} className="inline-flex min-h-11 items-center rounded-xl border-2 border-brand px-5 font-semibold text-brand hover:bg-paper">Edit tool</Link>}
      </div>
      <p className="mt-2 text-sm text-muted">Re-reads {tool.website_url ?? "their website"} like the scheduled check. Changes go to the review queue, and nothing changes until someone approves.</p>
      {result && (
        <p className={`mt-3 rounded-xl p-3 text-base ${result.status === "failed" ? "bg-bad-soft text-bad" : result.status === "queued" ? "bg-warn-soft text-warn" : "bg-good-soft text-good"}`}>
          {result.message}
          {result.status === "queued" && result.diff && <> ({result.diff.map((d) => d.field.replace(/_/g, " ")).join(", ")})</>}
          {result.status === "queued" && role === "admin" && result.request_id && <> <Link href={`/admin/requests/${result.request_id}`} className="font-semibold underline">Review it →</Link></>}
        </p>
      )}
    </section>
  );
}

export function ToolDetail(props: { tool: ToolProp; trust: Trust }) {
  return (
    <Suspense fallback={null}>
      <Detail {...props} />
    </Suspense>
  );
}
