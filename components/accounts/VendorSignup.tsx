"use client";
// Tool-maker account: website (required) → we check whether we already list the company.
//   Not listed  → company name + kinds of tools → account + "new company" request.
//   Listed      → "Is this your company?" claim form with proof → account + claim request.
//   Claimed     → already managed by someone else; contact us.
// Nothing goes public until our team approves it.
import { useEffect, useRef, useState } from "react";
import { useSession, apiFetch } from "@/lib/session";
import { problemCategories } from "@/lib/config";
import { Button } from "@/components/ui";
import { useLocked } from "@/components/SaveButton";
import { inputCls } from "@/components/accounts/BusinessSignup";

type Lookup =
  | { state: "idle" | "checking" | "invalid" }
  | { state: "new" }
  | { state: "listed"; vendor: { id: string; name: string; website_url: string | null }; tool_count: number; tools: string[]; claimed: boolean };

const nameFromUrl = (url: string) => {
  try {
    const host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "");
    const base = host.split(".").slice(-2, -1)[0] ?? host;
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return "";
  }
};

export function VendorSignup({ onDone }: { onDone: () => void }) {
  const { createAccount, refresh } = useSession();
  const { busy, run } = useLocked();
  const [website, setWebsite] = useState("");
  const [lookup, setLookup] = useState<Lookup>({ state: "idle" });
  const [name, setName] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [contactName, setContactName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [proof, setProof] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const nameTouched = useRef(false);

  // check the website a moment after they stop typing
  useEffect(() => {
    const raw = website.trim();
    if (raw.length < 4) return setLookup({ state: "idle" });
    if (!/\.[a-z]{2,}/i.test(raw)) return setLookup({ state: "invalid" });
    setLookup({ state: "checking" });
    const t = setTimeout(async () => {
      try {
        const r = await apiFetch<{ found: boolean; vendor?: { id: string; name: string; website_url: string | null }; tool_count?: number; tools?: string[]; claimed?: boolean }>(
          `/api/vendor/lookup?url=${encodeURIComponent(raw)}`,
        );
        if (r.found && r.vendor) setLookup({ state: "listed", vendor: r.vendor, tool_count: r.tool_count ?? 0, tools: r.tools ?? [], claimed: !!r.claimed });
        else {
          setLookup({ state: "new" });
          if (!nameTouched.current) setName(nameFromUrl(raw));
        }
      } catch {
        setLookup({ state: "invalid" });
      }
    }, 600);
    return () => clearTimeout(t);
  }, [website]);

  const toggleCat = (id: string) => setCategories((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const PROOF_MIN = 10;
  // Everything still needed, in plain words: shown under the button so it's never a mystery.
  const missing: string[] = [];
  if (lookup.state === "new") {
    if (name.trim().length < 2) missing.push("your company name");
    if (!categories.length) missing.push("at least one kind of tool you offer");
  }
  if (lookup.state === "listed" && !lookup.claimed) {
    if (contactName.trim().length < 2) missing.push("your name");
    if (proof.trim().length < PROOF_MIN) missing.push(`a bit more on how we can confirm you work there (at least ${PROOF_MIN} characters)`);
  }
  if (!/\S+@\S+\.\S+/.test(email)) missing.push("your work email");
  if (password.length < 8) missing.push("a password of 8 or more characters");
  const ready = (lookup.state === "new" || (lookup.state === "listed" && !lookup.claimed)) && missing.length === 0;

  const submit = () =>
    run(async () => {
      setError(null);
      const url = /^https?:\/\//i.test(website.trim()) ? website.trim() : `https://${website.trim()}`;
      const [path, json] =
        lookup.state === "listed"
          ? ["/api/vendor/claim", { vendor_id: lookup.vendor.id, contact_name: contactName.trim(), job_title: jobTitle.trim() || null, work_email: email.trim(), proof: proof.trim() }]
          : ["/api/vendor/register", { name: name.trim(), website_url: url, categories, contact_email: email.trim(), hq_country: null, founded_year: null, verification_source_url: null }];
      // check the company step first, so a problem never leaves behind an account with no company
      try {
        await apiFetch(`${path}?check=1`, { method: "POST", json });
      } catch (e) {
        return setError((e as Error).message);
      }
      const r = await createAccount(email, password);
      if (r.error) return setError(r.error);
      try {
        if (lookup.state === "listed") {
          await apiFetch(path, { method: "POST", json });
        } else {
          const res = await apiFetch<{ status: string; message?: string }>(path, { method: "POST", json });
          if (res.status === "exists") throw new Error(res.message ?? "This company is already listed.");
        }
        await refresh(); // registering / claiming makes this a tool-maker account, so pick up the new role
        onDone();
      } catch (e) {
        setError(`Your account was created, but: ${(e as Error).message}`);
      }
    });

  return (
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); if (ready) submit(); }}>
      <label className="grid gap-1">
        <span className="text-base font-semibold">Your company&apos;s website <span className="text-bad">*</span></span>
        <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://yourcompany.com" inputMode="url" autoComplete="url" className={inputCls} />
        <span className="text-sm text-muted" aria-live="polite">
          {lookup.state === "checking" && "Checking whether we already list you…"}
          {lookup.state === "invalid" && "That doesn't look like a website address yet."}
          {lookup.state === "new" && "✓ You're not listed yet. Welcome!"}
        </span>
      </label>

      {lookup.state === "listed" && lookup.claimed && (
        <p className="rounded-2xl bg-warn-soft p-4 text-base text-warn">
          We already list <strong>{lookup.vendor.name}</strong>, and someone from the company manages it. If you think that&apos;s wrong, contact us and we&apos;ll look into it.
        </p>
      )}

      {lookup.state === "listed" && !lookup.claimed && (
        <section className="rise grid gap-3 rounded-3xl border-2 border-sun bg-accent-soft/60 p-4">
          <div>
            <p className="text-lg font-semibold">We already list {lookup.vendor.name.replace(/\.$/, "")}.</p>
            <p className="text-base text-muted">
              {lookup.tool_count} tool{lookup.tool_count === 1 ? "" : "s"}{lookup.tools.length ? `: ${lookup.tools.join(", ")}` : ""}. Is this your company? Ask to manage it and
              our team will review the request and get back to you.
            </p>
          </div>
          <label className="grid gap-1">
            <span className="font-semibold">Your name <span className="text-bad">*</span></span>
            <input value={contactName} onChange={(e) => setContactName(e.target.value)} autoComplete="name" className={inputCls} />
          </label>
          <label className="grid gap-1">
            <span className="font-semibold">Your job title</span>
            <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="e.g. Founder, Head of Marketing" className={inputCls} />
          </label>
          <label className="grid gap-1">
            <span className="font-semibold">How can we confirm you work there? <span className="text-bad">*</span></span>
            <textarea value={proof} onChange={(e) => setProof(e.target.value)} rows={4}
              placeholder="e.g. your LinkedIn profile, the company's LinkedIn page listing you, a press release naming you…"
              className="w-full rounded-2xl border-2 border-line bg-paper p-3 text-lg outline-none focus:border-brand" />
            <span className={`text-sm ${proof.trim().length && proof.trim().length < PROOF_MIN ? "text-warn" : "text-muted"}`}>
              {proof.trim().length < PROOF_MIN ? `${proof.trim().length}/${PROOF_MIN} characters minimum. ` : "✓ "}Tip: signing up with an email at your company&apos;s domain speeds this up.
            </span>
          </label>
          <div className="grid gap-1" aria-disabled="true">
            <span className="font-semibold text-muted">Upload proof <span className="rounded-full bg-line px-2 text-xs font-bold uppercase">coming soon</span></span>
            <input type="file" disabled className="cursor-not-allowed rounded-2xl border-2 border-dashed border-line bg-cream p-3 text-base text-muted opacity-70" />
            <span className="text-sm text-muted">Later you&apos;ll be able to upload a business registration or verify ownership of your website&apos;s domain.</span>
          </div>
        </section>
      )}

      {lookup.state === "new" && (
        <section className="rise grid gap-3">
          <label className="grid gap-1">
            <span className="text-base font-semibold">Company name <span className="text-bad">*</span></span>
            <input value={name} onChange={(e) => { nameTouched.current = true; setName(e.target.value); }} className={inputCls} />
          </label>
          <fieldset>
            <legend className="text-base font-semibold">What kinds of tools do you offer? <span className="text-bad">*</span></legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {problemCategories.map((c) => (
                <label key={c.id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border-2 px-3 ${categories.includes(c.id) ? "border-brand bg-brand-soft" : "border-line bg-paper"}`}>
                  <input type="checkbox" checked={categories.includes(c.id)} onChange={() => toggleCat(c.id)} className="h-5 w-5 accent-[#c2410c]" />
                  <span aria-hidden>{c.icon}</span>
                  <span className="text-base">{c.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>
      )}

      {(lookup.state === "new" || (lookup.state === "listed" && !lookup.claimed)) && (
        <section className="grid gap-3 border-t border-line pt-4">
          <label className="grid gap-1">
            <span className="text-base font-semibold">Work email</span>
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </label>
          <label className="grid gap-1">
            <span className="text-base font-semibold">Password <span className="font-normal text-muted">(8 or more characters)</span></span>
            <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </label>
          {error && <p className="rounded-xl bg-bad-soft p-3 text-base text-bad" role="alert">{error}</p>}
          <Button type="submit" disabled={!ready || busy}>
            {busy ? "One moment…" : lookup.state === "listed" ? "Create account & send my request" : "Create account & list my company"}
          </Button>
          {missing.length > 0 && !busy && (
            <p className="rounded-xl bg-cream p-3 text-base text-muted" aria-live="polite">To continue, add: {missing.join("; ")}.</p>
          )}
          <p className="text-sm text-muted">Our team reviews every company and tool before it appears on the site.</p>
        </section>
      )}
    </form>
  );
}
