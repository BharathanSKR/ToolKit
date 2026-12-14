// "Might also help": an owner described a problem in their own words that fits none of our
// categories. We compare their words with every tool they could use (embeddings), keep the close
// ones (config/matching.json cutoff), then an AI check must confirm each one by quoting the part of
// the tool's own description that fits. Only tools from our database can appear; anything that
// fails a check is dropped. Any error means no suggestions, never a broken page. Server-only.
import { z } from "zod";
import matching from "@/config/matching.json";
import { chatJSON } from "@/lib/llm";
import { embed, cosine, toolVectors } from "@/lib/embed";
import { eligibleForOwner, scoreTool, type OwnerLists, type Profile } from "@/lib/rank";
import { toCard, type Card } from "@/lib/card";
import type { Connection } from "@/lib/compat";
import type { Tool } from "@/lib/schema";

export type OwnWordsMatch = { tool: Card; similarity: number; why: string; quote: string };

/** Similarity of the owner's words to every tool they could use, best first (no cutoff, no AI check). */
export async function similarities(text: string, tools: Tool[], profile: Profile, lists: OwnerLists) {
  const usingTools = tools.filter((t) => lists.using.includes(t.id));
  const pool = tools.filter((t) => eligibleForOwner(t, profile, lists, usingTools));
  if (!pool.length) return [];
  const [q, vecs] = await Promise.all([embed([text]).then((v) => v[0]), toolVectors(pool)]);
  return pool.map((t) => ({ tool: t, similarity: cosine(q, vecs.get(t.id)!) })).sort((a, b) => b.similarity - a.similarity);
}

const GUARD_SYSTEM = `A small business owner described a need in their own words. For each tool, decide using ONLY the tool's description whether it genuinely helps with that need. Similar-sounding words are not enough: a clinic's health-records app does not help a bar with health inspections.
Say helps=true only when the description clearly shows the tool does what the owner needs. If you would have to guess, hedge, or add "though" or "but", say false.
For each tool return:
- helps: true or false
- quote: if helps, the exact words copied from the description that show it helps; otherwise ""
- why: if helps, one plain sentence (20 words or fewer) saying how it could help this owner; otherwise "". No em dashes, no jargon.`;

const GuardSchema = z.object({
  matches: z.array(z.object({ tool_id: z.string(), helps: z.boolean(), quote: z.string(), why: z.string() })),
});

const norm = (s: string) => s.toLowerCase().replace(/[“”"'‘’]/g, "").replace(/\s+/g, " ").replace(/^[\s.,;:!-]+|[\s.,;:!-]+$/g, "").trim();
const plain = (s: string) => s.replace(/\s*—\s*/g, ", ").replace(/\s+/g, " ").trim();

/** The AI check: keep only tools it confirms with a quote that really is in the description. */
export async function confirmMatches(text: string, candidates: Tool[]): Promise<Map<string, { why: string; quote: string }>> {
  const out = new Map<string, { why: string; quote: string }>();
  if (!candidates.length) return out;
  const user = JSON.stringify({ need: text, tools: candidates.map((t) => ({ tool_id: t.id, name: t.name, description: t.one_line_description })) });
  const res = await chatJSON({ system: GUARD_SYSTEM, user, schema: GuardSchema, schemaName: "own_words_check", maxTokens: 1500, timeoutMs: 20_000 });
  if (!res.ok) return out;
  const rows = ((res.data as { matches?: unknown[] })?.matches ?? []) as { tool_id?: unknown; helps?: unknown; quote?: unknown; why?: unknown }[];
  for (const r of rows) {
    const t = candidates.find((c) => c.id === r.tool_id);
    const quote = typeof r.quote === "string" ? r.quote : "";
    const why = typeof r.why === "string" ? plain(r.why).slice(0, 200) : "";
    if (!t || r.helps !== true || !why || norm(quote).length < 4) continue;
    if (!norm(t.one_line_description).includes(norm(quote))) continue; // the quote must really be in their description
    out.set(t.id, { why, quote: plain(quote) });
  }
  return out;
}

/** Up to `max_shown` checked suggestions for one own-words problem. Never throws. */
export async function matchOwnWords(text: string, tools: Tool[], profile: Profile, lists: OwnerLists, connections: Connection[]): Promise<OwnWordsMatch[]> {
  try {
    const ranked = await similarities(text, tools, profile, lists);
    const candidates = ranked.filter((r) => r.similarity >= matching.cutoff).slice(0, matching.max_candidates);
    if (!candidates.length) return [];
    const ok = await confirmMatches(text, candidates.map((c) => c.tool));
    const usingTools = tools.filter((t) => lists.using.includes(t.id));
    return candidates
      .filter((c) => ok.has(c.tool.id))
      .slice(0, matching.max_shown)
      .map((c) => ({ tool: toCard(scoreTool(c.tool, profile, usingTools, connections)), similarity: Math.round(c.similarity * 1000) / 1000, ...ok.get(c.tool.id)! }));
  } catch {
    return [];
  }
}
