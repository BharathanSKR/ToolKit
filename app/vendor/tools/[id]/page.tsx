"use client";
// A tool maker adds (id "new") or edits one of their tools. Same form + live preview as admins use,
// in "send for review" mode: nothing changes on the site until our team approves it.
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, useSession } from "@/lib/session";
import { ToolForm, emptyTool, toolPayload, type ToolDraft } from "@/components/forms/ToolForm";
import { ToolPreview } from "@/components/forms/ToolPreview";
import { SaveBar } from "@/components/forms/SaveBar";
import { fieldErrors } from "@/components/forms/fields";
import { validateTool } from "@/lib/card";
import { useLocked } from "@/components/SaveButton";
import { inputCls } from "@/components/accounts/BusinessSignup";

type VendorData = { vendor: (ToolDraft & { id: string }) | null; tools: ToolDraft[] };

export default function VendorToolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();
  const { session, loading } = useSession();
  const [tool, setTool] = useState<ToolDraft | null>(null);
  const [vendorName, setVendorName] = useState("");
  const [start, setStart] = useState<"choose" | "link" | "form">(isNew ? "choose" : "form");
  const [url, setUrl] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const { busy, run } = useLocked();

  useEffect(() => {
    if (!session) return;
    apiFetch<VendorData>("/api/vendor")
      .then((d) => {
        if (!d.vendor) throw new Error("Your account isn't linked to a company yet.");
        setVendorName(String(d.vendor.name));
        const v = { name: d.vendor.name, website_url: d.vendor.website_url, hq_country: d.vendor.hq_country, founded_year: d.vendor.founded_year, verification_source_url: d.vendor.verification_source_url };
        if (isNew) setTool({ ...emptyTool(), vendor: v });
        else {
          const t = d.tools.find((x) => x.id === id);
          if (!t) throw new Error("That tool isn't one of yours.");
          setTool(t);
        }
      })
      .catch((e) => setError(e.message));
  }, [session, id, isNew]);

  const fromLink = () =>
    run(async () => {
      setError(null);
      try {
        const r = await apiFetch<{ status: string; message: string }>("/api/vendor/tools", { method: "POST", json: { url: url.trim() } });
        if (r.status === "exists") setError(r.message);
        else setDone("We read your website and sent the tool to our team. You'll see it under “Your tools” as waiting for review.");
      } catch (e) {
        setError((e as Error).message);
      }
    });

  const submit = () =>
    run(async () => {
      if (!tool) return;
      const payload = toolPayload(tool);
      const problems = validateTool(payload);
      if (problems.length) {
        setErrors(fieldErrors(problems));
        setError(`${problems.length} field${problems.length === 1 ? " needs" : "s need"} fixing. See the red notes.`);
        return;
      }
      setErrors({});
      setError(null);
      try {
        if (isNew) {
          await apiFetch("/api/vendor/tools", { method: "POST", json: { tool: payload } });
          setDone("Sent! Our team will review your tool before it goes live.");
        } else {
          const r = await apiFetch<{ status: string; message: string }>(`/api/vendor/tools/${id}`, { method: "PUT", json: payload });
          setDone(r.status === "no_changes" ? "Nothing changed." : "Sent! Our team will review your changes before they go live.");
        }
      } catch (e) {
        const err = e as Error & { fields?: string[] };
        setErrors(fieldErrors(err.fields));
        setError(err.message);
      }
    });

  if (loading) return <div className="skeleton h-64 rounded-3xl" />;
  if (!session) return <p className="text-lg">Please <Link href={`/login?next=/vendor/tools/${id}`} className="text-brand underline">sign in</Link> first.</p>;
  if (done)
    return (
      <div className="rise mx-auto max-w-xl rounded-3xl border-2 border-line bg-paper p-8 text-center">
        <p className="text-4xl" aria-hidden>✓</p>
        <p className="mt-2 text-xl font-semibold">{done}</p>
        <button onClick={() => router.push("/vendor")} className="mt-5 min-h-12 rounded-xl bg-brand px-6 text-lg font-semibold text-white">Back to my company</button>
      </div>
    );
  if (!tool) return error ? <p className="rounded-2xl bg-bad-soft p-4 text-bad">{error}</p> : <div className="skeleton h-64 rounded-3xl" />;

  if (start !== "form")
    return (
      <div className="rise mx-auto grid max-w-xl gap-5 pt-2">
        <Link href="/vendor" className="inline-flex min-h-11 items-center font-semibold text-brand">‹ {vendorName}</Link>
        <h1 className="font-display text-3xl font-extrabold">Add a tool</h1>
        <section className="rounded-3xl border-2 border-brand bg-paper p-5">
          <h2 className="text-xl font-bold">Start from its website (fastest)</h2>
          <p className="mt-1 text-base text-muted">We read your pricing, privacy and terms pages and fill in the details. Our team checks it before it goes live.</p>
          <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (/^https?:\/\/\S+\.\S+/.test(url.trim()) && !busy) fromLink(); }}>
            <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" placeholder="https://yourtool.com" className={inputCls} />
            <button type="submit" disabled={busy || !/^https?:\/\/\S+\.\S+/.test(url.trim())}
              className="min-h-14 shrink-0 rounded-2xl bg-brand px-6 text-lg font-semibold text-white disabled:cursor-not-allowed disabled:bg-line disabled:text-muted">
              {busy ? "Reading… (~20s)" : "Send"}
            </button>
          </form>
        </section>
        <button onClick={() => setStart("form")} className="rounded-3xl border-2 border-line bg-paper p-5 text-left hover:border-brand">
          <span className="block text-xl font-bold">Fill in the form myself</span>
          <span className="block text-base text-muted">With a live preview of how business owners will see it.</span>
        </button>
        {error && <p className="rounded-xl bg-bad-soft p-3 text-bad" role="alert">{error}</p>}
      </div>
    );

  return (
    <div className="relative left-1/2 w-[100cqw] max-w-[100cqw] -translate-x-1/2 px-4">
      <div className="mx-auto grid max-w-6xl gap-5">
        <div>
          <Link href="/vendor" className="inline-flex min-h-11 items-center font-semibold text-brand">‹ {vendorName}</Link>
          <h1 className="font-display text-3xl font-extrabold">{isNew ? "Add a tool" : `Edit ${tool.name}`}</h1>
          <p className="text-base text-muted">Fill in what you can. Anything left as &ldquo;unknown&rdquo; lowers the trust score owners see. Our team reviews every change.</p>
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <ToolForm tool={tool} onChange={setTool} vendorEditable={false} isNew={isNew} errors={errors} />
          <aside className="lg:sticky lg:top-24 lg:self-start"><ToolPreview tool={tool} /></aside>
        </div>
        <SaveBar mode="propose" onSave={submit} busy={busy} disabled={!tool.name} error={error} saveLabel={isNew ? "Send for review" : "Send changes for review"} />
      </div>
    </div>
  );
}
