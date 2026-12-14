"use client";
// Tool makers' home: their company profile, their tools (add / edit / remove), and the status of
// everything they've sent us. Every change goes to our review queue before it's public.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, useHomeRedirect, useSession } from "@/lib/session";
import { LinkButton, Badge } from "@/components/ui";
import { VendorForm, vendorPayload, type VendorDraft } from "@/components/forms/VendorForm";
import { SaveBar } from "@/components/forms/SaveBar";
import { fieldErrors } from "@/components/forms/fields";
import { useLocked } from "@/components/SaveButton";
import { TYPE_LABEL, when } from "@/components/admin/common";

type Tool = { id: string; name: string; one_line_description: string; price_monthly_min_usd: number | null };
type Req = {
  id: string; type: string; status: string; candidate_name: string | null; target_tool_id: string | null;
  review_note: string | null; submitted_at: string; reviewed_at: string | null; payload: Record<string, unknown>;
};
type VendorData = { vendor: (VendorDraft & { id: string; status: string; owner_user_id: string | null }) | null; tools: Tool[]; requests: Req[] };

const STATUS: Record<string, { label: string; tone: "warn" | "good" | "bad" }> = {
  pending: { label: "Waiting for review", tone: "warn" },
  approved: { label: "Approved", tone: "good" },
  rejected: { label: "Not approved", tone: "bad" },
};

export default function VendorHome() {
  const { session, role, email, loading } = useSession();
  const [data, setData] = useState<VendorData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<VendorData>("/api/vendor").then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (session && role) load();
  }, [session, role, load]);

  const redirecting = useHomeRedirect("/vendor");
  if (loading || redirecting) return <div className="skeleton h-64 rounded-3xl" />;

  if (!session || role !== "vendor") {
    return (
      <div className="rise mx-auto max-w-xl pt-6">
        <h1 className="font-display text-3xl font-extrabold">For companies that make AI tools</h1>
        <p className="mt-3 text-lg text-muted">
          List your AI tools for businesses, or take over a listing we already have so you can keep it up to date.
          Our team reviews every change before it goes live. That&apos;s how owners know they can trust what they see here.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <LinkButton href="/login?mode=up&as=vendor">List my company</LinkButton>
          <LinkButton href="/login?next=/vendor" variant="secondary">Sign in</LinkButton>
        </div>
      </div>
    );
  }

  if (error) return <p className="rounded-2xl bg-bad-soft p-4 text-bad">{error}</p>;
  if (!data) return <div className="skeleton h-64 rounded-3xl" />;

  const pendingClaim = data.requests.find((r) => r.type === "claim_vendor" && r.status === "pending");
  const rejectedClaim = data.requests.find((r) => r.type === "claim_vendor" && r.status === "rejected");

  // no company yet: their claim is waiting (or was turned down)
  if (!data.vendor) {
    return (
      <div className="rise mx-auto max-w-xl pt-6">
        <h1 className="font-display text-3xl font-extrabold">Thanks, we&apos;ll get back to you</h1>
        {pendingClaim ? (
          <p className="mt-3 text-lg text-muted">
            Your request to manage <strong className="text-ink">{pendingClaim.candidate_name}</strong> is with our team. Once it&apos;s approved, your
            company and its tools will appear here so you can keep them up to date.
          </p>
        ) : rejectedClaim ? (
          <p className="mt-3 rounded-2xl bg-bad-soft p-4 text-base text-bad">
            We couldn&apos;t confirm your request to manage {rejectedClaim.candidate_name}.{rejectedClaim.review_note ? ` Note from our team: ${rejectedClaim.review_note}` : ""}
          </p>
        ) : (
          <p className="mt-3 text-lg text-muted">Your account isn&apos;t linked to a company yet.</p>
        )}
        <p className="mt-6 text-sm text-muted">Signed in as {email}</p>
      </div>
    );
  }

  const v = data.vendor;
  const pendingAdds = data.requests.filter((r) => r.type === "add_tool" && r.status === "pending");
  const pendingRemovals = new Set(data.requests.filter((r) => r.type === "remove_tool" && r.status === "pending").map((r) => r.target_tool_id));
  const pendingEdits = new Set(data.requests.filter((r) => r.type === "update_tool" && r.status === "pending").map((r) => r.target_tool_id));

  return (
    <div className="relative left-1/2 w-[100cqw] max-w-[100cqw] -translate-x-1/2 px-4">
      <div className="mx-auto grid max-w-5xl gap-8">
        <header className="rise">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">Your company</p>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">{v.name}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            {v.status === "pending" ? <Badge tone="warn">Waiting for our approval, not public yet</Badge> : <Badge tone="good">Listed</Badge>}
            <Badge>{data.tools.length} tool{data.tools.length === 1 ? "" : "s"} live</Badge>
            <span className="text-sm text-muted">Signed in as {email}</span>
          </div>
        </header>

        <ToolsSection tools={data.tools} pendingAdds={pendingAdds} pendingRemovals={pendingRemovals} pendingEdits={pendingEdits} onChanged={load} />

        <CompanySection vendor={v} onSent={load} />

        <section aria-label="What you've sent us">
          <h2 className="font-display text-2xl font-bold">What you&apos;ve sent us</h2>
          {data.requests.length === 0 ? (
            <p className="mt-2 text-base text-muted">Nothing yet.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {data.requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-line bg-paper p-3">
                  <Badge tone={STATUS[r.status]?.tone}>{STATUS[r.status]?.label ?? r.status}</Badge>
                  <span className="font-semibold">{TYPE_LABEL[r.type] ?? r.type}</span>
                  <span className="text-muted">{r.candidate_name}</span>
                  <span className="ml-auto text-sm text-muted">{when(r.submitted_at)}</span>
                  {r.review_note && <p className="w-full text-sm text-muted">Note from our team: {r.review_note}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function ToolsSection({ tools, pendingAdds, pendingRemovals, pendingEdits, onChanged }: {
  tools: Tool[]; pendingAdds: Req[]; pendingRemovals: Set<string | null>; pendingEdits: Set<string | null>; onChanged: () => void;
}) {
  return (
    <section aria-label="Your tools">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold">Your tools</h2>
        <Link href="/vendor/tools/new" className="inline-flex min-h-12 items-center rounded-xl bg-brand px-5 text-lg font-semibold text-white hover:bg-brand-dark">+ Add a tool</Link>
      </div>
      {tools.length === 0 && pendingAdds.length === 0 && <p className="mt-2 text-base text-muted">No tools yet. Add your first one: paste its website and we&apos;ll fill in most of it for you.</p>}
      <ul className="mt-3 grid gap-3">
        {tools.map((t) => (
          <li key={t.id} className="rounded-3xl border-2 border-line bg-paper p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xl font-bold">{t.name}</span>
              {pendingEdits.has(t.id) && <Badge tone="warn">Changes waiting for review</Badge>}
              {pendingRemovals.has(t.id) && <Badge tone="bad">Removal requested</Badge>}
            </div>
            <p className="mt-1 text-base text-muted">{t.one_line_description}</p>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
              <Link href={`/vendor/tools/${t.id}`} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark">Edit</Link>
              <Link href={`/tool/${t.id}`} className="inline-flex min-h-11 items-center rounded-xl border-2 border-line px-4 font-semibold hover:border-brand">More details</Link>
              {!pendingRemovals.has(t.id) && <RemoveButton tool={t} onDone={onChanged} />}
            </div>
          </li>
        ))}
        {pendingAdds.map((r) => (
          <li key={r.id} className="rounded-3xl border-2 border-dashed border-line bg-paper/60 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xl font-bold">{r.candidate_name || "New tool"}</span>
              <Badge tone="warn">Waiting for review</Badge>
            </div>
            <p className="mt-1 text-base text-muted">{String(r.payload.one_line_description ?? "")}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RemoveButton({ tool, onDone }: { tool: Tool; onDone: () => void }) {
  const { busy, run } = useLocked();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <>
      <button disabled={busy}
        onClick={() => {
          if (!confirm(`Ask us to remove "${tool.name}" from the site?`)) return;
          run(async () => {
            try {
              const r = await apiFetch<{ message: string }>(`/api/vendor/tools/${tool.id}`, { method: "DELETE" });
              setMsg(r.message);
              onDone();
            } catch (e) {
              setMsg((e as Error).message);
            }
          });
        }}
        className="min-h-11 rounded-xl px-3 text-base text-bad underline hover:bg-bad-soft disabled:opacity-60">
        {busy ? "Sending…" : "Remove"}
      </button>
      {msg && <span className="self-center text-sm text-muted">{msg}</span>}
    </>
  );
}

function CompanySection({ vendor, onSent }: { vendor: VendorDraft; onSent: () => void }) {
  const [draft, setDraft] = useState<VendorDraft>(vendor);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<{ msg: string; fields?: string[] } | null>(null);
  const { busy, run } = useLocked();
  const send = () =>
    run(async () => {
      setError(null);
      setMsg(null);
      try {
        await apiFetch("/api/vendor", { method: "PUT", json: vendorPayload(draft) });
        setMsg("Sent. We'll review your changes.");
        onSent();
      } catch (e) {
        const err = e as Error & { fields?: string[] };
        setError({ msg: err.message, fields: err.fields });
      }
    });
  return (
    <section aria-label="Company profile">
      <h2 className="mb-3 font-display text-2xl font-bold">Company profile</h2>
      <VendorForm vendor={draft} onChange={setDraft} errors={fieldErrors(error?.fields)} />
      <SaveBar mode="propose" onSave={send} busy={busy} disabled={!draft.name} message={msg} error={error?.msg ?? null} saveLabel="Send changes for review" />
    </section>
  );
}
