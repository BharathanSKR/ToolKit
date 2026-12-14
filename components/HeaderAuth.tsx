"use client";
// Top-right of every page: "Sign in", or the signed-in person's area + sign out.
import Link from "next/link";
import { useSession } from "@/lib/session";
import { useMyTools } from "@/lib/myTools";

export function HeaderAuth() {
  const { session, role, email, anonymous, loading, signOut } = useSession();
  const { count } = useMyTools();
  if (loading) return <span className="h-11 w-20" aria-hidden />;

  if (!session || anonymous) {
    return (
      <div className="flex items-center gap-1">
        {session && (
          <Link href="/account" className="flex min-h-11 items-center gap-2 rounded-xl bg-accent-soft px-4 font-semibold text-accent hover:bg-sun/30">
            <span aria-hidden>★</span> My tools{count ? ` (${count})` : ""}
          </Link>
        )}
        <Link href="/login" className={`${session ? "hidden sm:flex" : "flex"} min-h-11 items-center rounded-xl border-2 border-brand px-4 font-semibold text-brand hover:bg-brand-soft`}>
          Sign in
        </Link>
      </div>
    );
  }

  const area = role === "admin" ? { href: "/admin", label: "Admin" } : role === "vendor" ? { href: "/vendor", label: "My company" } : { href: "/account", label: "My tools" };
  return (
    <div className="flex items-center gap-1">
      <Link href={area.href} className="flex min-h-11 items-center rounded-xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark" title={email ?? undefined}>
        {area.label}
      </Link>
      <button
        onClick={() => signOut()}
        className="flex min-h-11 items-center rounded-xl px-3 text-muted hover:bg-brand-soft hover:text-ink"
      >
        Sign out
      </button>
    </div>
  );
}
