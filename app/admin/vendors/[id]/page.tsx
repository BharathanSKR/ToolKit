"use client";
// Edit a vendor (or create one with id "new") and manage its tools.
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/session";
import { Badge } from "@/components/ui";
import { VendorForm, emptyVendor, vendorPayload, proofSearchLinks, type VendorDraft } from "@/components/forms/VendorForm";
import { SaveBar } from "@/components/forms/SaveBar";
import { fieldErrors } from "@/components/forms/fields";
import { ErrorBox } from "@/components/admin/common";

type T = { id: string; name: string; vendor_id: string; one_line_description: string; price_monthly_min_usd: number | null; source: string };

export default function VendorDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();
  const [vendor, setVendor] = useState<VendorDraft | null>(isNew ? emptyVendor() : null);
  const [tools, setTools] = useState<T[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<{ msg: string; fields?: string[] } | null>(null);

  useEffect(() => {
    if (isNew) return;
    Promise.all([apiFetch<{ vendors: VendorDraft[] }>("/api/admin/vendors"), apiFetch<{ tools: T[] }>("/api/admin/tools")])
      .then(([v, t]) => {
        const found = v.vendors.find((x) => x.id === id);
        if (!found) throw new Error("Company not found.");
        setVendor(found);
        setTools(t.tools.filter((x) => x.vendor_id === id));
      })
      .catch((e) => setError({ msg: e.message }));
  }, [id, isNew]);

  async function save() {
    if (!vendor) return;
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      if (isNew) {
        const r = await apiFetch<{ vendor: { id: string } }>("/api/admin/vendors", { method: "POST", json: vendorPayload(vendor) });
        router.replace(`/admin/vendors/${r.vendor.id}`);
      } else {
        await apiFetch(`/api/admin/vendors/${id}`, { method: "PUT", json: vendorPayload(vendor) });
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
    const acct = vendor?.owner_email ? `

This also deletes the manager's account: ${vendor.owner_email}.` : "";
    if (!confirm(`Delete ${vendor?.name} and its ${tools.length} tool(s)? This can't be undone.${acct}`)) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/vendors/${id}`, { method: "DELETE" });
      router.push("/admin/vendors");
    } catch (e) {
      setError({ msg: (e as Error).message });
      setBusy(false);
    }
  }

  async function removeManager() {
    if (!vendor?.owner_user_id) return;
    if (!confirm(`Remove ${vendor.owner_email ?? "the manager"} as manager of ${vendor.name}?

This deletes their tool-maker account. The company stays listed and can be claimed again.`)) return;
    setBusy(true);
    setError(null);
    try {
      const r = await apiFetch<{ message: string }>(`/api/admin/vendors/${id}/remove-manager`, { method: "POST" });
      setVendor({ ...vendor, owner_user_id: null, owner_email: null, claimed_at: null });
      setMsg(r.message);
    } catch (e) {
      setError({ msg: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function removeTool(t: T) {
    if (!confirm(`Delete the tool "${t.name}"? This can't be undone.`)) return;
    try {
      await apiFetch(`/api/admin/tools/${t.id}`, { method: "DELETE" });
      setTools((ts) => ts.filter((x) => x.id !== t.id));
    } catch (e) {
      setError({ msg: (e as Error).message });
    }
  }

  if (!vendor) return error ? <ErrorBox error={error.msg} /> : <div className="skeleton h-96 rounded-2xl" />;

  return (
    <div className="grid grid-cols-1 gap-5">
      <div>
        <Link href="/admin/vendors" className="inline-flex min-h-11 items-center font-semibold text-brand">‹ All companies</Link>
        <h2 className="mt-1 font-display text-3xl font-bold">{isNew ? "Add a company" : vendor.name}</h2>
        {!isNew && (
          <div className="mt-2 flex flex-wrap gap-2">
            {vendor.status === "pending" && <Badge tone="warn">Waiting for approval</Badge>}
            {vendor.owner_user_id ? (
              <>
                <Badge tone="good">Managed by {vendor.owner_email ?? vendor.contact_email ?? "a vendor account"}</Badge>
                <button onClick={removeManager} disabled={busy} className="min-h-9 rounded-full border-2 border-bad/40 px-3 text-sm font-semibold text-bad hover:bg-bad-soft disabled:opacity-50">
                  Remove manager
                </button>
              </>
            ) : <Badge>Not claimed</Badge>}
            <Badge>Source: {vendor.source}</Badge>
          </div>
        )}
      </div>

      <VendorForm vendor={vendor} onChange={setVendor} errors={fieldErrors(error?.fields)} />
      {!vendor.verification_source_url && vendor.name && (
        <p className="-mt-2 flex flex-wrap items-center gap-2 rounded-2xl bg-warn-soft p-3 text-sm text-warn">
          <strong>No outside proof yet, so this company shows as Unverified.</strong> Find proof:
          {proofSearchLinks(vendor.name).map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-paper px-3 py-1 font-semibold text-brand underline">{l.label} ↗</a>
          ))}
          <span>then paste the link above.</span>
        </p>
      )}

      {!isNew && (
        <section className="rounded-2xl border border-line bg-paper p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-xl font-bold">Tools by {vendor.name} ({tools.length})</h3>
            <Link href={`/admin/tools/new?vendor=${id}`} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark">+ Add a tool</Link>
          </div>
          {tools.length === 0 && <p className="mt-3 text-base text-muted">No tools yet.</p>}
          <ul className="mt-3 grid gap-2">
            {tools.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.name}</span>
                  <span className="block truncate text-sm text-muted">{t.one_line_description}</span>
                </span>
                <Link href={`/tool/${t.id}`} className="min-h-11 content-center px-2 text-sm text-muted underline">More details</Link>
                <Link href={`/admin/tools/${t.id}`} className="inline-flex min-h-11 items-center rounded-xl border-2 border-line px-4 font-semibold hover:border-brand">Edit</Link>
                <button onClick={() => removeTool(t)} className="inline-flex min-h-11 items-center rounded-xl px-3 font-semibold text-bad hover:bg-bad-soft">Delete</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SaveBar mode="admin" onSave={save} busy={busy} disabled={!vendor.name} message={msg} error={error?.msg ?? null}
        saveLabel={isNew ? "Create company" : undefined}>
        {!isNew && <button onClick={remove} disabled={busy} className="min-h-12 rounded-xl border-2 border-bad px-4 font-semibold text-bad hover:bg-bad-soft">Delete company</button>}
      </SaveBar>
    </div>
  );
}
