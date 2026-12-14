// A tool card answers three questions at a glance:
//   What does it do for me?  What does it cost?  Can I trust it?
import Link from "next/link";
import { Badge, TrustMeter, ReasonLine } from "@/components/ui";
import { priceLines, type CardData } from "@/lib/display";
import { SaveButton } from "@/components/SaveButton";
import type { ClientProfile } from "@/lib/profileClient";

const COMPAT_ICON: Record<string, { icon: string; tone: string }> = {
  direct: { icon: "🔗", tone: "text-good" },
  hub: { icon: "🔗", tone: "text-good" },
  nothing_to_connect: { icon: "🧩", tone: "text-muted" },
  connector: { icon: "🔌", tone: "text-warn" },
  developer: { icon: "🛠️", tone: "text-warn" },
  none: { icon: "✍️", tone: "text-bad" },
};

export function ToolCard({ tool, query, profile }: { tool: CardData; query: string; profile?: ClientProfile | null }) {
  const price = priceLines(tool);
  const compat = COMPAT_ICON[tool.works_with.level] ?? COMPAT_ICON.none;
  const tryFirst = tool.badges.find((b) => b.startsWith("Try this first"));
  const otherBadges = tool.badges.filter((b) => b !== tryFirst);

  return (
    <article className={`rise rounded-3xl border-2 bg-paper p-5 shadow-[0_10px_30px_-18px_rgba(217,72,15,0.35)] ${tryFirst ? "border-sun" : "border-line"}`}>
      {tryFirst && (
        <p className="-mx-5 -mt-5 mb-4 rounded-t-[1.35rem] bg-accent-soft px-5 py-2.5 text-base font-semibold text-accent">
          ★ {tryFirst}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {otherBadges.map((b) => (
          <Badge key={b} tone={b === "Best match" ? "brand" : b === "Lowest cost" ? "good" : b.startsWith("Already in") || b.startsWith("Add-on") ? "accent" : "neutral"}>
            {b}
          </Badge>
        ))}
        {tool.flags.includes("over_budget") && <Badge tone="warn">Over your budget</Badge>}
        {tool.trust.unverified && <Badge tone="bad">⚠ Unverified: proceed with caution</Badge>}
        {tool.flags.includes("stale") && <Badge tone="warn">Price may be out of date</Badge>}
      </div>

      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <h3 className="text-2xl font-bold leading-tight">{tool.name}</h3>
          <p className="text-base text-muted">by {tool.vendor}</p>
        </div>
        <TrustMeter score={tool.trust.score} unverified={tool.trust.unverified} />
      </div>

      <p className="mt-3 text-lg">{tool.one_line_description}</p>

      <dl className="mt-4 grid gap-3 rounded-2xl bg-cream p-4 sm:grid-cols-2">
        <div>
          <dt className="text-sm font-semibold uppercase tracking-wide text-muted">Cost</dt>
          <dd className="text-lg font-semibold">{price.main}</dd>
          <dd className="text-base text-muted">{price.setup}</dd>
        </div>
        <div>
          <dt className="text-sm font-semibold uppercase tracking-wide text-muted">Works with your setup</dt>
          <dd className={`text-base font-medium ${compat.tone}`}>
            <span aria-hidden className="mr-1">{compat.icon}</span>
            {tool.works_with.text}
          </dd>
        </div>
      </dl>

      <details className="group mt-4">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-base font-semibold text-brand">
          <span className="transition group-open:rotate-90" aria-hidden>›</span> Why we picked this
        </summary>
        <ul className="mt-2 grid gap-2 text-base">
          {tool.reasons.map((r) => (
            <ReasonLine key={r} text={r} />
          ))}
        </ul>
      </details>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Link
          href={`/tool/${tool.id}?${query}`}
          className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-brand px-5 text-lg font-semibold text-white hover:bg-brand-dark"
        >
          See details & how to start
        </Link>
        <SaveButton toolId={tool.id} profile={profile} />
      </div>
    </article>
  );
}
