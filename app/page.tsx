import { LinkButton, Card } from "@/components/ui";

const STEPS = [
  { icon: "🎯", title: "Tell us the job", text: "What would you like a tool to do for you? Tap it or say it in your own words." },
  { icon: "🔗", title: "Tell us what you use", text: "Square, QuickBooks, Google Calendar… or nothing yet. Skip anything you like." },
  { icon: "✅", title: "Get tools we've checked", text: "Real prices, a trust score, and the order to set them up." },
];

const CHECKS = [
  { icon: "🏢", title: "Is the company real?", text: "We look for outside proof, how long they've been around, and where they're based." },
  { icon: "🔒", title: "What happens to your data?", text: "We read their privacy policy, including whether they train their AI on your customers' information." },
  { icon: "💲", title: "What will it really cost?", text: "Monthly price, setup cost, and the contract terms. Linked to their own pricing page." },
  { icon: "🔗", title: "Does it work with what you have?", text: "Square, QuickBooks, Google Calendar and more, so you don't have to copy things by hand." },
];

export default function Home() {
  return (
    <div className="flex flex-col gap-16">
      {/* Hero */}
      <section className="rise pt-4 sm:pt-10">
        <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-sun/60 bg-accent-soft px-4 py-1.5 text-base font-semibold text-accent">
          <span aria-hidden>☀️</span> Free · No account needed
        </p>
        <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">
          The right AI tools for your business,{" "}
          <span className="relative whitespace-nowrap text-brand">
            checked
            <svg aria-hidden viewBox="0 0 200 12" className="absolute -bottom-2 left-0 h-3 w-full" preserveAspectRatio="none">
              <path d="M2 9 C 50 2, 150 2, 198 8" fill="none" stroke="#fbbf24" strokeWidth="5" strokeLinecap="round" />
            </svg>
          </span>{" "}
          before you trust them.
        </h1>
        <p className="mt-6 max-w-2xl text-xl text-muted">
          Tell us what you&apos;d like a tool to do. We&apos;ll show you which ones fit, what they really cost, whether they work
          with the software you already use, and which ones to be careful with.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <LinkButton href="/start" className="sm:min-w-64">Find my tools →</LinkButton>
          <LinkButton href="/how-we-check" variant="secondary">How we check tools</LinkButton>
        </div>
        <p className="mt-3 text-base text-muted">About 2 minutes.</p>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-h">
        <h2 id="how-h" className="font-display text-2xl font-bold">How it works</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Card className="h-full shadow-[0_8px_24px_-12px_rgba(217,72,15,0.25)]">
                <div className="flex items-center gap-3">
                  <span className="bg-sunrise grid h-9 w-9 place-items-center rounded-full text-base font-bold text-white">{i + 1}</span>
                  <span aria-hidden className="text-2xl">{s.icon}</span>
                </div>
                <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
                <p className="mt-1 text-base text-muted">{s.text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* Trust */}
      <section id="trust" aria-labelledby="trust-h" className="bg-sunrise scroll-mt-24 rounded-[2rem] px-5 py-8 text-white shadow-xl shadow-brand/20 sm:px-8">
        <h2 id="trust-h" className="font-display text-2xl font-extrabold sm:text-3xl">Every tool gets a trust check that goes beyond reviews.</h2>
        <p className="mt-2 text-lg text-white/90">Anyone can build an AI app overnight. Before we show you one, we look at four things:</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {CHECKS.map((c) => (
            <div key={c.title} className="rounded-2xl bg-white/15 p-4 backdrop-blur-sm">
              <p className="text-lg font-semibold"><span aria-hidden className="mr-2">{c.icon}</span>{c.title}</p>
              <p className="mt-1 text-base text-white/90">{c.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-base text-white/90">
          Tools we can&apos;t confirm are still shown, clearly marked <strong className="text-white">&ldquo;Unverified: proceed with caution.&rdquo;</strong>
        </p>
      </section>

      {/* Closing CTA */}
      <section className="text-center">
        <h2 className="font-display text-3xl font-extrabold">Ready when you are.</h2>
        <p className="mt-2 text-lg text-muted">No account, no email, no password.</p>
        <LinkButton href="/start" className="mt-5 w-full sm:w-auto sm:min-w-72">Find my tools →</LinkButton>
      </section>
    </div>
  );
}
