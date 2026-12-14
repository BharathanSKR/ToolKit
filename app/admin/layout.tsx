"use client";
// Admin console shell: sign-in check, wide layout, tabs.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useSession, useHomeRedirect, apiFetch } from "@/lib/session";
import { LinkButton } from "@/components/ui";
import { DemoPanel } from "@/components/admin/DemoPanel";

const TABS = [
  { href: "/admin/requests", label: "Requests" },
  { href: "/admin/vendors", label: "Vendors & tools" },
  { href: "/admin/quality", label: "Data quality" },
  { href: "/admin/businesses", label: "Businesses" },
  { href: "/admin/needs", label: "Owner asks" },
  { href: "/admin/find", label: "Find new tools" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { role, loading, session, reviewer } = useSession();
  const path = usePathname();
  const [pending, setPending] = useState<number | null>(null);
  const [tick, setTick] = useState(0); // bumps when demo controls change data, to reload the page below
  const redirecting = useHomeRedirect("/admin");

  useEffect(() => {
    if (role !== "admin") return;
    apiFetch<{ requests: unknown[] }>("/api/admin/requests?status=pending")
      .then((r) => setPending(r.requests.length))
      .catch(() => setPending(null));
  }, [role, path, tick]);

  if (loading || redirecting) return <p className="text-lg text-muted">Loading…</p>;
  if (!session || role !== "admin") {
    return (
      <div className="mx-auto max-w-md pt-6 text-center">
        <h1 className="font-display text-3xl font-bold">Admins only</h1>
        <p className="mt-2 text-lg text-muted">Please sign in with an admin account.</p>
        <LinkButton href="/login?next=/admin" className="mt-5">Sign in</LinkButton>
      </div>
    );
  }

  return (
    // break out of the narrow public layout
    <div className="relative left-1/2 w-[100cqw] max-w-[100cqw] -translate-x-1/2 px-4">
      <div className="mx-auto max-w-6xl">
        <DemoPanel onChanged={() => setTick((t) => t + 1)} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-3xl font-bold">Admin</h1>
        </div>
        {reviewer && (
          <p className="mt-3 rounded-2xl bg-accent-soft p-4 text-base text-accent">
            <strong>Judges&apos; account.</strong> This login is shared with the other judges, so anything you add, approve, change or delete
            is live for them too. Feel free to try everything. If a lot gets deleted, <strong>Demo controls → Load our tools</strong> brings our
            original tools back.
          </p>
        )}
        <nav className="mt-4 flex gap-2 overflow-x-auto border-b border-line pb-px" aria-label="Admin sections">
          {TABS.map((t) => {
            const on = path.startsWith(t.href) || (t.href === "/admin/vendors" && path.startsWith("/admin/tools"));
            return (
              <Link key={t.href} href={t.href}
                className={`flex min-h-11 shrink-0 items-center gap-2 rounded-t-xl px-4 font-semibold ${on ? "border-b-4 border-brand text-brand" : "text-muted hover:text-ink"}`}>
                {t.label}
                {t.href === "/admin/requests" && pending !== null && pending > 0 && (
                  <span className="rounded-full bg-accent px-2 text-sm text-white">{pending}</span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="pt-6" key={tick}>{children}</div>
      </div>
    </div>
  );
}
