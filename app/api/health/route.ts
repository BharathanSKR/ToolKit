// Smoke check: confirms env vars are set and the database is reachable.
// GET /api/health -> { ok, db, tools, env }
import { NextResponse } from "next/server";
import { publicClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = {
    supabase_url: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    supabase_anon: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    supabase_service: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY),
    admin_passcode: Boolean(process.env.ADMIN_PASSCODE),
  };

  try {
    const { count, error } = await publicClient()
      .from("tools")
      // Not head:true: HEAD requests swallow "table not found" errors.
      .select("id", { count: "exact" })
      .limit(1);
    if (error) throw error;
    return NextResponse.json({ ok: true, db: "connected", tools: count ?? 0, env });
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : typeof e === "object" && e && "message" in e
          ? String((e as { message: unknown }).message)
          : String(e);
    return NextResponse.json({ ok: false, db: message, env }, { status: 500 });
  }
}
