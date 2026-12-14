"use client";
// Data quality: which tools are missing what, worst first. One click to find proof, fix, or resync.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/session";
import { computeTrust, type Trust } from "@/lib/trust";
import { proofSearchLinks } from "@/components/forms/VendorForm";
import { ErrorBox } from "@/components/admin/common";
import { isStale, type Tool } from "@/lib/schema";

type Row = { tool: Tool & { vendor_id: string }; trust: Trust; issues: string[] };

const ISSUES: { id: string; label: string; test: (t: Tool, tr: Trust) => boolean }[] = [
  { id: "unverified", label: "Shows as Unverified", test: (_t, tr) => tr.unverified },
  { id: "no_proof", label: "No outside proof", test: (t) => !t.vendor.verification_source_url },
  { id: "no_privacy", label: "No privacy policy", test: (t) => !t.privacy_policy_url },
  { id: "no_price", label: "Price unknown", test: (t) => t.price_monthly_min_usd === null && t.tool_kind !== "built_in_feature" },
  { id: "training_unknown", label: "AI training unknown", test: (t) => t.trains_on_customer_data === "unknown" },
  { id: "no_support", label: "Support not checked", test: (t) => !t.support_channels.length && !(t.checked ?? []).includes("support") },
  { id: "no_terms", label: "Contract terms unknown", test: (t) => !t.commitment_terms },
  { id: "no_start", label: "No way to start", test: (t) => !t.trial_or_signup_url && !t.demo_booking_url && !t.setup_guide_url && t.tool_kind !== "built_in_feature" },
  { id: "stale", label: "Not checked in 90 days", test: (t) => isStale(t.last_verified) },
];

export default function QualityPage() {
  const [tools, setTools] = useState<(Tool & { vendor_id: string })[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [resync, setResync] = useState<Record<string, string>>({});

  useEffect(() => {
    apiFetch<{ tools: (Tool & { vendor_id: string })[] }>("/api/admin/tools").then((r) => setTools(r.tools)).catch((e) => setError(e.message));
  }, []);

  const rows: Row[] = useMemo(
    () =>
      (tools ?? [])
        .map((t) => {
          const trust = computeTrust(t);
          return { tool: t, trust, issues: ISSUES.filter((i) => i.test(t, trust)).map((i) => i.id) };
        })
        .sort((a, b) => a.trust.score - b.trust.score),
    [tools],
  );
  const counts = useMemo(() => Object.fromEntries(ISSUES.map((i) => [i.id, rows.filter((r) => r.issues.includes(i.id)).length])), [rows]);
  const shown = filter ? rows.filter((r) => r.issues.includes(filter)) : rows;
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.trust.score, 0) / rows.length) : 0;

  async function runResync(id: string) {
    setResync((s) => ({ ...s, [id]: "Reading their website…" }));
    try {
      const r = await apiFetch<{ message: string }>(`/api/tools/${id}/resync`, { method: "POST" });
      setResync((s) => ({ ...s, [id]: r.message }));
    } catch (e) {
      setResync((s) => ({ ...s, [id]: (e as Error).message }));
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5">
      <ErrorBox error={error} />
      {!tools && !error && <div className="skeleton h-64 rounded-2xl" />}
      {tools && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat value={String(rows.length)} label="tools" />
            <Stat value={`${avg}/100`} label="average trust score" />
            <Stat value={String(counts.unverified ?? 0)} label="show as Unverified" tone="bad" />
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Show tools with">
            <button onClick={() => setFilter(null)} className={`min-h-11 rounded-full border-2 px-4 font-semibold ${!filter ? "border-brand bg-brand text-white" : "border-line bg-paper"}`}>
              All ({rows.length})
            </button>
            {ISSUES.map((i) => (
              <button key={i.id} onClick={() => setFilter(filter === i.id ? null : i.id)} disabled={!counts[i.id]}
                className={`min-h-11 rounded-full border-2 px-4 font-semibold disabled:opacity-40 ${filter === i.id ? "border-brand bg-brand text-white" : "border-line bg-paper hover:border-brand"}`}>
                {i.label} ({counts[i.id]})
              </button>
            ))}
          </div>

          <ul className="grid grid-cols-1 gap-2">
            {shown.map(({ tool: t, trust, issues }) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-line bg-paper p-4">
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-lg font-bold ${trust.unverified ? "bg-bad-soft text-bad" : trust.score >= 70 ? "bg-good-soft text-good" : "bg-warn-soft text-warn"}`}>
                  {trust.score}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold">{t.name} <span className="text-base font-normal text-muted">· {t.vendor.name}</span></span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {issues.length === 0 && <span className="rounded-full bg-good-soft px-2 text-sm font-semibold text-good">Complete</span>}
                    {issues.map((id) => (
                      <span key={id} className="rounded-full bg-warn-soft px-2 text-sm text-warn">{ISSUES.find((i) => i.id === id)!.label}</span>
                    ))}
                  </span>
                  {issues.includes("no_proof") && (
                    <span className="mt-1 flex flex-wrap gap-2 text-sm">
                      Find proof:
                      {proofSearchLinks(t.vendor.name).slice(0, 3).map((l) => (
                        <a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer" className="text-brand underline">{l.label} ↗</a>
                      ))}
                      <Link href={`/admin/vendors/${t.vendor_id}`} className="font-semibold text-brand underline">add it to the company →</Link>
                    </span>
                  )}
                  {resync[t.id] && <span className="mt-1 block text-sm text-muted">{resync[t.id]}</span>}
                </span>
                <span className="flex flex-wrap gap-2">
                  <button onClick={() => runResync(t.id)} className="min-h-11 rounded-xl border-2 border-line px-3 font-semibold hover:border-brand">↻ Resync</button>
                  <Link href={`/admin/tools/${t.id}`} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark">Fix</Link>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Stat({ value, label, tone }: { value: string; label: string; tone?: "bad" }) {
  return (
    <div className="rounded-2xl border-2 border-line bg-paper p-4">
      <p className={`text-3xl font-bold ${tone === "bad" ? "text-bad" : ""}`}>{value}</p>
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}
