"use client";
// The sticky save bar under every form. The `mode` decides what saving means:
//   admin  : saved and live immediately
//   propose: sent to the review queue (vendors); nothing changes until an admin approves
//   self   : the owner's own profile
import type { ReactNode } from "react";

export type SaveMode = "admin" | "propose" | "self";

const LABEL: Record<SaveMode, { idle: string; busy: string; note: string }> = {
  admin: { idle: "Save (goes live now)", busy: "Saving…", note: "Admin changes go live right away." },
  propose: { idle: "Send for review", busy: "Sending…", note: "Our team reviews every change before it goes live." },
  self: { idle: "Save", busy: "Saving…", note: "" },
};

export function SaveBar({ mode, onSave, busy, disabled, message, error, saveLabel, children }: {
  mode: SaveMode; onSave: () => void; busy?: boolean; disabled?: boolean; message?: string | null; error?: string | null;
  saveLabel?: string; children?: ReactNode;
}) {
  const l = LABEL[mode];
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-line bg-cream/95 px-4 py-3 backdrop-blur">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onSave} disabled={busy || disabled}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-line disabled:text-muted">
          {busy ? l.busy : saveLabel ?? l.idle}
        </button>
        {message && <span className="font-semibold text-good" role="status">✓ {message}</span>}
        {error && <span className="font-semibold text-bad" role="alert">⚠ {error}</span>}
        {!message && !error && l.note && <span className="text-sm text-muted">{l.note}</span>}
        <span className="ml-auto flex flex-wrap gap-2">{children}</span>
      </div>
    </div>
  );
}
