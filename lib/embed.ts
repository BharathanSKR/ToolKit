// Embeddings: turn text into numbers that capture meaning, so we can compare an owner's own words
// with each tool's description. Same model + same text = same numbers. Server-only (OpenRouter key).
// Cost: about $0.02 per million tokens; a whole catalog is a fraction of a cent.
import matching from "@/config/matching.json";
import { problemCategories, labelFor } from "@/lib/config";
import type { Tool } from "@/lib/schema";

const ENDPOINT = "https://openrouter.ai/api/v1/embeddings";
const model = () => process.env.EMBED_MODEL || matching.embedding_model;

/** Embed several texts in one call. Throws on any failure (callers fall back to "no suggestions"). */
export async function embed(texts: string[], timeoutMs = 15_000): Promise<number[][]> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "AI Tool Finder for Small Businesses" },
    body: JSON.stringify({ model: model(), input: texts }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`embeddings ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = (await res.json()) as { data?: { embedding: number[]; index?: number }[] };
  if (!j.data || j.data.length !== texts.length) throw new Error("embeddings: unexpected response");
  return [...j.data].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((d) => d.embedding);
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** What we compare an owner's words against: the tool's name, what it does, and the problems it covers. */
export function toolText(t: Tool): string {
  const helps = t.problem_categories.map((c) => labelFor(problemCategories, c)).join("; ");
  return `${t.name}: ${t.one_line_description}${helps ? ` Helps with: ${helps}.` : ""}`;
}

// Tool vectors are cached in memory by their text, so a tool is re-embedded only when its text
// changes. A fresh server re-embeds the catalog once (a fraction of a cent, about a second).
const cache = new Map<string, number[]>();

export async function toolVectors(tools: Tool[]): Promise<Map<string, number[]>> {
  const texts = tools.map(toolText);
  const missing = [...new Set(texts.filter((t) => !cache.has(t)))];
  for (let i = 0; i < missing.length; i += 100) {
    const batch = missing.slice(i, i + 100);
    const vecs = await embed(batch);
    batch.forEach((t, k) => cache.set(t, vecs[k]));
  }
  return new Map(tools.map((t, i) => [t.id, cache.get(texts[i])!]));
}
