"use client";
// "My business" on the owner's home page: see and edit their answers, or start a new search.
import { useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/session";
import { integrations, businessTypes, labelFor } from "@/lib/config";
import { BusinessTypePicker, inputCls } from "@/components/accounts/BusinessSignup";
import { MultiField } from "@/components/forms/fields";
import { useLocked } from "@/components/SaveButton";

type Biz = { name?: string | null; business_type: string | null; business_description: string | null; software: string[] };

export function MyBusinessCard({ business, email, onSaved }: { business: Biz | null; email: string | null; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Biz>(business ?? { business_type: null, business_description: null, software: [] });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const { busy, run } = useLocked();

  const typeLabel = business?.business_type === "all" && business.business_description
    ? business.business_description
    : business?.business_type ? labelFor(businessTypes.map((b) => ({ id: b.id, label: b.short ?? b.label })), business.business_type) : "Not set";

  const save = () =>
    run(async () => {
      setError(null);
      try {
        await apiFetch("/api/me/business", {
          method: "PUT",
          json: {
            name: draft.name?.trim() || null,
            business_type: draft.business_type || null,
            business_description: draft.business_type === "all" ? draft.business_description?.trim() || null : null,
            software: draft.software,
          },
        });
        setEditing(false);
        setSaved(true);
        onSaved();
      } catch (e) {
        setError((e as Error).message);
      }
    });

  return (
    <section className="rounded-3xl border-2 border-line bg-paper p-5" aria-label="My business">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">{business?.name || "My business"}</h2>
          {email && <p className="text-sm text-muted">Signed in as {email}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {!editing && (
            <button onClick={() => { setDraft(business ?? draft); setEditing(true); setSaved(false); }}
              className="min-h-11 rounded-xl border-2 border-line px-4 font-semibold hover:border-brand">Edit</button>
          )}
          <Link href="/start" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark">Start a new search →</Link>
        </div>
      </div>

      {!editing ? (
        <dl className="mt-3 grid gap-2 text-base sm:grid-cols-2">
          <div><dt className="text-sm text-muted">Type</dt><dd className="font-semibold">{typeLabel}</dd></div>
          <div><dt className="text-sm text-muted">Uses</dt><dd className="font-semibold">{business?.software?.length ? business.software.map((s) => labelFor(integrations, s)).join(", ") : "Not set"}</dd></div>
          {saved && <p className="text-good sm:col-span-2">✓ Saved</p>}
        </dl>
      ) : (
        <div className="rise mt-4 grid gap-4">
          <label className="grid gap-1">
            <span className="text-base font-semibold">Business name <span className="font-normal text-muted">(optional)</span></span>
            <input value={draft.name ?? ""} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={inputCls} />
          </label>
          <BusinessTypePicker type={draft.business_type ?? ""} description={draft.business_description ?? ""}
            onChange={(t, d) => setDraft({ ...draft, business_type: t || null, business_description: d || null })} />
          <MultiField label="Software you already use" value={draft.software} onChange={(v) => setDraft({ ...draft, software: v })} options={integrations} />
          {error && <p className="rounded-xl bg-bad-soft p-3 text-bad" role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button onClick={save} disabled={busy} className="min-h-12 rounded-xl bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
              {busy ? "Saving…" : "Save"}
            </button>
            <button onClick={() => setEditing(false)} className="min-h-12 rounded-xl px-4 font-semibold text-muted hover:text-ink">Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
