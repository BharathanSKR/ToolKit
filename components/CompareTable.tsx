"use client";
// The side-by-side table. One column per tool, one row per question; the best value in a row gets a ✓.
// On a phone it scrolls sideways with the questions pinned on the left.
import { Suspense, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { compatWithOwner } from "@/lib/compat";
import { dataAccess, integrations, labelFor } from "@/lib/config";
import { fromQuery, toQuery } from "@/lib/profileClient";
import { money, minutesText, priceLines } from "@/lib/display";
import { TrustMeter } from "@/components/ui";
import { SaveButton } from "@/components/SaveButton";
import type { Tool } from "@/lib/schema";
import type { Trust } from "@/lib/trust";

type Row = { tool: Tool; trust: Trust };
type Cell = { node: React.ReactNode; best?: boolean };

const EASE: Record<string, number> = { easy: 3, medium: 2, needs_help: 1 };
const setupMinutes = (t: Tool) => t.setup_minutes ?? (t.setup_steps.reduce((a, s) => a + (s.est_minutes ?? 0), 0) || null);

/** Mark the best cell(s) in a row: only when there's a real difference and every value is known. */
function best<T>(values: (T | null)[], better: "low" | "high"): boolean[] {
  const known = values.filter((v): v is T => v !== null);
  if (known.length < 2 || new Set(known).size < 2) return values.map(() => false);
  const target = better === "low" ? (known as number[]).reduce((a, b) => Math.min(a, b)) : (known as number[]).reduce((a, b) => Math.max(a, b));
  return values.map((v) => v === target);
}

function Table({ rows }: { rows: Row[] }) {
  const sp = useSearchParams();
  const profile = useMemo(() => fromQuery(sp), [sp]);
  const hasProfile = profile.problems.length > 0 || profile.software.length > 0;
  const query = toQuery(profile);
  const tools = rows.map((r) => r.tool);

  const price = tools.map((t) => (t.price_monthly_min_usd ?? null) as number | null);
  const setup = tools.map((t) => (t.setup_cost_usd ?? null) as number | null);
  const trust = rows.map((r) => (r.trust.unverified ? null : r.trust.score));
  const ease = tools.map((t) => EASE[t.setup_difficulty] ?? null);
  const bestPrice = best(price, "low");
  const bestSetup = best(setup, "low");
  const bestTrust = best(trust, "high");
  const bestEase = best(ease, "high");

  const lines: { q: string; cells: Cell[] }[] = [
    { q: "What it does", cells: tools.map((t) => ({ node: t.one_line_description })) },
    {
      q: "Price per month",
      cells: tools.map((t, i) => ({
        best: bestPrice[i],
        node: <><strong>{priceLines(t).main}</strong>{t.price_monthly_max_usd && t.price_monthly_max_usd !== t.price_monthly_min_usd ? <span className="block text-sm text-muted">up to {money(t.price_monthly_max_usd)}</span> : null}</>,
      })),
    },
    { q: "Setup fee", cells: tools.map((t, i) => ({ best: bestSetup[i], node: priceLines(t).setup })) },
    {
      q: "Trying it",
      cells: tools.map((t) => ({ node: t.commitment_terms ?? (t.free_trial === "yes" ? "Free trial" : "We couldn't find the contract terms. Ask first.") })),
    },
    {
      q: "Trust",
      cells: rows.map((r, i) => ({
        best: bestTrust[i],
        node: <span className="flex flex-col items-start gap-1"><TrustMeter score={r.trust.score} unverified={r.trust.unverified} />{r.trust.unverified && <span className="text-sm text-bad">{r.trust.unverified_reasons.join(" ")}</span>}</span>,
      })),
    },
    {
      q: hasProfile ? "Works with your setup" : "Works with",
      cells: tools.map((t) => ({
        node: hasProfile && profile.match_software !== false
          ? compatWithOwner(t, profile.software, []).text
          : t.integrations.filter((x) => x !== "paper_none").map((x) => labelFor(integrations, x)).join(", ") || "Not confirmed",
      })),
    },
    {
      q: "What it can see",
      cells: tools.map((t) => ({
        node: !t.data_access.length || t.data_access.includes("unknown") ? <span className="text-warn">Not confirmed. Ask before connecting</span> : t.data_access.map((d) => labelFor(dataAccess, d)).join(", "),
      })),
    },
    {
      q: "Setting it up",
      cells: tools.map((t, i) => ({
        best: bestEase[i],
        node: <>{t.setup_difficulty === "easy" ? "Easy to do yourself" : t.setup_difficulty === "medium" ? "Takes some setup" : "You'll want help"}{setupMinutes(t) ? <span className="block text-sm text-muted">About {minutesText(setupMinutes(t))}</span> : null}</>,
      })),
    },
    { q: "Support", cells: tools.map((t) => ({ node: t.support_channels.length ? t.support_channels.join(", ") : "Not checked" })) },
    {
      q: "Reviews",
      cells: rows.map((r) => ({ node: r.trust.parts.find((p) => p.id === "reviews")?.reasons[0]?.replace(/^[✓~⚠]\s/, "") ?? "-" })),
    },
    { q: "Languages", cells: tools.map((t) => ({ node: t.languages.map((l) => (l === "es" ? "Spanish" : "English")).join(", ") })) },
  ];

  return (
    <div className="relative left-1/2 w-[100cqw] max-w-[100cqw] -translate-x-1/2 px-4">
      <div className="mx-auto max-w-5xl">
        <Link href={hasProfile ? `/results?${query}` : "/start"} className="inline-flex min-h-11 items-center gap-1 text-lg font-medium text-brand">
          ‹ {hasProfile ? "Back to your results" : "Find tools for my business"}
        </Link>
        <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">Side by side</h1>
        <p className="mt-1 text-lg text-muted">✓ marks the best in each row. Scroll sideways on a phone.</p>

        <div className="mt-6 overflow-x-auto rounded-3xl border-2 border-line bg-paper">
          <table className="w-full min-w-[640px] border-collapse text-left text-base">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 w-36 bg-paper p-4" />
                {tools.map((t) => (
                  <th key={t.id} className="min-w-[200px] border-l border-line p-4 align-top">
                    <Link href={`/tool/${t.id}${query ? `?${query}` : ""}`} className="text-xl font-bold hover:text-brand">{t.name}</Link>
                    <span className="block text-sm font-normal text-muted">by {t.vendor.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.q} className="border-t border-line align-top">
                  <th scope="row" className="sticky left-0 z-10 w-36 bg-cream p-4 text-sm font-semibold uppercase tracking-wide text-muted">{l.q}</th>
                  {l.cells.map((c, i) => (
                    <td key={i} className={`border-l border-line p-4 ${c.best ? "bg-good-soft/60" : ""}`}>
                      {c.best && <span className="mb-1 inline-block rounded-full bg-good px-2 text-xs font-bold text-white">✓ best</span>}
                      <div>{c.node}</div>
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-t border-line align-top">
                <th scope="row" className="sticky left-0 z-10 w-36 bg-cream p-4" />
                {tools.map((t) => (
                  <td key={t.id} className="border-l border-line p-4">
                    <div className="flex flex-col gap-2">
                      <Link href={`/tool/${t.id}${query ? `?${query}` : ""}#get-started`} className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark">How to start</Link>
                      <SaveButton toolId={t.id} profile={hasProfile ? profile : null} />
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function CompareTable({ rows }: { rows: Row[] }) {
  return (
    <Suspense fallback={null}>
      <Table rows={rows} />
    </Suspense>
  );
}
