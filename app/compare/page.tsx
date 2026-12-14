// Compare up to 3 tools side by side: /compare?ids=a,b,c (plus the owner's answers, to say what works
// with THEIR software). Opened from a task section on results, or from a group on My tools.
import Link from "next/link";
import type { Metadata } from "next";
import { getTool } from "@/lib/catalog";
import { computeTrust } from "@/lib/trust";
import { BRAND } from "@/lib/brand";
import { CompareTable } from "@/components/CompareTable";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: `Compare tools | ${BRAND.name}` };

export default async function ComparePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const ids = String(sp.ids ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3);
  const tools = (await Promise.all(ids.map((id) => getTool(id)))).filter((t): t is NonNullable<typeof t> => !!t && t.status !== "pending");

  if (tools.length < 2) {
    return (
      <div className="mx-auto max-w-xl pt-6 text-center">
        <h1 className="font-display text-3xl font-extrabold">Pick at least two tools to compare</h1>
        <p className="mt-2 text-lg text-muted">Open your results and tap &ldquo;Compare these side by side&rdquo; under any task.</p>
        <Link href="/start" className="mt-5 inline-flex min-h-14 items-center rounded-2xl bg-brand px-6 text-lg font-semibold text-white">Find my tools →</Link>
      </div>
    );
  }
  const rows = tools.map((t) => {
    const { explanations: _e, ...tool } = t;
    void _e;
    return { tool, trust: computeTrust(t) };
  });
  return <CompareTable rows={rows} />;
}
