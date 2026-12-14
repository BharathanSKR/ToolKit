"use client";
// The owner's questions, one per screen, problem first:
//   1. What's eating your time?   (tap, or type in your own words)
//   2. What do you already use?    (skip allowed)
//   3. What could you spend?       (skip allowed)
//   4. What kind of business?      (skip allowed) -> results
// Starts fresh every visit. Answers ride along in the URL so Back (and the phone's back) work.
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StepShell, ChoiceCard, Button } from "@/components/ui";
import { problemCategories, businessTypes, budgets, integrations, labelFor } from "@/lib/config";
import { fromQuery, toQuery, type ClientProfile } from "@/lib/profileClient";
import { useSession, apiFetch } from "@/lib/session";
import { businessFields } from "@/lib/myTools";

const TOTAL = 4;
const EXAMPLES = ["Answer my phone when I'm up on a roof", "Write my social media posts and deals", "Tell me when to reorder supplies"];

function SkipButton({ onClick, label = "Skip this question" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="mt-3 flex min-h-12 w-full items-center justify-center rounded-2xl text-lg font-semibold text-muted underline hover:text-ink">
      {label}
    </button>
  );
}

type SavedType = { type: string; description: string | null; label: string };

function StartFlow() {
  const router = useRouter();
  const sp = useSearchParams();
  const { session, anonymous } = useSession();
  // Signed in with a business type saved? Use it and skip the business-type question.
  const [savedType, setSaved] = useState<SavedType | null>(null);
  // "Choose a different one": ask the business-type question this time
  const [pickAgain, setPickAgain] = useState(false);
  // One behaviour: if we already know the business type, skip the business question and say so on the
  // budget screen. A real account's own type always comes first (a different pick lasts one search
  // only); otherwise this search's type ("Change answers", or heard in their own words), then the
  // invisible account's saved type.
  const realAccount = Boolean(session) && !anonymous;
  const linkType = sp.get("type");
  const linkDesc = sp.get("desc");
  const searchType: SavedType | null = linkType
    ? { type: linkType, description: linkDesc, label: linkDesc ? `“${linkDesc}”` : labelFor(businessTypes.map((x) => ({ id: x.id, label: x.short ?? x.label })), linkType) }
    : null;
  const saved = pickAgain ? null : realAccount ? savedType ?? searchType : searchType ?? savedType;
  const fromAccount = realAccount && !!savedType && saved === savedType;
  const [savedSoftware, setSavedSoftware] = useState<string[]>([]);
  const savedLoad = useRef<Promise<SavedType | null> | null>(null);
  useEffect(() => {
    if (!session) {
      savedLoad.current = Promise.resolve(null);
      return setSaved(null);
    }
    savedLoad.current = apiFetch<{ business: { business_type: string | null; business_description: string | null; software: string[] | null } | null }>("/api/me")
      .then((me) => {
        const b = me.business;
        setSavedSoftware((b?.software ?? []).filter((x) => x !== "paper_none"));
        if (!b?.business_type) return null;
        const label = b.business_type === "all" && b.business_description
          ? b.business_description
          : labelFor(businessTypes.map((x) => ({ id: x.id, label: x.short ?? x.label })), b.business_type);
        return { type: b.business_type, description: b.business_description, label };
      })
      .catch(() => null);
    savedLoad.current.then(setSaved);
  }, [session]);
  const total = saved && Number(sp.get("step")) !== 4 ? 3 : TOTAL;

  const step = Math.min(TOTAL, Math.max(1, Number(sp.get("step") ?? 1)));
  // only what's in the link: no answers carried over from an earlier visit
  const [profile, setProfile] = useState<ClientProfile>(() => fromQuery(sp));

  const toResults = (p: ClientProfile, s: SavedType | null) => {
    const final = s ? { ...p, business_type: s.type, business_description: s.description ?? undefined } : p;
    // an invisible account remembers its latest business type and software right away; a real
    // account keeps its own (changed only on My tools), so a search for someone else can't change it
    if (session && anonymous) {
      const fields = businessFields(final, true);
      if (Object.keys(fields).length) apiFetch("/api/me/business", { method: "PUT", json: fields }).catch(() => {});
    }
    router.push(`/results?${toQuery(final)}`);
  };

  const goTo = async (p: ClientProfile, next: number) => {
    setProfile(p);
    if (next === 4) {
      // after the budget: use the type this search already has, else the saved one (waiting for it if still loading)
      const fromSearch = p.business_type ? { type: p.business_type, description: p.business_description ?? null, label: "" } : null;
      const loadSaved = async () => savedType ?? (session && savedLoad.current ? await savedLoad.current : null);
      const s = pickAgain ? null : realAccount ? (await loadSaved()) ?? fromSearch : fromSearch ?? (await loadSaved());
      if (s) return toResults(p, s);
    }
    if (next > TOTAL) return toResults(p, saved);
    router.push(`/start?${toQuery(p, { step: String(next) })}`);
  };

  // Landing on the business question directly (e.g. the browser's back button from results) just shows
  // it, preselected: no auto-skip, which would bounce them straight back to results.
  const back = () => router.push(`/start?${toQuery(profile, { step: String(step - 1) })}`);

  // step 1 has no Back: it's the start of the flow (the browser's own back still works)
  if (step === 1) return <ProblemsStep total={total} profile={profile} setProfile={setProfile} onNext={(p) => goTo(p, 2)} />;

  if (step === 2) return <SoftwareStep total={total} profile={profile} setProfile={setProfile} savedSoftware={savedSoftware} onNext={(p) => goTo(p, 3)} onBack={back} />;

  if (step === 3)
    return (
      <StepShell step={3} total={total} title="What could you spend on this tool (or tools)?"
        subtitle="Per month, for what you're looking for today. We'll still show tools that cost more, clearly marked." onBack={back}>
        {saved && (
          <p className="mb-4 rounded-2xl bg-accent-soft p-3 text-base text-accent">
            {fromAccount ? (
              <>We&apos;ll use your account&apos;s business type: <strong>{saved.label}</strong>.{" "}</>
            ) : (
              <>Based on your past activity, we&apos;ll use <strong>{saved.label}</strong>. Or{" "}</>
            )}
            {/* looks like a plain link; the invisible ::after keeps a 44px tap area without making the line taller */}
            <button type="button" onClick={() => setPickAgain(true)}
              className="relative underline after:absolute after:-inset-x-2 after:-inset-y-3 after:content-['']">
              {fromAccount ? "Choose a different one for this search" : "choose a different one"}
            </button>
            {fromAccount ? "" : "."}
          </p>
        )}
        {pickAgain && (searchType || savedType) && (
          <p className="mb-4 rounded-2xl bg-accent-soft p-3 text-base text-accent" role="status">
            Got it. You&apos;ll pick your business type after this question.
          </p>
        )}
        <div className="grid gap-3">
          {budgets.filter((b) => b.id !== "not_sure").map((b) => (
            <ChoiceCard key={b.id} icon={b.icon} title={b.label} selected={profile.budget === b.id} onClick={() => goTo({ ...profile, budget: b.id }, 4)} />
          ))}
        </div>
        <SkipButton label="Skip, I'm not sure yet" onClick={() => goTo({ ...profile, budget: undefined }, 4)} />
      </StepShell>
    );

  return <BusinessTypeStep total={total} profile={profile} setProfile={setProfile} onNext={(p) => goTo(p, TOTAL + 1)} onBack={back} />;
}

type StepProps = { total: number; profile: ClientProfile; setProfile: (p: ClientProfile | ((p: ClientProfile) => ClientProfile)) => void; onNext: (p: ClientProfile) => void; onBack?: () => void };

// ---------- 1. problems ----------
function ProblemsStep({ total: steps, profile, setProfile, onNext, onBack }: StepProps) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [heard, setHeard] = useState<{ problems: string[]; software: string[] } | null>(null);

  const toggle = (id: string) =>
    setProfile((p) => ({ ...p, problems: p.problems.includes(id) ? p.problems.filter((x) => x !== id) : [...p.problems, id] }));

  /** Keep the owner's own words as a problem when nothing in our list fits, and tell our team. */
  function addCustom(words: string) {
    const clean = words.trim().replace(/\s+/g, " ").slice(0, 300);
    if (clean.length < 2) return;
    setProfile((p) => (p.custom_problems.includes(clean) || p.custom_problems.length >= 5 ? p : { ...p, custom_problems: [...p.custom_problems, clean] }));
    setText("");
    fetch("/api/needs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "problem", text: clean }) }).catch(() => {});
  }

  async function understand() {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/classify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      const data = await res.json();
      if (!res.ok) throw new Error();
      setHeard({ problems: data.problems, software: data.software });
      setProfile((p) => ({
        ...p,
        problem_text: text,
        problems: [...new Set([...p.problems, ...data.problems])],
        software: data.software.length ? [...new Set([...p.software.filter((s) => s !== "paper_none"), ...data.software])] : p.software,
        business_type: p.business_type ?? data.business_type ?? undefined,
      }));
      if (!data.problems.length) addCustom(text);
    } catch {
      addCustom(text); // the AI and the keyword fallback both failed: keep their words anyway
    } finally {
      setBusy(false);
    }
  }

  const total = profile.problems.length + profile.custom_problems.length;

  return (
    <StepShell step={1} total={steps} title="What would you like a tool to do for you?" subtitle="Describe the job in your own words, or tap the ones below. Pick as many as you like." onBack={onBack}>
      <div className="rounded-3xl border-2 border-line bg-paper p-4 focus-within:border-brand">
        <label htmlFor="words" className="text-base font-semibold">The job, in your own words</label>
        <textarea id="words" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={`For example: "${EXAMPLES[0]}"`}
          className="mt-2 w-full resize-none rounded-xl bg-cream p-3 text-lg outline-none placeholder:text-muted/70" />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="secondary" className="min-h-12 px-5 text-base" onClick={understand} disabled={busy || !text.trim()}>
            {busy ? "Reading…" : "Find matching tasks"}
          </Button>
          {!text && (
            <span className="flex flex-wrap gap-2">
              {EXAMPLES.slice(1).map((e) => (
                <button key={e} onClick={() => setText(e)} className="min-h-11 rounded-full border border-line px-3 text-sm text-muted hover:border-brand hover:text-ink">&ldquo;{e}&rdquo;</button>
              ))}
            </span>
          )}
        </div>
        {text.trim().length > 1 && (
          <button onClick={() => addCustom(text)} className="mt-2 min-h-11 text-base font-semibold text-brand underline">Or just add this, in my own words</button>
        )}
        {heard && heard.problems.length > 0 && (
          <p className="rise mt-3 rounded-xl bg-good-soft p-3 text-base text-good" role="status">
            ✓ We ticked {heard.problems.length === 1 ? "this one" : "these"} for you below: <strong>{heard.problems.map((p) => labelFor(problemCategories, p)).join("; ")}</strong>
            {heard.software.length > 0 && <>, and noted that you use {heard.software.map((s) => labelFor(integrations, s)).join(", ")}.</>}
          </p>
        )}
      </div>

      {profile.custom_problems.length > 0 && (
        <div className="rise mt-6">
          <h2 className="text-lg font-semibold">In your own words</h2>
          <p className="text-base text-muted">These aren&apos;t in our list yet, so we kept your words. Our team sees them.</p>
          <ul className="mt-3 grid gap-3">
            {profile.custom_problems.map((c) => (
              <li key={c} className="flex min-h-16 items-center gap-4 rounded-2xl border-2 border-brand bg-brand-soft px-4 py-3">
                <span aria-hidden className="text-3xl">✍️</span>
                <span className="flex-1 text-lg font-semibold">&ldquo;{c}&rdquo;</span>
                <button onClick={() => setProfile((p) => ({ ...p, custom_problems: p.custom_problems.filter((x) => x !== c) }))} aria-label={`Remove "${c}"`}
                  className="grid h-11 w-11 place-items-center rounded-xl text-2xl text-muted hover:bg-paper hover:text-ink">×</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 grid gap-3">
        {problemCategories.map((c) => (
          <ChoiceCard key={c.id} multi icon={c.icon} title={c.label} selected={profile.problems.includes(c.id)} onClick={() => toggle(c.id)} />
        ))}
      </div>

      <div className="sticky bottom-0 -mx-4 mt-6 bg-gradient-to-t from-cream via-cream to-transparent px-4 pb-4 pt-6">
        <Button className="w-full" disabled={!total} onClick={() => onNext(profile)}>
          {total ? `Next (${total} task${total > 1 ? "s" : ""}) →` : "Pick at least one task"}
        </Button>
      </div>
    </StepShell>
  );
}

// ---------- 2. software ----------
// First a yes/no. Yes → the list, preselected with what they use (their account, or what they typed in
// step 1), with a Clear button. No → skip, and software is left out of the ranking entirely.
function SoftwareStep({ total: steps, profile, setProfile, onNext, onBack, savedSoftware }: StepProps & { savedSoftware: string[] }) {
  const software = useMemo(() => integrations.filter((i) => i.id !== "paper_none"), []);
  // always ask first, even when software is already filled in ("Change answers", or named in their
  // own words): the Yes card then shows what's picked, so it's one tap to carry on
  const [choice, setChoice] = useState<"ask" | "yes">("ask");
  const picked = profile.match_software !== false ? profile.software.filter((x) => x !== "paper_none") : [];

  const sayYes = () => {
    if (!profile.software.length && savedSoftware.length) setProfile({ ...profile, software: savedSoftware, match_software: true });
    else setProfile({ ...profile, match_software: true });
    setChoice("yes");
  };
  const toggle = (id: string) => {
    let sw = profile.software.includes(id) ? profile.software.filter((x) => x !== id) : [...profile.software, id];
    sw = id === "paper_none" ? (sw.includes("paper_none") ? ["paper_none"] : []) : sw.filter((x) => x !== "paper_none");
    setProfile({ ...profile, software: sw });
  };

  if (choice === "ask")
    return (
      <StepShell step={2} total={steps} title="Do you want tools that work with what you already use?"
        subtitle="Like Square, QuickBooks or Google Calendar, so you don't have to copy things by hand." onBack={onBack}>
        <div className="grid gap-3">
          <ChoiceCard icon="🔗" title="Yes, favor tools that connect to my software"
            hint={picked.length ? `You picked: ${picked.map((id) => labelFor(integrations, id)).join(", ")}` : "Next, you'll pick what you use"}
            selected={picked.length > 0} onClick={sayYes} />
          <ChoiceCard icon="🤷" title="No, it doesn't matter" hint="We'll leave it out of our suggestions" selected={profile.match_software === false}
            onClick={() => onNext({ ...profile, software: [], match_software: false })} />
        </div>
      </StepShell>
    );

  return (
    <StepShell step={2} total={steps} title="What do you already use?"
      subtitle={savedSoftware.length && profile.software.length ? "We filled in what's on your account. Change anything you like." : "Tap everything you use. We'll favor tools that connect to it."}
      onBack={() => setChoice("ask")}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-base text-muted">{profile.software.filter((x) => x !== "paper_none").length} selected</span>
        <button type="button" onClick={() => setProfile({ ...profile, software: [] })} disabled={!profile.software.length}
          className="min-h-11 rounded-xl border-2 border-line px-4 font-semibold hover:border-brand disabled:cursor-not-allowed disabled:opacity-50">
          Clear
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {software.map((s) => (
          <ChoiceCard key={s.id} multi title={s.label} selected={profile.software.includes(s.id)} onClick={() => toggle(s.id)} />
        ))}
      </div>
      <div className="mt-3">
        <ChoiceCard multi icon="📒" title="Paper, or nothing yet" hint="That's fine, lots of businesses start here"
          selected={profile.software.includes("paper_none")} onClick={() => toggle("paper_none")} />
      </div>
      <div className="sticky bottom-0 -mx-4 mt-6 bg-gradient-to-t from-cream via-cream to-transparent px-4 pb-4 pt-6">
        <Button className="w-full" disabled={!profile.software.length} onClick={() => onNext({ ...profile, match_software: true })}>Next →</Button>
        {!profile.software.length && <p className="mt-2 text-center text-base text-muted">Pick at least one, or go back and choose &ldquo;No&rdquo;.</p>}
      </div>
    </StepShell>
  );
}

// ---------- 4. business type ----------
// A type already in this search is simply highlighted: the budget screen is where we say what we'll use.
function BusinessTypeStep({ total: steps, profile, setProfile, onNext, onBack }: StepProps) {
  const [matching, setMatching] = useState(false);
  // "Something else" + their words, mapped to our closest type: show what they actually chose
  // ("Something else" with their words filled in), not the type we guessed from it
  useEffect(() => {
    if (profile.business_description && profile.business_type && profile.business_type !== "all") setProfile({ ...profile, business_type: "all" });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // "Something else": find the closest of our business types (AI, from our fixed list). If none is
  // close, or anything fails, they get tools for any business, as before.
  const continueOther = async () => {
    const desc = profile.business_description?.trim();
    if (!desc || matching) return;
    fetch("/api/needs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "business_type", text: desc }) }).catch(() => {});
    setMatching(true);
    let type = "all";
    try {
      const r = await fetch("/api/classify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: desc, kind: "business" }) });
      const j = await r.json();
      if (r.ok && typeof j.business_type === "string") type = j.business_type;
    } catch {
      /* keep "all" */
    }
    setMatching(false);
    onNext({ ...profile, business_type: type, business_description: desc });
  };
  return (
    <StepShell step={4} total={steps} title="Last one: what kind of business do you run?" subtitle="So we can favor tools made for businesses like yours." onBack={onBack}>
      <div className="grid gap-3">
        {businessTypes.map((b) => (
          <ChoiceCard key={b.id} icon={b.icon} title={b.short ?? b.label} hint={b.hint} selected={profile.business_type === b.id}
            onClick={() => (b.id === "all" ? setProfile({ ...profile, business_type: "all" }) : onNext({ ...profile, business_type: b.id, business_description: undefined }))} />
        ))}
      </div>
      {profile.business_type === "all" && (
        <div className="rise mt-4 rounded-3xl border-2 border-brand bg-paper p-4">
          <label htmlFor="desc" className="text-lg font-semibold">Tell us what your business does</label>
          <p className="text-base text-muted">A few words is plenty. We&apos;ll show tools that work for any business, and use this to find better ones.</p>
          <input id="desc" autoFocus maxLength={300} value={profile.business_description ?? ""}
            onChange={(e) => setProfile({ ...profile, business_description: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && profile.business_description?.trim() && continueOther()}
            placeholder="For example: dog grooming, food truck, auto repair"
            className="mt-3 min-h-14 w-full rounded-xl bg-cream px-4 text-lg outline-none ring-brand focus:ring-2" />
          <Button className="mt-3 w-full" disabled={!profile.business_description?.trim() || matching} onClick={continueOther}>{matching ? "Finding the closest match…" : "See my tools →"}</Button>
        </div>
      )}
      <SkipButton label="Skip and show me my tools" onClick={() => onNext({ ...profile, business_type: undefined, business_description: undefined })} />
    </StepShell>
  );
}

export default function StartPage() {
  return (
    <Suspense fallback={null}>
      <StartFlow />
    </Suspense>
  );
}
