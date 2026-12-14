// Who is calling? Server-only.
// The browser signs in with Supabase Auth (anonymous for business owners, email+password for
// vendors and admins) and sends its access token as "Authorization: Bearer <token>".
// Roles live in the `profiles` table and are only changed by the server (or scripts/make-admin.ts).
import { adminClient } from "@/lib/supabase";
import type { Role } from "@/lib/schema";

export type Caller = {
  userId: string;
  email: string | null;
  isAnonymous: boolean;
  role: Role;
  /** The shared judges' admin account: a full admin, minus the demo reset buttons. Set in app_metadata (server-only). */
  reviewer: boolean;
};

export class HttpError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

/** Resolve the caller from the request, creating a `business` profile on first sight. Null if not signed in. */
export async function getCaller(req: Request): Promise<Caller | null> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;

  const db = adminClient();
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  const user = data.user;

  let { data: profile } = await db.from("profiles").select("role").eq("user_id", user.id).maybeSingle();
  if (!profile) {
    const ins = await db
      .from("profiles")
      .upsert({ user_id: user.id, role: "business" }, { onConflict: "user_id", ignoreDuplicates: true })
      .select("role")
      .maybeSingle();
    profile = ins.data ?? { role: "business" };
  }
  return {
    userId: user.id,
    email: user.email ?? null,
    isAnonymous: Boolean(user.is_anonymous),
    role: profile.role as Role,
    reviewer: user.app_metadata?.reviewer === true,
  };
}

/** The demo reset buttons (empty the catalog / clear accounts) are off for the shared judges' account. */
export function assertCanReset(caller: Caller): Caller {
  if (caller.reviewer) throw new HttpError(403, "The shared judges' account can't use the demo reset buttons.");
  return caller;
}

/** Like getCaller, but throws 401/403 unless the caller has one of the roles. */
export async function requireRole(req: Request, roles: Role[]): Promise<Caller> {
  const caller = await getCaller(req);
  if (!caller) throw new HttpError(401, "Please sign in first.");
  if (!roles.includes(caller.role)) throw new HttpError(403, "You don't have access to this.");
  return caller;
}

export async function setRole(userId: string, role: Role): Promise<void> {
  const { error } = await adminClient().from("profiles").upsert({ user_id: userId, role }, { onConflict: "user_id" });
  if (error) throw new Error(`couldn't set role: ${error.message}`);
}
