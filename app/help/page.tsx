// Free help available today: SBA, Maryland SBDC, SCORE: plus the local-helpers network (coming soon).
import Link from "next/link";
import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { LinkButton } from "@/components/ui";
import { SBA } from "@/lib/sba";

export const metadata: Metadata = { title: `Free help | ${BRAND.name}`, description: "Free, local help choosing and setting up tools for your business." };

const RESOURCES = [
  {
    icon: "🏛️",
    name: "Maryland Small Business Development Center (SBDC)",
    who: "Free one-on-one advising for Maryland businesses",
    text: "Business advisors across Maryland meet with owners for free to help with planning, marketing, money and the day-to-day running of the business.",
    cta: "Find your local SBDC",
    url: "https://www.marylandsbdc.org/",
  },
  {
    icon: "🤝",
    name: "SCORE mentors",
    who: "Free mentoring from experienced business people",
    text: "Volunteer mentors, many of them experienced owners and executives, give free advice online or in person.",
    cta: "Get a SCORE mentor",
    url: "https://www.score.org/",
  },
  {
    icon: "🇺🇸",
    name: "U.S. Small Business Administration (SBA)",
    who: "Find free local help near you",
    text: "The SBA's directory of local assistance: SBDCs, women's business centers, veterans' business centers and more.",
    cta: "Find local help",
    url: SBA.localHelp,
  },
  {
    icon: "👩‍💼",
    name: "Women's Business Centers",
    who: "Free advising and training, with a focus on women owners",
    text: "Centers across the country, backed by the SBA, offer free advising, classes and help connecting with other resources.",
    cta: "Find a Women's Business Center",
    url: SBA.womensCenters,
  },
  {
    icon: "🎖️",
    name: "Veterans Business Outreach Centers",
    who: "Free help for veterans, service members and military spouses",
    text: "SBA-backed centers that offer free training, advising and mentoring for military-connected business owners.",
    cta: "Find a veterans' center",
    url: SBA.veteransCenters,
  },
  {
    icon: "🛡️",
    name: "SBA guide: protect your business data",
    who: "Short, plain steps before you connect new software",
    text: "Turn on two-step sign-in, keep backups, and train your team to spot scams. Worth a read before you connect any new tool.",
    cta: "Read the guide",
    url: SBA.cybersecurity,
  },
  {
    icon: "🎓",
    name: "SBA Learning Platform",
    who: "Free short courses, at your own pace",
    text: "Free online courses on running a business, including marketing and using technology.",
    cta: "Browse free courses",
    url: SBA.learning,
  },
  {
    icon: "🦀",
    name: "Maryland Department of Commerce",
    who: "State programs and resources for businesses",
    text: "Information on Maryland programs, financing and support for small businesses.",
    cta: "Visit Maryland Commerce",
    url: "https://commerce.maryland.gov/",
  },
];

export default function HelpPage() {
  return (
    <div className="flex flex-col gap-10">
      <header className="rise pt-2">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-sun/60 bg-accent-soft px-4 py-1.5 text-base font-semibold text-accent">
          <span aria-hidden>🤝</span> Free · Real people
        </p>
        <h1 className="font-display text-4xl font-extrabold leading-tight">You don&apos;t have to figure this out alone.</h1>
        <p className="mt-3 text-xl text-muted">
          These organizations help business owners for free with choosing tools, setting them up and growing the business.
        </p>
      </header>

      <ul className="grid gap-4">
        {RESOURCES.map((r) => (
          <li key={r.name} className="rounded-3xl border-2 border-line bg-paper p-5 shadow-[0_10px_30px_-18px_rgba(194,65,12,0.3)]">
            <div className="flex items-start gap-4">
              <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-cream text-3xl">{r.icon}</span>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold">{r.name}</h2>
                <p className="text-base font-semibold text-brand">{r.who}</p>
                <p className="mt-1 text-base text-muted">{r.text}</p>
                <a href={r.url} target="_blank" rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-12 items-center rounded-2xl bg-brand px-5 text-lg font-semibold text-white hover:bg-brand-dark">
                  {r.cta} ↗
                </a>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <section className="rounded-3xl border-2 border-dashed border-sun bg-accent-soft/50 p-6">
        <p className="inline-flex rounded-full bg-paper px-3 py-1 text-sm font-bold uppercase tracking-wide text-accent">Coming soon</p>
        <h2 className="mt-3 font-display text-2xl font-bold">Trusted local helpers</h2>
        <p className="mt-2 text-lg text-muted">
          We&apos;re building a network of checked, local people who can set tools up for you, like the company that installed your register,
          but for AI tools. On any tool&apos;s page, tap <strong>&ldquo;Get help setting it up&rdquo;</strong> and we&apos;ll connect you as soon as it&apos;s ready.
        </p>
      </section>

      <section className="text-center">
        <p className="text-lg text-muted">Not sure what you need yet?</p>
        <LinkButton href="/start" className="mt-3">Find tools for my business →</LinkButton>
        <p className="mt-4 text-sm text-muted">
          These are independent organizations; {BRAND.name} isn&apos;t affiliated with them. <Link href="/" className="underline">Home</Link>
        </p>
      </section>
    </div>
  );
}
