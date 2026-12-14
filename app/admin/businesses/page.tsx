"use client";
// Business profiles (owners who saved their answers, or added by an admin).
import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/session";
import { Badge } from "@/components/ui";
import { ErrorBox, when } from "@/components/admin/common";
import { businessTypes, problemCategories, labelFor } from "@/lib/config";

type B = { id: string; name: string | null; business_type: string | null; business_description: string | null; problems: string[]; custom_problems: string[]; source: string; created_at: string; owner_user_id: string | null };

export default function BusinessesPage() {
  const [rows, setRows] = useState<B[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    apiFetch<{ businesses: B[] }>("/api/admin/businesses").then((r) => setRows(r.businesses)).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex-1 text-base text-muted">Owners appear here once they save their answers. You can also add one on their behalf.</p>
        <Link href="/admin/businesses/new" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark">+ Add business</Link>
      </div>
      <ErrorBox error={error} />
      {!rows && !error && <div className="skeleton h-40 rounded-2xl" />}
      {rows?.length === 0 && <p className="rounded-2xl border-2 border-dashed border-line p-8 text-center text-lg text-muted">No businesses yet.</p>}
      <ul className="grid gap-2 sm:grid-cols-2">
        {rows?.map((b) => (
          <li key={b.id}>
            <Link href={`/admin/businesses/${b.id}`} className="flex items-center gap-3 rounded-2xl border-2 border-line bg-paper p-4 hover:border-brand">
              <span className="flex-1">
                <span className="block text-lg font-semibold">{b.name || "(no name)"}</span>
                <span className="block text-sm text-muted">
                  {b.business_type === "all" && b.business_description ? b.business_description : b.business_type ? labelFor(businessTypes, b.business_type) : "Type not set"} · {when(b.created_at)}
                </span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {b.problems.slice(0, 3).map((p) => <Badge key={p}>{labelFor(problemCategories, p)}</Badge>)}
                  {b.custom_problems?.length > 0 && <Badge tone="accent">+{b.custom_problems.length} in their words</Badge>}
                  {b.source === "admin" && <Badge tone="brand">Added by admin</Badge>}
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
