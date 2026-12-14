"use client";
// Review one request: see where it came from and what the checker noted, fix fields, approve or reject.
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/session";
import { Badge } from "@/components/ui";
import { ToolForm, toolPayload, type ToolDraft } from "@/components/forms/ToolForm";
import { ToolPreview } from "@/components/forms/ToolPreview";
import { fieldErrors } from "@/components/forms/fields";
import { validateTool } from "@/lib/card";
import { VendorForm, vendorPayload, type VendorDraft } from "@/components/forms/VendorForm";
import { Btn, ErrorBox, ORIGIN_LABEL, TYPE_LABEL, Toolbar, when } from "@/components/admin/common";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Req = {
  id: string; type: string; origin: string; status: string; source_url: string | null; payload: Record<string, any>;
  diff: { field: string; from: unknown; to: unknown }[] | null; candidate_name: string | null; candidate_domain: string | null;
  query: string | null; citations: { url: string; title: string }[]; admin_note: string | null; review_note: string | null;
  submitted_at: string; reviewed_at: string | null; target_tool_id: string | null;
};

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "-" : Array.isArray(v) ? (v.length ? v.map((x) => (typeof x === "object" ? JSON.stringify(x) : x)).join(", ") : "-") : typeof v === "object" ? JSON.stringify(v) : String(v));

export default function RequestDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [req, setReq] = useState<Req | null>(null);
  const [draft, setDraft] = useState<Record<string, any> | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ msg: string; fields?: string[] } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});

  useEffect(() => {
    apiFetch<{ request: Req }>(`/api/admin/requests/${id}`)
      .then((r) => {
        setReq(r.request);
        setDraft(r.request.payload);
      })
      .catch((e) => setError({ msg: e.message }));
  }, [id]);

  const isTool = req?.type === "add_tool" || req?.type === "update_tool";

  /** Approve or reject; with andNext, jump straight to the next waiting request. */
  async function decide(action: "approve" | "reject", andNext = false) {
    if (!req || !draft) return;
    // a tool-maker account is its company: turning the company request down deletes the account
    if (action === "reject" && (req.type === "claim_vendor" || req.type === "add_vendor")) {
      const who = (req.type === "claim_vendor" ? draft.work_email : draft.contact_email) ?? "the requester";
      const what = req.type === "add_vendor" ? `removes the new company "${req.candidate_name}" and ` : "";
      if (!confirm(`Rejecting this ${what}deletes the tool-maker account ${who}. They can sign up again later.

Continue?`)) return;
    }
    const payload = req.type === "add_vendor" || req.type === "update_vendor" ? vendorPayload(draft) : isTool ? toolPayload(draft) : draft;
    if (action === "approve" && isTool) {
      const problems = validateTool(payload);
      if (problems.length) {
        setFieldErrs(fieldErrors(problems));
        setError({ msg: `${problems.length} field${problems.length === 1 ? " needs" : "s need"} fixing before this can go live. See the red notes.` });
        return;
      }
    }
    setBusy(true);
    setError(null);
    setFieldErrs({});
    try {
      const r = await apiFetch<{ result: string }>(`/api/admin/requests/${id}`, { method: "POST", json: { action, payload, note: note || null } });
      if (andNext) {
        const q = await apiFetch<{ requests: { id: string }[] }>("/api/admin/requests?status=pending");
        const next = q.requests.find((x) => x.id !== id);
        if (next) return router.push(`/admin/requests/${next.id}`);
      }
      setDone(r.result);
    } catch (e) {
      const err = e as Error & { fields?: string[] };
      setFieldErrs(fieldErrors(err.fields));
      setError({ msg: err.message, fields: err.fields });
    } finally {
      setBusy(false);
    }
  }

  if (error && !req) return <ErrorBox error={error.msg} />;
  if (!req || !draft) return <div className="skeleton h-96 rounded-2xl" />;

  if (done) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border-2 border-line bg-paper p-8 text-center">
        <p className="text-4xl" aria-hidden>✓</p>
        <p className="mt-2 text-xl font-semibold">{done}</p>
        <div className="mt-5 flex justify-center gap-3">
          <Btn onClick={() => router.push("/admin/requests")}>Back to the queue</Btn>
          <Btn tone="plain" onClick={async () => {
            const q = await apiFetch<{ requests: { id: string }[] }>("/api/admin/requests?status=pending");
            const next = q.requests.find((x) => x.id !== id);
            router.push(next ? `/admin/requests/${next.id}` : "/admin/requests");
          }}>Next request →</Btn>
          {req.type.includes("tool") && draft.id && <Btn tone="plain" onClick={() => router.push(`/tool/${draft.id}`)}>More details</Btn>}
        </div>
      </div>
    );
  }

  const pending = req.status === "pending";
  const notes = (req.admin_note ?? "").split("\n").filter(Boolean);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid grid-cols-1 gap-5">
        <div>
          <Link href="/admin/requests" className="inline-flex min-h-11 items-center font-semibold text-brand">‹ All requests</Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone="brand">{TYPE_LABEL[req.type] ?? req.type}</Badge>
            <Badge>{ORIGIN_LABEL[req.origin] ?? req.origin}</Badge>
            <Badge tone={req.status === "pending" ? "warn" : req.status === "approved" ? "good" : "bad"}>{req.status}</Badge>
          </div>
          <h2 className="mt-2 font-display text-3xl font-bold">{req.candidate_name ?? "(no name)"}</h2>
          <p className="text-base text-muted">
            {req.candidate_domain}{req.source_url && <> · <a href={req.source_url} target="_blank" rel="noopener noreferrer" className="underline">open their site ↗</a></>} · submitted {when(req.submitted_at)}
          </p>
        </div>

        {req.type === "update_tool" && req.diff && (
          <section className="rounded-2xl border-2 border-warn/30 bg-warn-soft p-4">
            <h3 className="font-display text-lg font-bold text-warn">What would change ({req.diff.length})</h3>
            <table className="mt-2 w-full text-left text-sm">
              <thead><tr className="text-muted"><th className="py-1 pr-3">Field</th><th className="py-1 pr-3">Now</th><th className="py-1">Proposed</th></tr></thead>
              <tbody>
                {req.diff.map((d) => (
                  <tr key={d.field} className="border-t border-warn/20 align-top">
                    <td className="py-2 pr-3 font-semibold">{d.field.replace(/_/g, " ")}</td>
                    <td className="py-2 pr-3 text-bad line-through decoration-bad/40">{show(d.from)}</td>
                    <td className="py-2 font-semibold text-good">{show(d.to)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {req.type === "claim_vendor" && (
          <section className="rounded-2xl border-2 border-line bg-paper p-5">
            <h3 className="font-display text-xl font-bold">Who is claiming this company</h3>
            <dl className="mt-3 grid gap-2 text-base sm:grid-cols-2">
              <div><dt className="text-sm text-muted">Name</dt><dd className="font-semibold">{draft.contact_name}</dd></div>
              <div><dt className="text-sm text-muted">Job title</dt><dd className="font-semibold">{draft.job_title ?? "-"}</dd></div>
              <div><dt className="text-sm text-muted">Work email</dt><dd className="font-semibold">{draft.work_email}</dd></div>
              <div><dt className="text-sm text-muted">Phone</dt><dd className="font-semibold">{draft.phone ?? "-"}</dd></div>
              {draft.message && <div className="sm:col-span-2"><dt className="text-sm text-muted">Message</dt><dd>{draft.message}</dd></div>}
              <div className="sm:col-span-2"><dt className="text-sm text-muted">Proof they gave</dt><dd className="whitespace-pre-wrap rounded-lg bg-cream p-2">{draft.proof || "None given"}</dd></div>
            </dl>
            <p className="mt-4 text-sm text-muted">Approving gives this person control over the company&apos;s listing. Their edits still come here for review.</p>
          </section>
        )}

        {req.type === "remove_tool" && (
          <section className="rounded-2xl border-2 border-bad/30 bg-bad-soft p-5 text-bad">
            <h3 className="font-display text-xl font-bold">The vendor asked to remove this tool</h3>
            <p className="mt-1">Approving deletes <strong>{req.candidate_name}</strong> from the site.{draft.reason ? ` Their reason: ${draft.reason}` : ""}</p>
            {req.target_tool_id && <Link href={`/tool/${req.target_tool_id}`} className="mt-2 inline-flex min-h-11 items-center font-semibold underline">See the tool page ↗</Link>}
          </section>
        )}

        {(req.type === "add_tool" || req.type === "update_tool") && (
          <ToolForm tool={draft as ToolDraft} onChange={setDraft} vendorEditable={req.type === "add_tool"} errors={fieldErrs} />
        )}
        {(req.type === "add_vendor" || req.type === "update_vendor") && <VendorForm vendor={draft as VendorDraft} onChange={setDraft} errors={fieldErrs} />}

        {error && <ErrorBox error={error.msg} fields={error.fields} />}

        {pending ? (
          <Toolbar>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional, e.g. why you rejected it)"
              className="min-h-11 min-w-56 flex-1 rounded-xl border-2 border-line bg-paper px-3" />
            <Btn tone="danger" disabled={busy} onClick={() => decide("reject", true)}>Reject &amp; next</Btn>
            <Btn tone="plain" disabled={busy} onClick={() => decide("approve")}>
              {busy ? "Saving…" : req.type === "claim_vendor" ? "Approve claim" : req.type.includes("update") ? "Approve changes" : "Approve & publish"}
            </Btn>
            <Btn disabled={busy} onClick={() => decide("approve", true)}>{busy ? "Saving…" : "Approve & next →"}</Btn>
          </Toolbar>
        ) : (
          <p className="rounded-2xl bg-paper p-4 text-base text-muted">
            This request was {req.status}{req.reviewed_at ? ` on ${when(req.reviewed_at)}` : ""}.{req.review_note ? ` Note: ${req.review_note}` : ""}
          </p>
        )}
      </div>

      <aside className="grid content-start gap-4 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
        {isTool && <ToolPreview tool={draft as ToolDraft} />}
        <section className="rounded-2xl border-2 border-line bg-paper p-4">
          <h3 className="font-display text-lg font-bold">Notes for the reviewer</h3>
          {notes.length ? (
            <ul className="mt-2 grid gap-2 text-sm">
              {notes.map((n, i) => (
                <li key={i} className={`rounded-lg p-2 ${n.startsWith("⚠") || /removed|not allowed|needs a value/.test(n) ? "bg-warn-soft text-warn" : n.startsWith("✓") ? "bg-good-soft text-good" : "bg-cream"}`}>{n}</li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-muted">No notes.</p>}
        </section>
        {req.query && (
          <section className="rounded-2xl border-2 border-line bg-paper p-4">
            <h3 className="font-display text-lg font-bold">Found by searching for</h3>
            <p className="mt-1 text-sm">&ldquo;{req.query}&rdquo;</p>
            {req.citations.length > 0 && (
              <ul className="mt-2 grid gap-1 text-sm">
                {req.citations.slice(0, 8).map((c) => (
                  <li key={c.url}><a href={c.url} target="_blank" rel="noopener noreferrer" className="text-brand underline">{c.title || c.url}</a></li>
                ))}
              </ul>
            )}
          </section>
        )}
        <section className="rounded-2xl bg-brand-soft p-4 text-sm text-brand-dark">
          <p className="font-semibold">Before you approve</p>
          <ul className="mt-1 list-disc pl-5">
            <li>Open their site and check the price and terms yourself.</li>
            <li>Add outside proof the company is real (LinkedIn, Crunchbase, news).</li>
            <li>Leave anything you can&apos;t confirm as unknown. It lowers the trust score, which is the honest result.</li>
          </ul>
        </section>
      </aside>
    </div>
  );
}
