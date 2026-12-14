"use client";
// Grow the catalog:
//   1. Search: lists candidates in ~10s. Nothing is added until you press "Add to Requests".
//   2. Add from a link: AI pre-fills the form from their site.
// Everything added lands in Requests for a person to approve.
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/session";
import { Badge } from "@/components/ui";
import { ErrorBox } from "@/components/admin/common";
import discovery from "@/config/discovery.json";

type Candidate = { name: string; url: string; outcome: string; why?: string; detail?: string; source?: { url: string; title: string } };
type AddState = { state: "adding" | "added" | "failed"; message?: string; request_id?: string };

const STATUS: Record<string, { label: string; tone: "good" | "neutral" | "warn" | "bad" }> = {
  dry_run: { label: "New", tone: "good" },
  known: { label: "Already have it", tone: "neutral" },
  not_in_results: { label: "Skipped: not in the search results", tone: "warn" },
  not_a_vendor: { label: "Skipped: not a product site", tone: "warn" },
  site_failed: { label: "Skipped: the site wouldn't open", tone: "bad" },
};

/** Seconds since a start time, ticking while `on`. */
function useElapsed(on: boolean) {
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!on) return;
    setS(0);
    const t0 = Date.now();
    const id = setInterval(() => setS(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, [on]);
  return s;
}

function Find() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [next, setNext] = useState(Number(sp.get("scheduled") ?? 0) % discovery.queries.length);
  const [searching, setSearching] = useState(false);
  const [searchedFor, setSearchedFor] = useState<string | null>(null);
  const [results, setResults] = useState<Candidate[] | null>(null);
  const [adds, setAdds] = useState<Record<string, AddState>>({});
  const [error, setError] = useState<string | null>(null);
  const elapsed = useElapsed(searching);
  const lastAuto = useRef<string | null>(null); // the ?q=…&auto=1 search we last ran
  const runId = useRef(0); // newest search wins if two overlap

  const canSearch = q.trim().length >= 5 && !searching;

  async function search(text: string) {
    if (text.trim().length < 5) return;
    const id = ++runId.current;
    setSearching(true);
    setError(null);
    setResults(null);
    setAdds({});
    setSearchedFor(text.trim());
    try {
      const r = await apiFetch<{ events: Candidate[] }>("/api/admin/discover", { method: "POST", json: { q: text.trim() } });
      if (id === runId.current) setResults(r.events);
    } catch (e) {
      if (id === runId.current) setError((e as Error).message);
    } finally {
      if (id === runId.current) setSearching(false);
    }
  }

  // opened from the demo panel or Owner asks with ?q=…&auto=1. Runs again whenever that link changes,
  // e.g. pressing "Search for new tools" again while already on this page.
  const autoKey = sp.get("auto") === "1" ? `${sp.get("q") ?? ""}|${sp.get("scheduled") ?? ""}` : null;
  useEffect(() => {
    if (!autoKey || lastAuto.current === autoKey) return;
    lastAuto.current = autoKey;
    const text = sp.get("q") ?? "";
    setQ(text);
    setNext(Number(sp.get("scheduled") ?? 0) % discovery.queries.length);
    search(text);
  }, [autoKey]); // eslint-disable-line react-hooks/exhaustive-deps

  async function add(c: Candidate) {
    setAdds((a) => ({ ...a, [c.url]: { state: "adding" } }));
    try {
      const r = await apiFetch<{ status: string; request_id?: string; message?: string }>("/api/admin/discover/add", {
        method: "POST",
        json: { name: c.name, url: c.url, why: c.why ?? null, query: searchedFor, source: c.source ?? null },
      });
      setAdds((a) => ({ ...a, [c.url]: r.status === "queued" ? { state: "added", request_id: r.request_id } : { state: "failed", message: r.message } }));
    } catch (e) {
      setAdds((a) => ({ ...a, [c.url]: { state: "failed", message: (e as Error).message } }));
    }
  }

  const newOnes = results?.filter((r) => r.outcome === "dry_run") ?? [];
  const others = results?.filter((r) => r.outcome !== "dry_run") ?? [];

  return (
    <div className="grid grid-cols-1 gap-6">
      <section className="rounded-3xl border-2 border-line bg-paper p-5">
        <h2 className="font-display text-2xl font-bold">Search for new tools</h2>
        <p className="mt-1 text-base text-muted">
          We search the web and keep only real product sites that showed up in the results. You pick which ones to add. Each one is pre-filled from their website and waits in Requests for approval.
        </p>

        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSearch) search(q);
          }}
        >
          <label htmlFor="q" className="sr-only">What to search for</label>
          <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. AI booking assistant for dog groomers"
            className="min-h-14 min-w-0 flex-1 rounded-2xl border-2 border-line px-4 text-lg outline-none focus:border-brand" />
          <button type="submit" disabled={!canSearch}
            className={`min-h-14 rounded-2xl px-8 text-lg font-semibold transition ${canSearch ? "bg-brand text-white shadow-sm hover:bg-brand-dark" : "cursor-not-allowed bg-line text-muted"}`}>
            {searching ? `Searching… ${elapsed}s` : "Search"}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Or use our scheduled search ({next + 1} of {discovery.queries.length}):</span>
          <button type="button" onClick={() => { setQ(discovery.queries[next].q); setNext((n) => (n + 1) % discovery.queries.length); }}
            className="min-h-9 rounded-full border border-line bg-cream px-3 text-left hover:border-brand">
            &ldquo;{discovery.queries[next].q}&rdquo;: put it in the box
          </button>
        </div>
        {q.trim().length > 0 && q.trim().length < 5 && <p className="mt-2 text-sm text-muted">Type a few more words to search.</p>}

        {searching && (
          <p className="mt-4 rounded-2xl bg-cream p-4 text-base text-muted" role="status">
            Searching the web for &ldquo;{searchedFor}&rdquo;… this takes about 10 seconds. ({elapsed}s)
          </p>
        )}
        <div className="mt-4"><ErrorBox error={error} /></div>

        {results && (
          <div className="mt-2 grid gap-3" aria-live="polite">
            <p className="text-base font-semibold">
              {newOnes.length ? `${newOnes.length} new tool${newOnes.length === 1 ? "" : "s"} found for “${searchedFor}”` : `Nothing new found for “${searchedFor}”.`}
            </p>
            {newOnes.map((c) => {
              const a = adds[c.url];
              return (
                <div key={c.url} className="flex flex-wrap items-start gap-3 rounded-2xl border-2 border-line p-4">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">{c.name} <Badge tone="good">New</Badge></p>
                    <a href={c.url} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-brand underline">{c.url} ↗</a>
                    {c.why && <p className="mt-1 text-base">{c.why}</p>}
                    {c.source && <p className="mt-1 text-sm text-muted">Seen in: <a href={c.source.url} target="_blank" rel="noopener noreferrer" className="underline">{c.source.title || c.source.url}</a></p>}
                  </div>
                  <div className="flex min-w-48 flex-col items-stretch gap-1">
                    {!a && <button onClick={() => add(c)} className="min-h-11 rounded-xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark">+ Add to Requests</button>}
                    {a?.state === "adding" && <AddingButton />}
                    {a?.state === "added" && <Link href={`/admin/requests/${a.request_id}`} className="flex min-h-11 items-center justify-center rounded-xl bg-good-soft px-4 font-semibold text-good">✓ Added. Review it →</Link>}
                    {a?.state === "failed" && (
                      <>
                        <p className="rounded-xl bg-bad-soft p-2 text-sm text-bad">{a.message}</p>
                        <button onClick={() => add(c)} className="min-h-11 rounded-xl border-2 border-line px-4 font-semibold">Try again</button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            {others.length > 0 && (
              <details className="rounded-2xl bg-cream p-3">
                <summary className="min-h-11 cursor-pointer content-center font-semibold text-muted">Also found, but skipped ({others.length})</summary>
                <ul className="mt-2 grid gap-2">
                  {others.map((c) => (
                    <li key={c.url} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold">{c.name}</span>
                      <a href={c.url} target="_blank" rel="noopener noreferrer" className="break-all text-brand underline">{c.url}</a>
                      <Badge tone={STATUS[c.outcome]?.tone ?? "neutral"}>{STATUS[c.outcome]?.label ?? c.outcome}</Badge>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </section>

      <AddFromLink />
    </div>
  );
}

function AddingButton() {
  const s = useElapsed(true);
  return <span className="flex min-h-11 items-center justify-center rounded-xl bg-cream px-4 text-sm font-semibold text-muted">Reading their site… {s}s</span>;
}

function AddFromLink() {
  const [url, setUrl] = useState("");
  const [pasted, setPasted] = useState("");
  const [showPaste, setShowPaste] = useState(false);
  const [busy, setBusy] = useState(false);
  const elapsed = useElapsed(busy);
  const [result, setResult] = useState<{ status: string; request_id?: string; message?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const valid = /^https?:\/\/\S+\.\S+/.test(url.trim());

  async function go() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await apiFetch("/api/admin/extract", { method: "POST", json: { url: url.trim(), ...(pasted ? { pasted_text: pasted } : {}) } }));
    } catch (e) {
      setError((e as Error).message);
      setShowPaste(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-3xl border-2 border-line bg-paper p-5">
      <h2 className="font-display text-2xl font-bold">Add from a link</h2>
      <p className="mt-1 text-base text-muted">Already know the tool? Paste its website. We read their pages and pre-fill the form, then check every price and link against the page.</p>
      <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (valid && !busy) go(); }}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" type="url"
          className="min-h-14 min-w-0 flex-1 rounded-2xl border-2 border-line px-4 text-lg outline-none focus:border-brand" />
        <button type="submit" disabled={!valid || busy}
          className={`min-h-14 rounded-2xl px-6 text-lg font-semibold ${valid && !busy ? "bg-brand text-white hover:bg-brand-dark" : "cursor-not-allowed bg-line text-muted"}`}>
          {busy ? `Reading their site… ${elapsed}s` : "Read & pre-fill"}
        </button>
      </form>
      {showPaste ? (
        <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} rows={5} placeholder="Site blocked us? Paste the text of their pricing / about page here, then press Read & pre-fill again."
          className="mt-3 w-full rounded-xl border-2 border-line p-3 text-base outline-none focus:border-brand" />
      ) : (
        <button onClick={() => setShowPaste(true)} className="mt-2 min-h-11 text-sm text-muted underline">Their site blocks us? Paste page text instead</button>
      )}
      <div className="mt-3"><ErrorBox error={error} /></div>
      {result && (
        <p className="mt-3 rounded-2xl bg-good-soft p-4 text-base text-good">
          {result.status === "queued" ? <>✓ Draft ready. <Link href={`/admin/requests/${result.request_id}`} className="font-semibold underline">Review it now →</Link></> : result.message}
        </p>
      )}
    </section>
  );
}

export default function FindPage() {
  return (
    <Suspense fallback={null}>
      <Find />
    </Suspense>
  );
}
