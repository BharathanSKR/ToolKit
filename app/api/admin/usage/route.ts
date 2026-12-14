// GET /api/admin/usage: how much of the OpenRouter (AI) budget is left. Admin only; the key never leaves the server.
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  await requireRole(req, ["admin"]);
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return { available: false, reason: "No OpenRouter key is set." };
  try {
    const r = await fetch("https://openrouter.ai/api/v1/key", { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" });
    const j = await r.json();
    const d = j?.data ?? {};
    const limit = typeof d.limit === "number" ? d.limit : null;
    const remaining = typeof d.limit_remaining === "number" ? d.limit_remaining : null;
    return {
      available: true,
      limit_usd: limit,
      remaining_usd: remaining,
      used_usd: limit !== null && remaining !== null ? Math.max(0, limit - remaining) : typeof d.usage === "number" ? d.usage : null,
    };
  } catch {
    return { available: false, reason: "Couldn't reach OpenRouter." };
  }
});
