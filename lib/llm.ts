// OpenRouter helper. Server-only: the key never reaches the browser.
// Every caller must handle { ok: false }: the app never depends on a model call succeeding.
import { z } from "zod";

const DEFAULT_MODEL = "anthropic/claude-haiku-5.5";
const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

/** LLM_MODEL from env, ignoring blanks and leftover "# comment" values. */
export function modelName(): string {
  const v = (process.env.LLM_MODEL ?? "").trim();
  return v && !v.startsWith("#") ? v : DEFAULT_MODEL;
}

export type Citation = { url: string; title: string };

export type LlmResult =
  | { ok: true; data: unknown; citations: Citation[]; model: string }
  | { ok: false; error: string };

type Options = {
  system: string;
  user: string;
  /** Zod schema describing the JSON we want back. Converted to a strict JSON Schema. */
  schema: z.ZodType;
  schemaName: string;
  /** Turn on OpenRouter web search (Exa). Results come back as citations. */
  webSearch?: { maxResults: number };
  timeoutMs?: number;
  maxTokens?: number;
};

/** Zod -> JSON Schema in the strict form structured outputs expect:
 *  every property required, no additional properties. Optional values must be nullable in zod. */
export function strictJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const js = z.toJSONSchema(schema, { target: "draft-7", io: "output" }) as Record<string, unknown>;
  const walk = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    const n = node as Record<string, unknown>;
    if (n.type === "object" && n.properties && typeof n.properties === "object") {
      n.required = Object.keys(n.properties as object);
      n.additionalProperties = false;
    }
    for (const v of Object.values(n)) {
      if (Array.isArray(v)) v.forEach(walk);
      else walk(v);
    }
  };
  walk(js);
  delete js.$schema;
  return js;
}

async function call(body: Record<string, unknown>, timeoutMs: number): Promise<Response> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");
  return fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "X-Title": "AI Tool Finder for Small Businesses",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
}

/** Pull the first JSON object out of a reply (handles ```json fences and stray prose). */
function parseJsonLoose(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no JSON object in reply");
  return JSON.parse(candidate.slice(start, end + 1));
}

const REPAIR_SYSTEM = `You fix broken JSON. Return the same data as one valid JSON object. Do not add, remove or change any values: only fix the syntax (quotes, commas, brackets, escapes). If the text was cut off, drop the unfinished last item and close the object.`;

/** Ask the model to fix the syntax of a broken JSON reply, up to `tries` times. Never throws. */
export async function repairJson(broken: string, parseError: string, jsonSchema: Record<string, unknown>, model = modelName(), tries = 3): Promise<{ ok: true; data: unknown } | { ok: false }> {
  let error = parseError;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await call({
        model,
        max_tokens: Math.min(8000, Math.ceil(broken.length / 2) + 500),
        temperature: 0,
        messages: [
          { role: "system", content: `${REPAIR_SYSTEM}\nIt should match this JSON Schema:\n${JSON.stringify(jsonSchema)}` },
          { role: "user", content: `Parser error: ${error}\n\nBroken JSON:\n${broken}` },
        ],
        response_format: { type: "json_object" },
      }, 30_000);
      if (!res.ok) continue;
      const content: string = (await res.json())?.choices?.[0]?.message?.content ?? "";
      try {
        return { ok: true, data: parseJsonLoose(content) };
      } catch (e) {
        error = e instanceof Error ? e.message : String(e);
      }
    } catch {
      /* timeout or network: try again */
    }
  }
  return { ok: false };
}

export async function chatJSON(opts: Options): Promise<LlmResult> {
  const model = modelName();
  const timeoutMs = opts.timeoutMs ?? 60_000;
  const jsonSchema = strictJsonSchema(opts.schema);

  const base: Record<string, unknown> = {
    model,
    max_tokens: opts.maxTokens ?? 4000,
    temperature: 0,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
  };
  if (opts.webSearch) {
    base.plugins = [{ id: "web", engine: "exa", max_results: opts.webSearch.maxResults }];
  }

  // Attempt 1: strict structured output, only on providers that support it.
  // Attempt 2: plain JSON mode with the schema in the prompt (for models without structured outputs).
  const attempts: Record<string, unknown>[] = [
    {
      ...base,
      response_format: { type: "json_schema", json_schema: { name: opts.schemaName, strict: true, schema: jsonSchema } },
      provider: { require_parameters: true },
    },
    {
      ...base,
      messages: [
        { role: "system", content: `${opts.system}\n\nReply with ONLY a JSON object matching this JSON Schema:\n${JSON.stringify(jsonSchema)}` },
        { role: "user", content: opts.user },
      ],
      response_format: { type: "json_object" },
    },
  ];

  let lastError = "unknown error";
  for (let i = 0; i < attempts.length; i++) {
    const body = attempts[i];
    try {
      const res = await call(body, timeoutMs);
      if (!res.ok) {
        lastError = `OpenRouter ${res.status}: ${(await res.text()).slice(0, 300)}`;
        continue;
      }
      const json = await res.json();
      const msg = json?.choices?.[0]?.message;
      const content: string = msg?.content ?? "";
      const citations: Citation[] = (msg?.annotations ?? [])
        .filter((a: { type?: string }) => a?.type === "url_citation")
        .map((a: { url_citation: { url: string; title?: string } }) => ({
          url: a.url_citation.url,
          title: a.url_citation.title ?? "",
        }));
      try {
        return { ok: true, data: parseJsonLoose(content), citations, model };
      } catch (e) {
        // Broken JSON (a stray quote, a missing comma). Fixing the text is much faster than asking again:
        // no web search, no vendor pages. Keep the citations from the original answer.
        if (content.includes("{")) {
          const fixed = await repairJson(content, e instanceof Error ? e.message : String(e), jsonSchema, model);
          if (fixed.ok) return { ok: true, data: fixed.data, citations, model };
          lastError = "its answer came back garbled, even after we tried to repair it. Please try again.";
          break;
        }
        lastError = "its answer came back empty. Please try again.";
        // nothing to repair: ask once more
        if (i === attempts.length - 1 && attempts.length === 2) attempts.push(attempts[1]);
      }
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }
  return { ok: false, error: lastError };
}
