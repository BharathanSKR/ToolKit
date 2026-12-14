"use client";
// Browser-side sign-in state. Supabase Auth keeps the session in the browser; we look up the
// role once from /api/me. apiFetch() attaches the access token to API calls.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";

let client: SupabaseClient | null = null;
export function browserClient(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "msai.auth" },
    });
  }
  return client;
}

export type Role = "admin" | "vendor" | "business";
type Ctx = {
  session: Session | null;
  role: Role | null;
  /** The judges' admin account (no deleting). */
  reviewer: boolean;
  email: string | null;
  anonymous: boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null; role: Role | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  /**
   * Create an email + password account. If this browser already has an invisible (anonymous)
   * account, e.g. the owner saved tools, that SAME account gets the email, so nothing is lost.
   */
  createAccount: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};
const SessionContext = createContext<Ctx | null>(null);

let lastReviewer = false; // set by fetchRole, read by load() and signIn()
async function fetchRole(token: string): Promise<Role | null> {
  try {
    const r = await fetch("/api/me", { headers: { Authorization: `Bearer ${token}` } });
    const j = await r.json();
    lastReviewer = j.user?.reviewer === true;
    return j.user?.role ?? null;
  } catch {
    lastReviewer = false;
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [reviewer, setReviewer] = useState(false);
  const signingOut = useRef(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    setRole(s ? await fetchRole(s.access_token) : null);
    setReviewer(s ? lastReviewer : false);
    setLoading(false);
  }, []);

  useEffect(() => {
    const sb = browserClient();
    sb.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
      if (signingOut.current) return; // keep showing the current page until we've left it
      if (event === "TOKEN_REFRESHED") setSession(s);
      else load(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value = useMemo<Ctx>(
    () => ({
      session,
      role,
      reviewer,
      email: session?.user.email ?? null,
      anonymous: Boolean(session?.user.is_anonymous),
      loading,
      async signIn(email, password) {
        const { data, error } = await browserClient().auth.signInWithPassword({ email: email.trim(), password });
        if (error) return { error: error.message === "Invalid login credentials" ? "That email and password don't match." : error.message, role: null };
        const r = await fetchRole(data.session!.access_token);
        setSession(data.session);
        setRole(r);
        setReviewer(lastReviewer);
        return { error: null, role: r };
      },
      async signUp(email, password) {
        const { error } = await browserClient().auth.signUp({ email: email.trim(), password });
        return { error: error?.message ?? null };
      },
      async createAccount(email, password) {
        const sb = browserClient();
        const friendly = (m: string) =>
          /already (been )?registered|already exists|email_exists/i.test(m) ? "That email already has an account. Sign in instead." : m;
        const { data } = await sb.auth.getSession();
        if (data.session?.user.is_anonymous) {
          const { error } = await sb.auth.updateUser({ email: email.trim(), password });
          if (error) return { error: friendly(error.message) };
          const r = await sb.auth.refreshSession();
          await load(r.data.session);
          return { error: null };
        }
        const up = await sb.auth.signUp({ email: email.trim(), password });
        if (up.error) return { error: friendly(up.error.message) };
        const si = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (si.error) return { error: si.error.message };
        await load(si.data.session);
        return { error: null };
      },
      // Sign out and go straight to the home page. The page you were on never re-renders as
      // "signed out" (no flash of "Admins only"), and the full reload clears everything kept in memory.
      async signOut() {
        signingOut.current = true;
        await browserClient().auth.signOut();
        window.location.replace("/");
      },
      async refresh() {
        const { data } = await browserClient().auth.getSession();
        await load(data.session);
      },
    }),
    [session, role, reviewer, loading, load],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Ctx {
  const c = useContext(SessionContext);
  if (!c) throw new Error("useSession must be used inside SessionProvider");
  return c;
}

/** fetch() for our API with the signed-in user's token. Throws with the server's plain message. */
export async function apiFetch<T = Record<string, unknown>>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { data } = await browserClient().auth.getSession();
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  let body = init.body;
  if (init.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.json);
  }
  const res = await fetch(path, { ...init, headers, body });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(j.error ?? `Request failed (${res.status})`) as Error & { fields?: string[] };
    err.fields = j.fields;
    throw err;
  }
  return j as T;
}

/** Each account type has one home: admin → /admin, vendor → /vendor, business owner → /account. */
export const HOME: Record<Role, string> = { admin: "/admin", vendor: "/vendor", business: "/account" };

/**
 * Call at the top of /account, /vendor and /admin. If someone signed in lands on another account
 * type's area, send them to their own. Returns true while that redirect is happening.
 */
export function useHomeRedirect(here: string): boolean {
  const { session, role, loading } = useSession();
  const router = useRouter();
  const target = !loading && session && role && HOME[role] !== here ? HOME[role] : null;
  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);
  return !!target;
}
