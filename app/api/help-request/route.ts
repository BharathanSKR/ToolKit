// POST /api/help-request: "Get help setting this up". Public; saved for our team (server-only table).
import { z } from "zod";
import { getCaller } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { adminClient } from "@/lib/supabase";
import { getBusinessByOwner, logEvent } from "@/lib/business";
import { BusinessType } from "@/lib/schema";

const Body = z.object({
  tool_ids: z.array(z.string().min(1)).min(1).max(10),
  business_type: BusinessType.nullable().optional(),
  contact_name: z.string().trim().min(1, "Please tell us your name.").max(120),
  contact_method: z.string().trim().min(5, "Please add a phone number or email.").max(200),
  best_time: z.string().trim().max(120).nullable().optional(),
  message: z.string().trim().max(2000).nullable().optional(),
});

export const POST = handle(async (req) => {
  const b = await readBody(req, Body);
  const caller = await getCaller(req);
  const business = caller ? await getBusinessByOwner(caller.userId) : null;
  const { error } = await adminClient().from("help_requests").insert({
    tool_ids: b.tool_ids,
    business_type_id: b.business_type ?? business?.business_type ?? null,
    business_id: business?.id ?? null,
    contact_name: b.contact_name,
    contact_method: b.contact_method,
    best_time: b.best_time ?? null,
    message: b.message ?? null,
  });
  if (error) throw new Error(error.message);
  if (business) for (const t of b.tool_ids) await logEvent(business.id, t, "requested_help");
  return { ok: true, message: "Thanks! We'll reach out to connect you with someone who can help." };
});
