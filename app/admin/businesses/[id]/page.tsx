"use client";
// Edit (or add, id "new") a business profile; see its tool lists and history.
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/session";
import { Badge } from "@/components/ui";
import { fieldErrors } from "@/components/forms/fields";
import { BusinessForm, businessPayload } from "@/components/forms/BusinessForm";
import { SaveBar } from "@/components/forms/SaveBar";
import { ErrorBox, when } from "@/components/admin/common";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Biz = Record<string, any>;
const payload = businessPayload;

export default function BusinessDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();
  const [biz, setBiz] = useState<Biz | null>(isNew ? { software: [], problems: [], custom_problems: [] } : null);
  const [tools, setTools] = useState<{ tool_id: string; list: string }[]>([]);
  const [history, setHistory] = useState<{ tool_id: string; event: string; created_at: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<{ msg: string; fields?: string[] } | null>(null);

  useEffect(() => {
    if (isNew) return;
    apiFetch<{ business: Biz; tools: typeof tools; history: typeof history }>(`/api/admin/businesses/${id}`)
      .then((r) => {
        setBiz(r.business);
        setTools(r.tools);
        setHistory(r.history);
      })
      .catch((e) => setError({ msg: e.message }));
  }, [id, isNew]);


  async function save() {
    if (!biz) return;
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      if (isNew) {
        const r = await apiFetch<{ business: { id: string } }>("/api/admin/businesses", { method: "POST", json: payload(biz) });
        router.replace(`/admin/businesses/${r.business.id}`);
      } else {
        await apiFetch(`/api/admin/businesses/${id}`, { method: "PUT", json: payload(biz) });
        setMsg("Saved.");
      }
    } catch (e) {
      const err = e as Error & { fields?: string[] };
      setError({ msg: err.message, fields: err.fields });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this business and its history? This can't be undone.")) return;
    await apiFetch(`/api/admin/businesses/${id}`, { method: "DELETE" });
    router.push("/admin/businesses");
  }

  if (!biz) return error ? <ErrorBox error={error.msg} /> : <div className="skeleton h-96 rounded-2xl" />;

  return (
    <div className="grid grid-cols-1 gap-5">
      <div>
        <Link href="/admin/businesses" className="inline-flex min-h-11 items-center font-semibold text-brand">‹ All businesses</Link>
        <h2 className="mt-1 font-display text-3xl font-bold">{isNew ? "Add a business" : biz.name || "(no name)"}</h2>
      </div>

      <BusinessForm business={biz} onChange={setBiz} errors={fieldErrors(error?.fields)} />

      {!isNew && (
        <section className="grid gap-4 rounded-2xl border border-line bg-paper p-4 sm:grid-cols-2">
          <div>
            <h3 className="font-display text-lg font-bold">Their tools</h3>
            {tools.length === 0 ? <p className="text-sm text-muted">None yet.</p> : (
              <ul className="mt-2 grid gap-1">{tools.map((t) => <li key={t.tool_id} className="flex gap-2"><Badge tone={t.list === "using" ? "good" : t.list === "stopped" ? "bad" : "neutral"}>{t.list}</Badge>{t.tool_id}</li>)}</ul>
            )}
          </div>
          <div>
            <h3 className="font-display text-lg font-bold">History</h3>
            {history.length === 0 ? <p className="text-sm text-muted">Nothing yet.</p> : (
              <ul className="mt-2 grid gap-1 text-sm">{history.map((h, i) => <li key={i}>{when(h.created_at)}: {h.event.replace(/_/g, " ")} <strong>{h.tool_id}</strong></li>)}</ul>
            )}
          </div>
        </section>
      )}

      <SaveBar mode="admin" onSave={save} busy={busy} message={msg} error={error?.msg ?? null} saveLabel={isNew ? "Add business" : undefined}>
        {!isNew && <button onClick={remove} disabled={busy} className="min-h-12 rounded-xl border-2 border-bad px-4 font-semibold text-bad hover:bg-bad-soft">Delete business</button>}
      </SaveBar>
    </div>
  );
}
