// POST /api/needs: { kind: "problem" | "business_type", text, business_type? }. Public.
// Records something an owner described in their own words that our lists don't cover.
import { z } from "zod";
import { handle, readBody } from "@/lib/http";
import { logNeed } from "@/lib/needs";
import { BusinessType } from "@/lib/schema";

const Body = z.object({
  kind: z.enum(["problem", "business_type"]),
  text: z.string().trim().min(2).max(300),
  business_type: BusinessType.nullable().optional(),
});

export const POST = handle(async (req) => {
  const b = await readBody(req, Body);
  await logNeed(b.kind, b.text, b.business_type ?? null);
  return { ok: true, message: "Thanks, we've passed this to our team." };
});
