// Plain-language formatting shared by pages. Client-safe (no server imports).
import { integrations, labelFor } from "@/lib/config";

export type CardData = {
  id: string;
  name: string;
  vendor: string;
  one_line_description: string;
  tool_kind: string;
  host_platform: string | null;
  price_monthly_min_usd: number | null;
  price_monthly_max_usd: number | null;
  setup_cost_usd: number | null;
  pricing_model: string;
  setup_difficulty: string;
  score: number;
  parts: Record<string, number | null>;
  trust: { score: number; unverified: boolean; limited_info: boolean };
  works_with: { level: string; text: string };
  reasons: string[];
  badges: string[];
  flags: string[];
};

export const money = (n: number) => `$${Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(2)}`;

/** The two lines every card shows for cost: monthly + setup. Never just "contact sales". */
export function priceLines(t: Pick<CardData, "price_monthly_min_usd" | "price_monthly_max_usd" | "setup_cost_usd" | "pricing_model" | "tool_kind" | "host_platform">) {
  let main: string;
  if (t.price_monthly_min_usd === 0) main = t.price_monthly_max_usd ? `Free, or up to ${money(t.price_monthly_max_usd)}/mo` : "Free to start";
  else if (t.price_monthly_min_usd !== null) main = `From ${money(t.price_monthly_min_usd)}/month`;
  else if (t.pricing_model === "quote") main = "Price: you have to ask them";
  else if (t.tool_kind === "built_in_feature" && t.host_platform) main = `Comes with ${labelFor(integrations, t.host_platform)}, price not posted`;
  else main = "Price: we couldn't find it";

  const setup =
    t.setup_cost_usd === null ? "Setup cost: not posted" : t.setup_cost_usd === 0 ? "No setup fee" : `+ ${money(t.setup_cost_usd)} to set up`;
  return { main, setup };
}

export function minutesText(m: number | null | undefined): string | null {
  if (!m) return null;
  if (m < 60) return `${m} min`;
  const h = m / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} hr`;
}

export const SOFTWARE = (id: string) => labelFor(integrations, id);
