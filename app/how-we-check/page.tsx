// How we check tools: what we look at before a tool is shown, in plain words (no formulas).
import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { LinkButton } from "@/components/ui";

export const metadata: Metadata = { title: `How we check tools | ${BRAND.name}`, description: "What we look at before we show you a tool." };

const SECTIONS: { icon: string; title: string; items: string[] }[] = [
  {
    icon: "🏢",
    title: "Is the company real?",
    items: [
      "Outside proof the company exists: a LinkedIn company page, Crunchbase, a news story or a state business registration. Their own website doesn't count.",
      "How long they've been in business.",
      "Where the company is based.",
    ],
  },
  {
    icon: "🔒",
    title: "What happens to your data?",
    items: [
      "Whether they have a privacy policy at all.",
      "Whether they use your information (your calls, customers or messages) to train their AI, and whether you can turn that off.",
      "Whether an outside auditor has checked their security (SOC 2 or ISO 27001).",
      "Exactly what the tool can see once you connect it: your customer list, sales, calendar, messages and so on.",
    ],
  },
  {
    icon: "💲",
    title: "What will it really cost?",
    items: [
      "The monthly price and any setup fee, taken from their own pricing page, with a link so you can see it yourself.",
      "The contract terms: free trial, card needed or not, and whether you can cancel anytime.",
      "If a company only gives prices on request, we say so plainly: “Price: you have to ask them.”",
    ],
  },
  {
    icon: "🔗",
    title: "Does it work with what you already use?",
    items: [
      "Which software it connects to directly, like Square, QuickBooks and Google Calendar.",
      "Whether two tools you'd use together can share information, or whether you'd be copying things by hand.",
    ],
  },
  {
    icon: "☎️",
    title: "Can you reach a person?",
    items: ["Whether they offer support by phone, chat or email."],
  },
  {
    icon: "⭐",
    title: "What other owners say",
    items: [
      "Star ratings and how many reviews they're based on, from where they were posted.",
      "A few reviews count for less. A tool gets full credit at 150 reviews or more.",
    ],
  },
];

const PROMISES = [
  { icon: "🙋", title: "A person approves every tool", text: "Tools found by our search, sent in by a company, or changed by a company all wait for someone on our team before they appear." },
  { icon: "❓", title: "We don't guess", text: "If we couldn't find something, we say so. We don't fill in a guess. Missing information lowers a tool's trust score." },
  { icon: "⚠️", title: "Shown with a warning, not hidden", text: "Tools we can't confirm are still shown, clearly marked “Unverified: proceed with caution,” so you can decide." },
  { icon: "🔄", title: "Re-checked every 90 days", text: "We re-read each company's own pages regularly. If we can't confirm a price is current, we tell you it may be out of date." },
  { icon: "🤖", title: "AI never invents a tool", text: "AI helps us read websites and understand what you type, but every tool we suggest is one a person has checked." },
  { icon: "🤝", title: "Nobody pays to rank higher", text: "Companies can keep their own listing up to date, but they can't buy a better spot. Every change they make is reviewed." },
];

export default function HowWeCheck() {
  return (
    <div className="flex flex-col gap-12">
      <header className="rise pt-2">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-sun/60 bg-accent-soft px-4 py-1.5 text-base font-semibold text-accent">
          <span aria-hidden>✓</span> How we check tools
        </p>
        <h1 className="font-display text-4xl font-extrabold leading-tight">Anyone can build an AI app overnight. Here&apos;s what we look at before we show you one.</h1>
        <p className="mt-3 text-xl text-muted">Every tool gets a trust score from 0 to 100. You can tap it open on any tool to see exactly what we found and what we couldn&apos;t.</p>
      </header>

      <section aria-labelledby="look-h">
        <h2 id="look-h" className="font-display text-2xl font-bold">What we look at</h2>
        <div className="mt-4 grid gap-3">
          {SECTIONS.map((s) => (
            <article key={s.title} className="rounded-3xl border-2 border-line bg-paper p-5">
              <h3 className="flex items-center gap-3 text-xl font-bold"><span aria-hidden className="grid h-11 w-11 place-items-center rounded-2xl bg-cream text-2xl">{s.icon}</span>{s.title}</h3>
              <ul className="mt-3 grid gap-2 text-base">
                {s.items.map((i) => (
                  <li key={i} className="flex gap-3">
                    <span aria-hidden className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-good-soft text-sm font-bold text-good">✓</span>
                    <span>{i}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="promise-h" className="bg-sunrise rounded-[2rem] px-5 py-8 text-white shadow-xl shadow-brand/20 sm:px-8">
        <h2 id="promise-h" className="font-display text-2xl font-extrabold sm:text-3xl">Our promises to you</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {PROMISES.map((p) => (
            <div key={p.title} className="rounded-2xl bg-white/15 p-4">
              <p className="text-lg font-semibold"><span aria-hidden className="mr-2">{p.icon}</span>{p.title}</p>
              <p className="mt-1 text-base text-white/90">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="text-center">
        <h2 className="font-display text-2xl font-bold">See it for yourself</h2>
        <p className="mt-2 text-lg text-muted">Tell us what you need a tool to do. Every suggestion shows its trust score and why.</p>
        <LinkButton href="/start" className="mt-4">Find my tools →</LinkButton>
      </section>
    </div>
  );
}
