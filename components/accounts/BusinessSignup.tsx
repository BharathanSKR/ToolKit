"use client";
// Business account: email + password + business type (with free text for "Something else").
// If the owner already saved tools on this device, the same account gets the email: nothing is lost.
import { useState } from "react";
import { useSession, apiFetch } from "@/lib/session";
import { useMyTools } from "@/lib/myTools";
import { businessTypes } from "@/lib/config";
import { Button } from "@/components/ui";
import { useLocked } from "@/components/SaveButton";

export const inputCls = "min-h-14 w-full rounded-2xl border-2 border-line bg-paper px-4 text-lg outline-none focus:border-brand";

export function BusinessTypePicker({ type, description, onChange }: {
  type: string; description: string; onChange: (type: string, description: string) => void;
}) {
  return (
    <div className="grid gap-2">
      <label className="grid gap-1">
        <span className="text-base font-semibold">What kind of business?</span>
        <select value={type} onChange={(e) => onChange(e.target.value, e.target.value === "all" ? description : "")} className={inputCls}>
          <option value="">Choose one…</option>
          {businessTypes.map((b) => (
            <option key={b.id} value={b.id}>{b.id === "all" ? "Something else (I'll describe it)" : `${b.short ?? b.label} (${b.hint})`}</option>
          ))}
        </select>
      </label>
      {type === "all" && (
        <input value={description} onChange={(e) => onChange(type, e.target.value)} maxLength={300} placeholder="e.g. dog grooming, food truck, auto repair"
          aria-label="Describe your business" className={inputCls} autoFocus />
      )}
    </div>
  );
}

export function BusinessSignup({ onDone, submitLabel = "Create my account" }: { onDone: () => void; submitLabel?: string }) {
  const { createAccount } = useSession();
  const { refresh } = useMyTools();
  const { busy, run } = useLocked();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [type, setType] = useState("");
  const [desc, setDesc] = useState("");
  const [error, setError] = useState<string | null>(null);

  const missing: string[] = [];
  if (!/\S+@\S+\.\S+/.test(email)) missing.push("your email");
  if (password.length < 8) missing.push("a password of 8 or more characters");
  if (!type) missing.push("your kind of business");
  else if (type === "all" && desc.trim().length < 2) missing.push("a few words about your business");
  const ready = missing.length === 0;

  const submit = () =>
    run(async () => {
      setError(null);
      const r = await createAccount(email, password);
      if (r.error) return setError(r.error);
      try {
        await apiFetch("/api/me/business", {
          method: "PUT",
          json: { business_type: type, business_description: type === "all" ? desc.trim() : null, contact_email: email.trim() },
        });
        if (type === "all" && desc.trim())
          fetch("/api/needs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "business_type", text: desc.trim() }) }).catch(() => {});
        await refresh();
        onDone();
      } catch (e) {
        setError((e as Error).message);
      }
    });

  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (ready) submit(); }}>
      <label className="grid gap-1">
        <span className="text-base font-semibold">Email</span>
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
      </label>
      <label className="grid gap-1">
        <span className="text-base font-semibold">Password <span className="font-normal text-muted">(8 or more characters)</span></span>
        <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
      </label>
      <BusinessTypePicker type={type} description={desc} onChange={(t, d) => { setType(t); setDesc(d); }} />
      {error && <p className="rounded-xl bg-bad-soft p-3 text-base text-bad" role="alert">{error}</p>}
      <Button type="submit" disabled={!ready || busy}>{busy ? "Creating your account…" : submitLabel}</Button>
      {missing.length > 0 && !busy && (
        <p className="rounded-xl bg-cream p-3 text-base text-muted" aria-live="polite">To continue, add: {missing.join("; ")}.</p>
      )}
    </form>
  );
}
