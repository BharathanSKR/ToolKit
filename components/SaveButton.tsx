"use client";
// ☆ Save and "I'm using this": work with no sign-up (see lib/myTools.tsx).
// Each button locks the instant it's tapped (a ref, so even a same-frame double click is ignored)
// and stays locked, showing "Saving…", until the save is done.
import { useRef, useState } from "react";
import { useMyTools, type ListName } from "@/lib/myTools";
import { useSession } from "@/lib/session";
import type { ClientProfile } from "@/lib/profileClient";

/**
 * Saving tools is for business owners (or visitors who aren't signed in yet). Admins and tool makers
 * don't get Save / "I'm using this": it would quietly give their account a business profile.
 */
export function useCanSave(): boolean {
  const { session, anonymous, role, loading } = useSession();
  if (loading) return false;
  return !session || anonymous || role === "business";
}

/** Run an async action at most once at a time. */
export function useLocked() {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await fn();
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return { busy, run };
}

export function SaveButton({ toolId, profile, size = "md" }: { toolId: string; profile?: ClientProfile | null; size?: "md" | "lg" }) {
  const { lists, setList } = useMyTools();
  const { busy, run } = useLocked();
  const [error, setError] = useState<string | null>(null);
  const canSave = useCanSave();
  const state = lists[toolId];
  const saved = state === "shortlist" || state === "using";

  const toggle = () =>
    run(async () => {
      setError(null);
      try {
        await setList(toolId, saved ? null : "shortlist", profile);
      } catch (e) {
        setError((e as Error).message);
      }
    });

  const h = size === "lg" ? "min-h-14 text-lg" : "min-h-12 text-base";
  if (!canSave) return null;
  return (
    <span className="flex flex-col">
      <button type="button" onClick={toggle} disabled={busy} aria-pressed={saved} aria-busy={busy}
        className={`inline-flex ${h} items-center justify-center gap-2 rounded-2xl border-2 px-5 font-semibold transition active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 ${
          saved ? "border-sun bg-accent-soft text-accent" : "border-line bg-paper text-ink hover:border-brand"
        }`}>
        <span aria-hidden className="text-xl leading-none">{saved ? "★" : "☆"}</span>
        {busy ? "Saving…" : state === "using" ? "You use this" : saved ? "Saved" : "Save"}
      </button>
      {error && <span className="mt-1 text-sm text-bad" role="alert">{error}</span>}
    </span>
  );
}

/** "I'm using this" / "I stopped using it": tells us what the owner actually adopted (and feeds their next recommendations). */
export function UsingButton({ toolId, profile }: { toolId: string; profile?: ClientProfile | null }) {
  const { lists, setList } = useMyTools();
  const { busy, run } = useLocked();
  const canSave = useCanSave();
  const state = lists[toolId];
  const set = (list: ListName | null) => run(() => setList(toolId, list, profile));
  if (!canSave) return null;

  if (state === "using")
    return (
      <span className="flex flex-wrap items-center gap-2">
        <span className="inline-flex min-h-14 items-center gap-2 rounded-2xl bg-good-soft px-5 text-lg font-semibold text-good">✓ You use this</span>
        <button onClick={() => set("stopped")} disabled={busy} className="min-h-11 text-base text-muted underline hover:text-ink disabled:cursor-wait disabled:opacity-60">
          {busy ? "Saving…" : "I stopped using it"}
        </button>
      </span>
    );
  return (
    <button onClick={() => set("using")} disabled={busy} aria-busy={busy}
      className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-line bg-paper px-5 text-lg font-semibold hover:border-brand disabled:cursor-wait disabled:opacity-60">
      {busy ? "Saving…" : state === "stopped" ? "I'm using it again" : "I'm using this"}
    </button>
  );
}

/** A small action on the My tools page (Remove, I'm using this, …) with the same lock. */
export function ListAction({ toolId, list, label, primary }: { toolId: string; list: ListName | null; label: string; primary?: boolean }) {
  const { setList } = useMyTools();
  const { busy, run } = useLocked();
  return (
    <button onClick={() => run(() => setList(toolId, list))} disabled={busy} aria-busy={busy}
      className={`min-h-11 rounded-xl px-3 disabled:cursor-wait disabled:opacity-60 ${
        primary ? "border-2 border-line font-semibold hover:border-brand" : "text-base text-muted underline hover:text-ink"
      }`}>
      {busy ? "Saving…" : label}
    </button>
  );
}
