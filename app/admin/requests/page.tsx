"use client";
// The review queue: new tools (search / pasted link / vendor), tool updates, ownership claims, company changes.
import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/session";
import { Badge } from "@/components/ui";
import { ErrorBox, ORIGIN_LABEL, TYPE_LABEL, when } from "@/components/admin/common";

type Req = {
  id: string; type: string; origin: string; status: string; candidate_name: string | null; candidate_domain: string | null;
  admin_note: string | null; submitted_at: string; review_note: string | null;
};

const FILTERS = [{ id: "", label: "All" }, ...Object.entries(TYPE_LABEL).map(([id, label]) => ({ id, label }))];

export default function RequestsPage() {
  const [status, setStatus] = useState("pending");
  const [type, setType] = useState("");
  const [rows, setRows] = useState<Req[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRows(null);
    apiFetch<{ requests: Req[] }>(`/api/admin/requests?status=${status}${type ? `&type=${type}` : ""}`)
      .then((r) => setRows(r.requests))
      .catch((e) => setError(e.message));
  }, [status, type]);

  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f.id} onClick={() => setType(f.id)}
            className={`min-h-11 rounded-full border-2 px-4 font-semibold ${type === f.id ? "border-brand bg-brand text-white" : "border-line bg-paper hover:border-brand"}`}>
            {f.label}
          </button>
        ))}
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="ml-auto min-h-11 rounded-xl border-2 border-line bg-paper px-3 font-semibold">
          <option value="pending">Waiting for review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <ErrorBox error={error} />
      {!rows && !error && <div className="skeleton h-40 rounded-2xl" />}
      {rows && rows.length === 0 && (
        <p className="rounded-2xl border-2 border-dashed border-line p-8 text-center text-lg text-muted">Nothing here. 🎉</p>
      )}

      <ul className="grid grid-cols-1 gap-3">
        {rows?.map((r) => (
          <li key={r.id}>
            <Link href={`/admin/requests/${r.id}`} className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-line bg-paper p-4 hover:border-brand">
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <Badge tone={r.type === "claim_vendor" ? "accent" : r.type === "update_tool" ? "warn" : "brand"}>{TYPE_LABEL[r.type] ?? r.type}</Badge>
                  <Badge>{ORIGIN_LABEL[r.origin] ?? r.origin}</Badge>
                  <span className="text-sm text-muted">{when(r.submitted_at)}</span>
                </span>
                <span className="text-lg font-semibold">
                  {r.candidate_name ?? "(no name)"} {r.candidate_domain && <span className="text-base font-normal text-muted">· {r.candidate_domain}</span>}
                </span>
                {r.admin_note && <span className="truncate text-sm text-muted">{r.admin_note.split("\n")[0]}</span>}
              </span>
              <span aria-hidden className="text-2xl text-brand">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
