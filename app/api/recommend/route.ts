// POST /api/recommend
//   { profile: {...} }  -> recommendations for that profile (public; used by demo buttons / before saving)
//   {}                  -> recommendations for my saved business, using my tool lists
// Deterministic: no AI involved in ranking. Problems in the owner's own words (no category fits) may
// also get "might also help" suggestions: see lib/ownWords.ts (embeddings + an AI check, clearly labeled).
import { z } from "zod";
import { HttpError, getCaller } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { getBusinessByOwner, businessTools } from "@/lib/business";
import { loadCatalog, recommendFrom } from "@/lib/recommend";
import { matchOwnWords } from "@/lib/ownWords";
import type { Connection } from "@/lib/compat";
import type { Profile } from "@/lib/rank";
import type { Tool } from "@/lib/schema";
import { SearchProfile } from "@/lib/schema";
import type { OwnerLists } from "@/lib/rank";

const ProfileBody = SearchProfile.refine((p) => p.problems.length + p.custom_problems.length > 0, "Pick at least one problem.");

export const maxDuration = 30;

/** Problems in the owner's own words. We say so honestly, and add close matches from our own
 *  database only when they pass the similarity cutoff and the AI check. */
const customBlocks = (texts: string[], tools: Tool[], connections: Connection[], profile: Profile, lists: OwnerLists) =>
  Promise.all(
    texts.map(async (text) => ({
      text,
      message: "We don't have a checked tool for this yet. We've passed it to our team so we can look for one.",
      suggestions: await matchOwnWords(text, tools, profile, lists, connections),
    })),
  );

export const POST = handle(async (req) => {
  const body = await readBody(req, z.object({ profile: ProfileBody.optional() }));
  const caller = await getCaller(req);
  const business = caller ? await getBusinessByOwner(caller.userId) : null;

  const lists: OwnerLists = { using: [], stopped: [], shortlist: [] };
  if (business) {
    for (const row of await businessTools(business.id)) {
      lists[row.list === "shortlist" ? "shortlist" : row.list].push(row.tool_id);
    }
  }

  if (body.profile) {
    const { custom_problems, business_description, ...rest } = body.profile;
    const profile: Profile = { ...rest, business_type: rest.business_type ?? null, business_description: business_description ?? null };
    const { tools, connections } = await loadCatalog();
    const rec = recommendFrom(tools, connections, profile, lists);
    return { ...rec, custom_problems: await customBlocks(custom_problems, tools, connections, profile, lists), business_description: business_description ?? null };
  }
  if (!business) throw new HttpError(400, "Tell us about your business first, or send a profile.");
  const custom = (business as { custom_problems?: string[] }).custom_problems ?? [];
  if (!business.problems?.length && !custom.length) throw new HttpError(400, "Pick at least one problem first.");
  const profile: Profile = {
    business_type: business.business_type ?? null,
    team_size: business.team_size ?? null,
    budget: business.budget ?? null,
    setup_by: (business as { setup_by?: "self" | "team" | "help" | null }).setup_by ?? null,
    software: business.software,
    problems: business.problems,
    business_description: (business as { business_description?: string | null }).business_description ?? null,
  };
  const { tools, connections } = await loadCatalog();
  const rec = recommendFrom(tools, connections, profile, lists);
  return { ...rec, custom_problems: await customBlocks(custom, tools, connections, profile, lists), business_description: profile.business_description ?? null };
});
