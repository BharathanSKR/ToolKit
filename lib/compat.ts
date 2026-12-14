// Which tools work together, best first:
//   direct    : built-in connection / add-on / known connection row
//   hub       : both sync with the same software (e.g. both use Google Calendar)
//   connector : both can be linked with Zapier or Make (extra cost, some setup)
//   developer : someone technical could connect them (open API / MCP)
//   none      : copy information by hand
// Pure code, no database calls. Scores per level live in config/ranking_weights.json.
import { rankingWeights, integrations, labelFor } from "@/lib/config";
import type { Tool } from "@/lib/schema";

export type CompatLevel = "direct" | "hub" | "connector" | "developer" | "none" | "nothing_to_connect";
export type Connection = {
  tool_id: string;
  target_tool_id: string | null;
  target_software: string | null;
  method: string;
};
export type CompatResult = { level: CompatLevel; score: number; text: string; via: string[] };

type T = Pick<Tool, "id" | "name" | "integrations" | "connects_via" | "tool_kind" | "host_platform">;

const sw = (id: string) => labelFor(integrations, id);
const isSoftwareId = (id: string) => integrations.some((i) => i.id === id);
const score = (level: CompatLevel) => rankingWeights.compat[level];
const list = (xs: string[]) => (xs.length <= 2 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Software ids a tool connects to directly (its list, its host, plus connection rows). */
function directTargets(t: T, connections: Connection[]): Set<string> {
  const out = new Set(t.integrations.filter((x) => x !== "paper_none"));
  if (t.host_platform) out.add(t.host_platform);
  for (const c of connections) {
    if (c.tool_id === t.id && c.target_software && ["native", "marketplace_addon"].includes(c.method)) out.add(c.target_software);
  }
  return out;
}

/** Do two tools we list connect directly? (by id, by software id like "jobber", or a connection row) */
function directBetween(a: T, b: T, connections: Connection[]): boolean {
  const aT = directTargets(a, connections);
  const bT = directTargets(b, connections);
  if (aT.has(b.id) || bT.has(a.id)) return true;
  return connections.some(
    (c) => ["native", "marketplace_addon"].includes(c.method) &&
      ((c.tool_id === a.id && c.target_tool_id === b.id) || (c.tool_id === b.id && c.target_tool_id === a.id)),
  );
}

/**
 * How well a tool fits the owner's setup: their software + tools they already use.
 * ownerSoftware may include "paper_none".
 */
export function compatWithOwner(tool: T, ownerSoftware: string[], usingTools: T[], connections: Connection[] = []): CompatResult {
  const real = ownerSoftware.filter((s) => s !== "paper_none");
  const targets = directTargets(tool, connections);

  // A general assistant (ChatGPT etc.) isn't meant to connect: you type in what you need.
  if (tool.tool_kind === "general_assistant") {
    return { level: "nothing_to_connect", score: score("nothing_to_connect"), text: "Works on its own: you type in what you need.", via: [] };
  }

  // direct: with the owner's software
  const direct = real.filter((s) => targets.has(s));
  // direct: with tools they use (by tool id, or the tool's own software id, e.g. Jobber)
  const directTools = usingTools.filter((u) => directBetween(tool, u, connections));
  if (direct.length || directTools.length) {
    const names = [...direct.map(sw), ...directTools.map((u) => u.name)];
    const hostText = tool.host_platform && real.includes(tool.host_platform)
      ? tool.tool_kind === "built_in_feature" ? `Already part of your ${sw(tool.host_platform)}.` : `Add-on for your ${sw(tool.host_platform)}.`
      : null;
    return { level: "direct", score: score("direct"), text: hostText ?? `Works with your ${list(names)}.`, via: names };
  }

  // hub: shares software with a tool they already use
  for (const u of usingTools) {
    const shared = [...targets].filter((s) => directTargets(u, connections).has(s));
    if (shared.length) {
      return { level: "hub", score: score("hub"), text: `Connects to your ${u.name} through ${list(shared.map(sw))}.`, via: shared.map(sw) };
    }
  }

  if (real.length === 0 && usingTools.length === 0) {
    return { level: "nothing_to_connect", score: score("nothing_to_connect"), text: "Works on its own. Nothing to connect.", via: [] };
  }

  const cv = new Set(tool.connects_via ?? []);
  if (cv.has("zapier") || cv.has("make")) {
    const svc = cv.has("zapier") ? "Zapier" : "Make";
    return {
      level: "connector", score: score("connector"),
      text: `Doesn't connect to your ${list(real.map(sw))} directly, but can be linked with ${svc} (extra cost, some setup).`,
      via: [svc],
    };
  }
  if (cv.has("api") || cv.has("mcp")) {
    return {
      level: "developer", score: score("developer"),
      text: `Doesn't connect to your ${list(real.map(sw))} on its own. Someone technical could connect them.`,
      via: [],
    };
  }
  return {
    level: "none", score: score("none"),
    text: real.length ? `Doesn't connect to your ${list(real.map(sw))}. You'd copy information by hand.` : "Doesn't connect to the tools you use.",
    via: [],
  };
}

/** How two recommended tools would share information. ownerSoftware lets us say "your Google Calendar". */
export function compatBetween(a: T, b: T, ownerSoftware: string[] = [], connections: Connection[] = []): CompatResult {
  if (a.tool_kind === "general_assistant" || b.tool_kind === "general_assistant") {
    return { level: "nothing_to_connect", score: score("nothing_to_connect"), text: `${a.tool_kind === "general_assistant" ? a.name : b.name} works on its own.`, via: [] };
  }
  if (directBetween(a, b, connections)) {
    return { level: "direct", score: score("direct"), text: `${a.name} and ${b.name} connect directly.`, via: [] };
  }
  const shared = [...directTargets(a, connections)].filter((s) => directTargets(b, connections).has(s));
  if (shared.length) {
    const yours = shared.filter((s) => ownerSoftware.includes(s));
    const names = (yours.length ? yours : shared).map(sw);
    return {
      level: "hub", score: score("hub"),
      text: `${a.name} and ${b.name} both connect to ${yours.length ? "your " : ""}${list(names)}.`,
      via: names,
    };
  }
  const ca = new Set(a.connects_via ?? []);
  const cb = new Set(b.connects_via ?? []);
  for (const svc of ["zapier", "make"] as const) {
    if (ca.has(svc) && cb.has(svc)) {
      const name = svc === "zapier" ? "Zapier" : "Make";
      return { level: "connector", score: score("connector"), text: `${a.name} and ${b.name} can be linked with ${name} (extra cost, some setup).`, via: [name] };
    }
  }
  if (ca.has("api") || ca.has("mcp") || cb.has("api") || cb.has("mcp")) {
    return { level: "developer", score: score("developer"), text: `${a.name} and ${b.name} don't connect on their own. Someone technical could connect them.`, via: [] };
  }
  return { level: "none", score: score("none"), text: `${a.name} and ${b.name} don't connect. You'd copy information between them by hand.`, via: [] };
}

export { isSoftwareId };
