// Shared building blocks. Big tap targets (≥44px), large text, clear focus.
import Link from "next/link";
import type { ReactNode } from "react";

type BtnProps = { children: ReactNode; variant?: "primary" | "secondary" | "ghost"; className?: string };
const btn = {
  base: "inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-6 text-lg font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100",
  primary: "bg-brand text-white shadow-sm hover:bg-brand-dark",
  secondary: "border-2 border-brand bg-paper text-brand hover:bg-brand-soft",
  ghost: "text-brand hover:bg-brand-soft",
};

export function LinkButton({ href, children, variant = "primary", className = "", external }: BtnProps & { href: string; external?: boolean }) {
  const cls = `${btn.base} ${btn[variant]} ${className}`;
  if (external)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {children}
      </a>
    );
  return (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}

export function Button({
  children, variant = "primary", className = "", ...rest
}: BtnProps & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={`${btn.base} ${btn[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-line bg-paper p-5 shadow-[0_1px_0_rgba(0,0,0,0.03)] ${className}`}>{children}</div>;
}

type Tone = "brand" | "good" | "warn" | "bad" | "neutral" | "accent";
const tones: Record<Tone, string> = {
  brand: "bg-brand-soft text-brand-dark",
  good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  neutral: "bg-cream text-muted border border-line",
  accent: "bg-accent-soft text-accent",
};
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold ${tones[tone]}`}>{children}</span>;
}

/** Big selectable card used for one-tap answers and multi-select. */
export function ChoiceCard({
  selected, onClick, icon, title, hint, multi,
}: { selected: boolean; onClick: () => void; icon?: string; title: string; hint?: string; multi?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex min-h-16 w-full items-center gap-4 rounded-2xl border-2 px-4 py-3 text-left transition active:scale-[0.99] ${
        selected ? "border-brand bg-brand-soft" : "border-line bg-paper hover:border-brand/40"
      }`}
    >
      {icon && <span aria-hidden className="text-3xl leading-none">{icon}</span>}
      <span className="flex-1">
        <span className="block text-lg font-semibold leading-snug">{title}</span>
        {hint && <span className="block text-base text-muted">{hint}</span>}
      </span>
      {multi ? (
        <span aria-hidden className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 text-base font-bold ${selected ? "border-brand bg-brand text-white" : "border-line"}`}>
          {selected ? "✓" : ""}
        </span>
      ) : (
        <span aria-hidden className={`text-2xl ${selected ? "text-brand" : "text-line"}`}>›</span>
      )}
    </button>
  );
}

/** One question per screen: progress, title, back. */
export function StepShell({
  step, total, title, subtitle, onBack, backHref, children,
}: {
  step: number; total: number; title: string; subtitle?: string;
  onBack?: () => void; backHref?: string; children: ReactNode;
}) {
  return (
    <div className="rise mx-auto max-w-xl">
      <div className="mb-6 flex items-center gap-3">
        {onBack ? (
          <button onClick={onBack} className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-lg font-medium text-brand hover:bg-brand-soft">
            ‹ Back
          </button>
        ) : backHref ? (
          <Link href={backHref} className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-lg font-medium text-brand hover:bg-brand-soft">
            ‹ Back
          </Link>
        ) : null}
        <div className="ml-auto flex items-center gap-3 text-base text-muted">
          <span>Step {step} of {total}</span>
          <span className="h-2 w-24 overflow-hidden rounded-full bg-line" aria-hidden>
            <span className="block h-full rounded-full bg-brand transition-all" style={{ width: `${(step / total) * 100}%` }} />
          </span>
        </div>
      </div>
      <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-2 text-lg text-muted">{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

/** Trust score as a ring plus a word. Color never carries meaning alone. */
export function TrustMeter({ score, unverified, size = "md" }: { score: number; unverified?: boolean; size?: "md" | "lg" }) {
  const band = unverified ? "bad" : score >= 70 ? "good" : score >= 50 ? "warn" : "bad";
  const word = unverified ? "Unverified" : score >= 70 ? "Strong" : score >= 50 ? "Fair" : "Limited";
  const color = { good: "#166534", warn: "#b45309", bad: "#9f1d1d" }[band];
  const dim = size === "lg" ? 72 : 52;
  const r = dim / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <span className="inline-flex items-center gap-3">
      <svg width={dim} height={dim} viewBox={`0 0 ${dim} ${dim}`} role="img" aria-label={`Trust score ${score} out of 100, ${word}`}>
        <circle cx={dim / 2} cy={dim / 2} r={r} fill="none" stroke="#ece5d9" strokeWidth="6" />
        <circle
          cx={dim / 2} cy={dim / 2} r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={`${(score / 100) * c} ${c}`} transform={`rotate(-90 ${dim / 2} ${dim / 2})`}
        />
        <text x="50%" y="52%" dominantBaseline="middle" textAnchor="middle" fontSize={size === "lg" ? 20 : 15} fontWeight="700" fill="#1c2530">
          {score}
        </text>
      </svg>
      <span className="leading-tight">
        <span className="block text-sm text-muted">Trust</span>
        <span className="block font-semibold" style={{ color }}>{word}</span>
      </span>
    </span>
  );
}

/** ✓ / ~ / ⚠ reason line rendered with an icon instead of the raw symbol. */
export function ReasonLine({ text }: { text: string }) {
  const mark = text[0];
  const body = /^[✓~⚠]\s/.test(text) ? text.slice(2) : text;
  const icon = mark === "✓" ? { s: "✓", c: "text-good bg-good-soft" } : mark === "⚠" ? { s: "!", c: "text-bad bg-bad-soft" } : { s: "•", c: "text-warn bg-warn-soft" };
  return (
    <li className="flex gap-3">
      <span aria-hidden className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-sm font-bold ${icon.c}`}>{icon.s}</span>
      <span>{body}</span>
    </li>
  );
}
