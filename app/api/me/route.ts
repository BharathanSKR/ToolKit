// GET /api/me: who am I, plus my business profile, tool lists (with tool summaries) and history (or my vendor).
import { getCaller } from "@/lib/auth";
import { handle } from "@/lib/http";
import { getBusinessByOwner, businessTools, businessHistory } from "@/lib/business";
import { listTools, vendorOwnedBy } from "@/lib/catalog";
import { computeTrust } from "@/lib/trust";

export const GET = handle(async (req) => {
  const caller = await getCaller(req);
  if (!caller) return { signed_in: false };
  const business = await getBusinessByOwner(caller.userId);
  const tools = business ? await businessTools(business.id) : [];

  // enough about each saved tool to show it on "My tools" without another request
  const all = tools.length ? await listTools() : [];
  const summaries = Object.fromEntries(
    all
      .filter((t) => tools.some((x) => x.tool_id === t.id))
      .map((t) => {
        const trust = computeTrust(t);
        return [t.id, {
          id: t.id, name: t.name, vendor: t.vendor.name, one_line_description: t.one_line_description,
          price_monthly_min_usd: t.price_monthly_min_usd, pricing_model: t.pricing_model, tool_kind: t.tool_kind,
          host_platform: t.host_platform, trust: { score: trust.score, unverified: trust.unverified },
          problem_categories: t.problem_categories,
        }];
      }),
  );

  return {
    signed_in: true,
    user: { id: caller.userId, email: caller.email, anonymous: caller.isAnonymous, role: caller.role, reviewer: caller.reviewer },
    business,
    tools,
    tool_summaries: summaries,
    history: business ? await businessHistory(business.id, 50) : [],
    vendor: caller.role === "vendor" ? await vendorOwnedBy(caller.userId) : null,
  };
});
