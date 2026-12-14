"use client";
// Live preview while editing a tool: the card an owner would see, plus the trust breakdown.
// Recomputed on every keystroke with the same code the site uses: add a proof link and watch
// "Unverified" disappear.
import { useMemo } from "react";
import { ToolCard } from "@/components/ToolCard";
import { previewPick, toCard } from "@/lib/card";
import { businessTypes, labelFor } from "@/lib/config";
import type { ToolDraft } from "@/components/forms/ToolForm";

export function ToolPreview({ tool }: { tool: ToolDraft }) {
  const pick = useMemo(() => {
    try {
      return previewPick(tool);
    } catch {
      return null;
    }
  }, [tool]);
  if (!pick) return null;
  const card = toCard(pick);
  const bt = pick.tool.business_types.find((b) => b !== "all");

  return (
    <div className="grid gap-4">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-muted">How owners will see it</p>
        <p className="text-xs text-muted">
          As shown to {bt ? `a ${labelFor(businessTypes.map((b) => ({ id: b.id, label: (b.short ?? b.label).toLowerCase() })), bt)} business` : "any business"}
          {pick.tool.integrations.length ? " that uses the software it works with" : ""}. Updates as you type.
        </p>
      </div>
      <div className="pointer-events-none select-none [&_article]:shadow-sm">
        <ToolCard tool={card} query="" />
      </div>

      <section className="rounded-2xl border-2 border-line bg-paper p-4">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-lg font-bold">Trust score</h3>
          <span className={`text-2xl font-bold ${pick.trust.unverified ? "text-bad" : pick.trust.score >= 70 ? "text-good" : "text-warn"}`}>
            {pick.trust.score}<span className="text-base text-muted">/100</span>
          </span>
        </div>
        {pick.trust.unverified && (
          <p className="mt-2 rounded-lg bg-bad-soft p-2 text-sm text-bad">Shows as Unverified: {pick.trust.unverified_reasons.join(" ")}</p>
        )}
        <ul className="mt-3 grid gap-2">
          {pick.trust.parts.map((p) => (
            <li key={p.id} className="text-sm">
              <div className="flex items-center gap-2">
                <span className="flex-1 font-semibold">{p.label}</span>
                {!p.checked && <span className="rounded-full bg-amber-100 px-2 text-xs font-bold text-amber-800">not checked</span>}
                <span className="w-10 text-right font-bold">{p.score ?? "-"}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
                <div className="h-full rounded-full" style={{ width: `${p.score ?? 0}%`, background: (p.score ?? 0) >= 70 ? "#166534" : (p.score ?? 0) >= 40 ? "#b45309" : "#9f1d1d" }} />
              </div>
              {p.reasons.filter((r) => r.startsWith("⚠")).slice(0, 2).map((r) => (
                <p key={r} className="mt-1 text-xs text-bad">{r.slice(2)}</p>
              ))}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
