"use client";
// One sign-in for everyone (business owners, tool makers, our team).
// "Create account" asks first: do you own a business, or make tools?
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui";
import { useSession, type Role } from "@/lib/session";
import { BusinessSignup, inputCls } from "@/components/accounts/BusinessSignup";
import { VendorSignup } from "@/components/accounts/VendorSignup";
import { useLocked } from "@/components/SaveButton";

const homeFor = (role: Role | null) => (role === "admin" ? "/admin" : role === "vendor" ? "/vendor" : "/account");

function Login() {
  const router = useRouter();
  const sp = useSearchParams();
  const { signIn, anonymous, session } = useSession();
  const initial = sp.get("mode") === "up" ? (sp.get("as") === "vendor" ? "vendor" : sp.get("as") === "business" ? "business" : "choose") : "in";
  const [mode, setMode] = useState<"in" | "choose" | "business" | "vendor">(initial);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useLocked();

  const submitSignIn = () =>
    run(async () => {
      setError(null);
      const { error, role } = await signIn(email, password);
      if (error) return setError(error);
      router.push(sp.get("next") ?? homeFor(role));
    });

  return (
    <div className="rise mx-auto max-w-xl pt-6">
      <div className="mb-6 grid grid-cols-2 rounded-2xl border-2 border-line bg-paper p-1" role="tablist">
        {(["in", "up"] as const).map((m) => {
          const on = m === "in" ? mode === "in" : mode !== "in";
          return (
            <button key={m} role="tab" aria-selected={on} onClick={() => setMode(m === "in" ? "in" : "choose")}
              className={`min-h-12 rounded-xl text-lg font-semibold ${on ? "bg-brand text-white" : "text-muted hover:text-ink"}`}>
              {m === "in" ? "Sign in" : "Create account"}
            </button>
          );
        })}
      </div>

      {mode === "in" && (
        <>
          <h1 className="font-display text-3xl font-extrabold">Welcome back</h1>
          <p className="mt-2 text-lg text-muted">For business owners, tool makers and our team.</p>
          <form onSubmit={(e) => { e.preventDefault(); submitSignIn(); }} className="mt-6 grid gap-4">
            <label className="grid gap-1">
              <span className="text-base font-semibold">Email</span>
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
            </label>
            <label className="grid gap-1">
              <span className="text-base font-semibold">Password</span>
              <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
            </label>
            {error && <p className="rounded-xl bg-bad-soft p-3 text-base text-bad" role="alert">{error}</p>}
            <Button type="submit" disabled={busy}>{busy ? "One moment…" : "Sign in"}</Button>
          </form>
          {session && anonymous && (
            <p className="mt-4 rounded-2xl bg-accent-soft p-4 text-base text-accent">
              You have tools saved on this device. To keep them, <button onClick={() => setMode("business")} className="font-semibold underline">create an account</button> instead.
            </p>
          )}
        </>
      )}

      {mode === "choose" && (
        <>
          <h1 className="font-display text-3xl font-extrabold">Create an account</h1>
          <p className="mt-2 text-lg text-muted">Which one sounds like you?</p>
          <div className="mt-6 grid gap-3">
            <button onClick={() => setMode("business")} className="flex min-h-24 items-center gap-4 rounded-3xl border-2 border-line bg-paper p-5 text-left hover:border-brand">
              <span aria-hidden className="text-4xl">🏪</span>
              <span>
                <span className="block text-xl font-bold">I own a business</span>
                <span className="block text-base text-muted">Keep the tools you saved, and come back to them on any device.</span>
              </span>
            </button>
            <button onClick={() => setMode("vendor")} className="flex min-h-24 items-center gap-4 rounded-3xl border-2 border-line bg-paper p-5 text-left hover:border-brand">
              <span aria-hidden className="text-4xl">🛠️</span>
              <span>
                <span className="block text-xl font-bold">I make AI tools</span>
                <span className="block text-base text-muted">List your company and tools, or manage a listing we already have.</span>
              </span>
            </button>
          </div>
        </>
      )}

      {mode === "business" && (
        <>
          <button onClick={() => setMode("choose")} className="mb-3 min-h-11 font-medium text-brand">‹ Back</button>
          <h1 className="font-display text-3xl font-extrabold">Create your business account</h1>
          <p className="mt-2 mb-6 text-lg text-muted">
            {anonymous ? "Everything you've saved on this device comes with you." : "Save tools, track what you use, and come back on any device."}
          </p>
          <BusinessSignup onDone={() => router.push("/account")} />
        </>
      )}

      {mode === "vendor" && (
        <>
          <button onClick={() => setMode("choose")} className="mb-3 min-h-11 font-medium text-brand">‹ Back</button>
          <h1 className="font-display text-3xl font-extrabold">List your AI tools</h1>
          <p className="mt-2 mb-6 text-lg text-muted">Start with your website and we&apos;ll check whether we already list you.</p>
          <VendorSignup onDone={() => router.push("/vendor")} />
        </>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <Login />
    </Suspense>
  );
}
