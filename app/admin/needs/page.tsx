"use client";
// What owners asked for in their own words that we don't cover yet. Search for one in one click.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/session";
import { Badge } from "@/components/ui";
import { Btn, ErrorBox, when } from "@/components/admin/common";

type Need = { id: string; kind: string; text: string; business_type: string | null; status: string; created_at: string };

export default function NeedsPage() {
  const router = useRouter();
  const [status, setStatus] = useState("new");
  const [rows, setRows] = useState<Need[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result] = useState<string | null>(null);

  const load = () => {
    setRows(null);
    apiFetch<{ needs: Need[] }>(`/api/admin/needs?status=${status}`).then((r) => setRows(r.needs)).catch((e) => setError(e.message));
  };
  useEffect(load, [status]);

  async function setNeed(id: string, s: string) {
    await apiFetch("/api/admin/needs", { method: "PUT", json: { id, status: s } });
    setRows((r) => r?.filter((x) => x.id !== id) ?? null);
  }

  // open the search page with this need filled in; the admin picks what to add
  function search(n: Need) {
    const q = n.kind === "problem" ? `AI tool for small businesses: ${n.text}` : `AI tools for a small ${n.text} business`;
    setNeed(n.id, "searched").catch(() => {});
    router.push(`/admin/find?q=${encodeURIComponent(q)}&auto=1`);
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex-1 text-base text-muted">Problems and business types owners described in their own words because nothing in our lists fit.</p>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="min-h-11 rounded-xl border-2 border-line bg-paper px-3 font-semibold">
          <option value="new">New</option><option value="searched">Searched</option><option value="covered">Covered</option><option value="dismissed">Dismissed</option>
        </select>
      </div>
      <ErrorBox error={error} />
      {result && <p className="rounded-2xl bg-good-soft p-4 font-semibold text-good">✓ {result}</p>}
      {!rows && !error && <div className="skeleton h-40 rounded-2xl" />}
      {rows?.length === 0 && <p className="rounded-2xl border-2 border-dashed border-line p-8 text-center text-lg text-muted">Nothing here.</p>}
      <ul className="grid grid-cols-1 gap-2">
        {rows?.map((n) => (
          <li key={n.id} className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-line bg-paper p-4">
            <span className="min-w-0 flex-1">
              <span className="flex gap-2"><Badge tone={n.kind === "problem" ? "brand" : "accent"}>{n.kind === "problem" ? "Problem" : "Business type"}</Badge><span className="text-sm text-muted">{when(n.created_at)}</span></span>
              <span className="mt-1 block text-lg font-semibold">&ldquo;{n.text}&rdquo;</span>
            </span>
            {status === "new" && (
              <>
                <Btn onClick={() => search(n)}>Search for tools</Btn>
                <Btn tone="plain" onClick={() => setNeed(n.id, "dismissed")}>Dismiss</Btn>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
