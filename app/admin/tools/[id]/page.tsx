"use client";
// Edit a tool, or add one (id "new", ?vendor=<vendor id>). Admin edits go live right away.
// Left: the form (unknowns amber, problems red next to the field). Right: live preview + trust.
import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/session";
import { ToolForm, emptyTool, toolPayload, type ToolDraft } from "@/components/forms/ToolForm";
import { ToolPreview } from "@/components/forms/ToolPreview";
import { SaveBar } from "@/components/forms/SaveBar";
import { fieldErrors } from "@/components/forms/fields";
import { validateTool } from "@/lib/card";
import { ErrorBox } from "@/components/admin/common";

function ToolEditor({ id }: { id: string }) {
  const isNew = id === "new";
  const sp = useSearchParams();
  const vendorId = sp.get("vendor");
  const router = useRouter();
  const [tool, setTool] = useState<ToolDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [resync, setResync] = useState<{ busy: boolean; text?: string; request_id?: string; failed?: boolean }>({ busy: false });

  useEffect(() => {
    if (isNew) {
      apiFetch<{ vendors: ToolDraft[] }>("/api/admin/vendors")
        .then((r) => {
          const v = r.vendors.find((x) => x.id === vendorId);
          setTool({ ...emptyTool(), vendor: v ?? emptyTool().vendor, vendor_id: v?.id });
        })
        .catch((e) => setLoadError(e.message));
      return;
    }
    apiFetch<{ tools: ToolDraft[] }>("/api/admin/tools")
      .then((r) => {
        const t = r.tools.find((x) => x.id === id);
        if (!t) throw new Error("Tool not found.");
        setTool(t);
      })
      .catch((e) => setLoadError(e.message));
  }, [id, isNew, vendorId]);

  const change = (t: ToolDraft) => {
    setTool(t);
    setMsg(null);
    if (Object.keys(errors).length) setErrors(fieldErrors(validateTool(toolPayload(t)))); // clear errors as they're fixed
  };

  async function save() {
    if (!tool) return;
    const payload = toolPayload(tool);
    const problems = validateTool(payload);
    if (problems.length) {
      setErrors(fieldErrors(problems));
      setSaveError(`${problems.length} field${problems.length === 1 ? " needs" : "s need"} fixing. See the red notes.`);
      return;
    }
    setBusy(true);
    setErrors({});
    setSaveError(null);
    setMsg(null);
    try {
      if (isNew) {
        await apiFetch("/api/admin/tools", { method: "POST", json: payload });
        router.replace(`/admin/tools/${tool.id}`);
      } else {
        await apiFetch(`/api/admin/tools/${id}`, { method: "PUT", json: payload });
        setMsg("Saved. It's live now.");
      }
    } catch (e) {
      const err = e as Error & { fields?: string[] };
      setErrors(fieldErrors(err.fields));
      setSaveError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!tool || !confirm(`Delete "${tool.name}"? This can't be undone.`)) return;
    await apiFetch(`/api/admin/tools/${id}`, { method: "DELETE" });
    router.push(tool.vendor_id ? `/admin/vendors/${tool.vendor_id}` : "/admin/vendors");
  }

  async function runResync() {
    setResync({ busy: true });
    try {
      const r = await apiFetch<{ status: string; message: string; request_id?: string }>(`/api/tools/${id}/resync`, { method: "POST" });
      setResync({ busy: false, text: r.message, request_id: r.request_id });
    } catch (e) {
      setResync({ busy: false, text: (e as Error).message, failed: true });
    }
  }

  if (!tool) return loadError ? <ErrorBox error={loadError} /> : <div className="skeleton h-96 rounded-2xl" />;
  const back = tool.vendor_id ? `/admin/vendors/${tool.vendor_id}` : "/admin/vendors";

  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={back} className="inline-flex min-h-11 items-center font-semibold text-brand">‹ {tool.vendor?.name || "Companies"}</Link>
          <h2 className="mt-1 font-display text-3xl font-bold">{isNew ? "Add a tool" : tool.name}</h2>
          {!isNew && <Link href={`/tool/${id}`} className="text-base text-brand underline">Open the public page ↗</Link>}
        </div>
        {!isNew && (
          <div className="flex flex-col items-end gap-1">
            <button onClick={runResync} disabled={resync.busy}
              className="inline-flex min-h-11 items-center rounded-xl border-2 border-brand px-4 font-semibold text-brand hover:bg-brand-soft disabled:opacity-50">
              {resync.busy ? "Reading their website…" : "↻ Resync from their website"}
            </button>
            {resync.text && (
              <span className={`max-w-sm text-right text-sm ${resync.failed ? "text-bad" : "text-good"}`}>
                {resync.text} {resync.request_id && <Link href={`/admin/requests/${resync.request_id}`} className="font-semibold underline">Review →</Link>}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <ToolForm tool={tool} onChange={change} vendorEditable={false} isNew={isNew} errors={errors} />
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <ToolPreview tool={tool} />
        </aside>
      </div>

      <SaveBar mode="admin" onSave={save} busy={busy} disabled={!tool.name || !tool.id} message={msg} error={saveError}
        saveLabel={isNew ? "Add tool (goes live now)" : undefined}>
        {!isNew && (
          <button onClick={remove} disabled={busy} className="min-h-12 rounded-xl border-2 border-bad px-4 font-semibold text-bad hover:bg-bad-soft">Delete tool</button>
        )}
      </SaveBar>
    </div>
  );
}

export default function ToolEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense fallback={null}>
      <ToolEditor id={id} />
    </Suspense>
  );
}
