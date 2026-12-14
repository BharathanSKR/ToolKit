"use client";
// All vendors with their tool counts. Click through to edit a vendor and its tools.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/session";
import { Badge } from "@/components/ui";
import { ErrorBox } from "@/components/admin/common";

type V = { id: string; name: string; website_url: string | null; owner_user_id: string | null; status: string; source: string; verification_source_url: string | null };
type T = { id: string; vendor_id: string };

export default function VendorsPage() {
  const [vendors, setVendors] = useState<V[] | null>(null);
  const [tools, setTools] = useState<T[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([apiFetch<{ vendors: V[] }>("/api/admin/vendors"), apiFetch<{ tools: T[] }>("/api/admin/tools")])
      .then(([v, t]) => {
        setVendors(v.vendors);
        setTools(t.tools);
      })
      .catch((e) => setError(e.message));
  }, []);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tools) m.set(t.vendor_id, (m.get(t.vendor_id) ?? 0) + 1);
    return m;
  }, [tools]);
  const shown = (vendors ?? []).filter((v) => v.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search companies…"
          className="min-h-11 min-w-64 flex-1 rounded-xl border-2 border-line bg-paper px-3 text-base" />
        <span className="text-base text-muted">{vendors ? `${vendors.length} companies · ${tools.length} tools` : ""}</span>
        <Link href="/admin/vendors/new" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark">+ Add company</Link>
      </div>
      <ErrorBox error={error} />
      {!vendors && !error && <div className="skeleton h-64 rounded-2xl" />}
      <ul className="grid gap-2 sm:grid-cols-2">
        {shown.map((v) => (
          <li key={v.id}>
            <Link href={`/admin/vendors/${v.id}`} className="flex items-center gap-3 rounded-2xl border-2 border-line bg-paper p-4 hover:border-brand">
              <span className="flex-1">
                <span className="block text-lg font-semibold">{v.name}</span>
                <span className="mt-1 flex flex-wrap gap-2">
                  <Badge>{counts.get(v.id) ?? 0} tool{counts.get(v.id) === 1 ? "" : "s"}</Badge>
                  {v.status === "pending" && <Badge tone="warn">Waiting for approval</Badge>}
                  {v.owner_user_id && <Badge tone="good">Claimed by vendor</Badge>}
                  {!v.verification_source_url && <Badge tone="bad">No outside proof</Badge>}
                </span>
              </span>
              <span aria-hidden className="text-2xl text-brand">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
