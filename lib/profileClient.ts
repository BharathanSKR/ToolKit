// The owner's profile on the client: lives in the URL (shareable: "send this to the owner")
// and is remembered in localStorage (wrapped in try/catch: it can be blocked).
export type ClientProfile = {
  business_type?: string;
  team_size?: string;
  budget?: string;
  setup_by?: string;
  software: string[];
  problems: string[];
  problem_text?: string;
  business_description?: string;
  custom_problems: string[];
  /** false = "No, it doesn't matter" on the software question. */
  match_software?: boolean;
};

const KEY = "msai.profile.v1";
const MAP: [keyof ClientProfile, string][] = [
  ["business_type", "type"],
  ["team_size", "team"],
  ["budget", "budget"],
  ["setup_by", "setup"],
  ["business_description", "desc"],
];

export function emptyProfile(): ClientProfile {
  return { software: [], problems: [], custom_problems: [] };
}

export function fromQuery(sp: URLSearchParams): ClientProfile {
  const p = emptyProfile();
  for (const [k, q] of MAP) {
    const v = sp.get(q);
    if (v) (p as Record<string, unknown>)[k] = v;
  }
  p.software = (sp.get("sw") ?? "").split(",").filter(Boolean);
  p.problems = (sp.get("p") ?? "").split(",").filter(Boolean);
  p.custom_problems = sp.getAll("cp").filter(Boolean);
  if (sp.get("match") === "0") p.match_software = false;
  return p;
}

export function toQuery(p: ClientProfile, extra: Record<string, string> = {}): string {
  const sp = new URLSearchParams();
  for (const [k, q] of MAP) {
    const v = p[k];
    if (typeof v === "string" && v) sp.set(q, v);
  }
  if (p.software.length) sp.set("sw", p.software.join(","));
  if (p.problems.length) sp.set("p", p.problems.join(","));
  for (const c of p.custom_problems ?? []) sp.append("cp", c);
  if (p.match_software === false) sp.set("match", "0");
  for (const [k, v] of Object.entries(extra)) sp.set(k, v);
  return sp.toString();
}

export function saveLocal(p: ClientProfile): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage blocked: the URL still carries the profile */
  }
}

export function loadLocal(): ClientProfile | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...emptyProfile(), ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

/** Merge URL over saved: the URL wins when it has a value. */
export function mergeProfiles(saved: ClientProfile | null, url: ClientProfile): ClientProfile {
  if (!saved) return url;
  return {
    ...saved,
    ...Object.fromEntries(Object.entries(url).filter(([, v]) => (Array.isArray(v) ? v.length : v))),
  } as ClientProfile;
}
