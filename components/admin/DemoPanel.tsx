"use client";
// DEMO CONTROLS: lets us set up the system's circumstances during a demo (empty catalog, seeded
// catalog, run the scheduled jobs on demand). Clearly marked: these wouldn't exist in real use.
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import discovery from "@/config/discovery.json";
import { apiFetch, useSession } from "@/lib/session";

type Stats = { tools: number; vendors: number; pending_requests: number; businesses: number; owner_asks: number; discovery_queries: number };
type Action = "seed" | "discover" | "refresh" | "wipe" | "clear_accounts";

const OPEN_KEY = "toolkit.demoPanel.open";

export function DemoPanel({ onChanged }: { onChanged?: () => void }) {
  const { reviewer } = useSession(); // the shared judges' account doesn't get the two reset buttons
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState<Action | null>(null);
  const [log, setLog] = useState<{ ok: boolean; text: string }[]>([]);
  const [offset, setOffset] = useState(0);
  const [confirmWipe, setConfirmWipe] = useState<"wipe" | "clear_accounts" | null>(null);
  const [typed, setTyped] = useState("");

  useEffect(() => {
    try {
      const v = window.localStorage.getItem(OPEN_KEY);
      if (v !== null) setOpen(v === "1");
    } catch {
      /* ignore */
    }
  }, []);
  const toggle = () => {
    setOpen((o) => {
      try {
        window.localStorage.setItem(OPEN_KEY, o ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !o;
    });
  };

  const [credit, setCredit] = useState<{ used_usd: number | null; remaining_usd: number | null; limit_usd: number | null } | null>(null);
  const loadStats = useCallback(() => {
    apiFetch<Stats>("/api/admin/demo").then(setStats).catch(() => setStats(null));
    apiFetch<{ available: boolean; used_usd: number | null; remaining_usd: number | null; limit_usd: number | null }>("/api/admin/usage")
      .then((u) => setCredit(u.available ? u : null))
      .catch(() => setCredit(null));
  }, []);
  useEffect(loadStats, [loadStats]);

  async function run(action: Action) {
    setBusy(action);
    try {
      const body = action === "wipe" || action === "clear_accounts" ? { action, confirm: typed } : action === "discover" ? { action, offset } : action === "refresh" ? { action, limit: 2 } : { action };
      const r = await apiFetch<{ message: string; next_offset?: number }>("/api/admin/demo", { method: "POST", json: body });
      setLog((l) => [{ ok: true, text: r.message }, ...l].slice(0, 5));
      if (r.next_offset !== undefined) setOffset(r.next_offset);
      if (action === "wipe" || action === "clear_accounts") {
        setConfirmWipe(null);
        setTyped("");
      }
      loadStats();
      onChanged?.();
    } catch (e) {
      setLog((l) => [{ ok: false, text: (e as Error).message }, ...l].slice(0, 5));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-label="Demo controls"
      className="mb-6 overflow-hidden rounded-3xl border-2 border-dashed border-accent bg-[repeating-linear-gradient(135deg,#fdf1e1_0,#fdf1e1_14px,#fbe8cf_14px,#fbe8cf_28px)]"
    >
      <button onClick={toggle} className="flex min-h-12 w-full items-center gap-3 px-5 py-3 text-left" aria-expanded={open}>
        <span className="rounded-lg bg-accent px-2 py-1 text-sm font-bold uppercase tracking-wider text-white">Demo</span>
        <span className="flex-1">
          <span className="block font-bold text-accent">Demo controls (for presentations only)</span>
          {stats && (
            <span className="block text-sm text-warn">
              {stats.tools} tools · {stats.vendors} companies · {stats.pending_requests} waiting for review · {stats.businesses} businesses · {stats.owner_asks} owner asks
            </span>
          )}
          {credit?.remaining_usd != null && (
            <span className="block text-sm font-semibold text-warn">
              AI credit: ${credit.remaining_usd.toFixed(2)} left{credit.limit_usd != null ? ` of $${credit.limit_usd}` : ""}
              {credit.used_usd != null ? ` (${credit.used_usd < 1 ? `${Math.round(credit.used_usd * 100)}¢` : `$${credit.used_usd.toFixed(2)}`} used)` : ""}
            </span>
          )}
        </span>
        <span aria-hidden className={`text-2xl text-accent transition ${open ? "rotate-90" : ""}`}>›</span>
      </button>

      {open && (
        <div className="grid gap-4 border-t-2 border-dashed border-accent/50 bg-paper/70 px-5 py-4">
          <p className="text-sm text-warn">
            These buttons set up the system for a demo and run the scheduled jobs on demand. In real use, the search runs monthly and the price re-check every 90 days on their own.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <DemoButton busy={busy === "seed"} disabled={!!busy} onClick={() => run("seed")} icon="🌱" title="Load our tools" text="Import every tool from tools.csv (adds and updates; never duplicates)." />
            <DemoButton busy={false} disabled={!!busy}
              onClick={() => {
                const n = offset % discovery.queries.length;
                setOffset(n + 1);
                router.push(`/admin/find?q=${encodeURIComponent(discovery.queries[n].q)}&scheduled=${n + 1}&auto=1`);
              }}
              icon="🔎" title="Search for new tools" text={`Run the monthly search now (search ${(offset % discovery.queries.length) + 1} of ${discovery.queries.length}). You pick what to add.`} />
            <DemoButton busy={busy === "refresh"} disabled={!!busy} onClick={() => run("refresh")} icon="↻" title="Re-check prices" text="Run the 90-day re-check on the 2 oldest tools now. Changes go to Requests." />
            {!reviewer && <DemoButton busy={false} disabled={!!busy} onClick={() => { setConfirmWipe("wipe"); setTyped(""); }} icon="🧹" title="Clear all tools & companies" text="Empty the catalog and the review queue. Businesses and accounts stay." danger />}
            {!reviewer && <DemoButton busy={false} disabled={!!busy} onClick={() => { setConfirmWipe("clear_accounts"); setTyped(""); }} icon="👥" title="Clear owner & vendor accounts" text="Delete every business, owner ask and non-admin account. Admin accounts stay." danger />}
          </div>

          {confirmWipe && (
            <div className="rise flex flex-wrap items-center gap-3 rounded-2xl border-2 border-bad bg-bad-soft p-4">
              <p className="flex-1 font-semibold text-bad">
                {confirmWipe === "wipe"
                  ? "This deletes every tool, company and request. Type DELETE to confirm."
                  : "This deletes every business, every owner ask, and every business-owner and tool-maker account (admins stay). Type DELETE to confirm."}
              </p>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="DELETE" className="min-h-11 w-32 rounded-xl border-2 border-bad bg-paper px-3 font-mono" />
              <button disabled={typed !== "DELETE" || !!busy} onClick={() => run(confirmWipe)} className="min-h-11 rounded-xl bg-bad px-4 font-semibold text-white disabled:opacity-40">
                {busy === confirmWipe ? "Clearing…" : confirmWipe === "wipe" ? "Clear everything" : "Clear accounts"}
              </button>
              <button onClick={() => { setConfirmWipe(null); setTyped(""); }} className="min-h-11 rounded-xl px-3 font-semibold text-bad">Cancel</button>
            </div>
          )}

          {log.length > 0 && (
            <ul className="grid gap-1 text-sm" aria-live="polite">
              {log.map((l, i) => (
                <li key={i} className={`rounded-lg px-3 py-2 ${l.ok ? "bg-good-soft text-good" : "bg-bad-soft text-bad"}`}>{l.ok ? "✓" : "✗"} {l.text}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function DemoButton({ icon, title, text, onClick, busy, disabled, danger }: { icon: string; title: string; text: string; onClick: () => void; busy: boolean; disabled: boolean; danger?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`flex min-h-24 flex-col items-start gap-1 rounded-2xl border-2 bg-paper p-4 text-left transition hover:shadow-md disabled:opacity-60 ${danger ? "border-bad/40 hover:border-bad" : "border-line hover:border-accent"}`}>
      <span className={`font-semibold ${danger ? "text-bad" : "text-ink"}`}><span aria-hidden className="mr-1">{icon}</span>{busy ? "Working…" : title}</span>
      <span className="text-sm text-muted">{text}</span>
    </button>
  );
}
