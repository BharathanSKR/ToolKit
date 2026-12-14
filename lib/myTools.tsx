"use client";
// "My tools" on the client. The first time an owner saves something, the browser quietly creates
// an anonymous account (no email, no password) and saves to the database under it. Same browser
// next time → same account → same saved tools.
//
// Ordering matters (it used to race):
//  - the anonymous account is created exactly once, even if several saves start at the same time
//  - writes run one after another, in the order tapped
//  - a background refresh never overwrites the screen while a write is still in flight
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { browserClient, apiFetch, useSession } from "@/lib/session";
import type { ClientProfile } from "@/lib/profileClient";

export type ListName = "shortlist" | "using" | "stopped";
type Lists = Record<string, ListName>;
type Ctx = {
  lists: Lists;
  ready: boolean;
  /** Put a tool on a list (null removes it). Pass the owner's answers so they're saved with it. */
  setList: (toolId: string, list: ListName | null, profile?: ClientProfile | null) => Promise<void>;
  /** Save several tools at once. */
  saveMany: (toolIds: string[], profile?: ClientProfile | null) => Promise<void>;
  /** Save the recommended plan for these answers as its own thing (recomputed on the server). */
  savePlan: (profile: ClientProfile) => Promise<{ id: string; title: string }>;
  refresh: () => Promise<void>;
  count: number;
  /** Goes up after every confirmed change, so pages can re-load details. */
  version: number;
};
const MyToolsContext = createContext<Ctx | null>(null);

/** A search's answers in the shape the server expects (SearchProfile). */
export function searchProfile(p: ClientProfile) {
  return {
    business_type: p.business_type ?? null,
    business_description: p.business_description ?? null,
    budget: p.budget ?? null,
    software: p.software,
    match_software: p.match_software ?? true,
    problems: p.problems,
    custom_problems: p.custom_problems,
  };
}

/**
 * What a save remembers from the search. Only answers the owner actually gave (never wipe with blanks).
 *  - Business type and software: an invisible account takes the latest search's; a real account keeps
 *    its own (changed only from the business card on My tools), so a one-off search can't change it.
 *  - Budget is for the search only, never saved to the business.
 */
export function businessFields(p: ClientProfile | null | undefined, anonymous: boolean) {
  if (!p) return {};
  const out: Record<string, unknown> = {};
  if (anonymous && p.business_type) {
    out.business_type = p.business_type;
    out.business_description = p.business_description || null; // a picked type clears old "Something else" words
  }
  if (anonymous && p.match_software !== false && p.software.length) out.software = p.software;
  if (p.problems.length) out.problems = p.problems;
  if (p.custom_problems.length) out.custom_problems = p.custom_problems;
  if (p.problem_text) out.problem_text = p.problem_text;
  return out;
}

export function MyToolsProvider({ children }: { children: ReactNode }) {
  const { session, role } = useSession();
  const [lists, setLists] = useState<Lists>({});
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);

  const pending = useRef(0); // writes in flight
  const queue = useRef<Promise<unknown>>(Promise.resolve()); // writes run one at a time
  const signingIn = useRef<Promise<void> | null>(null); // the one anonymous sign-in
  const hasBusiness = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const me = await apiFetch<{ business: unknown; tools: { tool_id: string; list: ListName }[] }>("/api/me");
      hasBusiness.current = Boolean(me.business);
      if (pending.current === 0) setLists(Object.fromEntries((me.tools ?? []).map((t) => [t.tool_id, t.list])));
    } catch {
      /* not signed in yet */
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (session && (role === "business" || role === null)) refresh();
    else if (!session) {
      setLists({});
      hasBusiness.current = false;
      setReady(true);
    }
  }, [session, role, refresh]);

  /** Make sure there's exactly one (anonymous) account, and a business profile to save under. */
  const ensure = useCallback(async (profile?: ClientProfile | null) => {
    const sb = browserClient();
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      signingIn.current ??= (async () => {
        const { error } = await sb.auth.signInAnonymously();
        if (error) throw new Error("We couldn't save right now. Please try again.");
      })().finally(() => {
        signingIn.current = null;
      });
      await signingIn.current;
    }
    const { data: now } = await sb.auth.getSession();
    const fields = businessFields(profile, now.session?.user.is_anonymous ?? true);
    if (!hasBusiness.current || Object.keys(fields).length) {
      await apiFetch("/api/me/business", { method: "PUT", json: fields });
      hasBusiness.current = true;
    }
  }, []);

  /** Run a write after any earlier ones; keep refreshes from clobbering it; confirm with the server after. */
  const enqueue = useCallback(
    (work: () => Promise<void>) => {
      pending.current++;
      const run = queue.current.catch(() => {}).then(work);
      queue.current = run;
      return run.finally(async () => {
        pending.current--;
        if (pending.current === 0) {
          await refresh(); // the server's version is the truth
          setVersion((v) => v + 1);
        }
      });
    },
    [refresh],
  );

  const setList = useCallback(
    (toolId: string, list: ListName | null, profile?: ClientProfile | null) => {
      // show it right away
      setLists((l) => {
        const next = { ...l };
        if (list) next[toolId] = list;
        else delete next[toolId];
        return next;
      });
      return enqueue(async () => {
        await ensure(profile);
        await apiFetch("/api/me/tools", { method: "POST", json: { tool_id: toolId, list } });
      });
    },
    [enqueue, ensure],
  );

  const saveMany = useCallback(
    (toolIds: string[], profile?: ClientProfile | null) => {
      let current: Lists = {};
      setLists((l) => {
        current = l;
        const next = { ...l };
        for (const id of toolIds) if (next[id] !== "using") next[id] = "shortlist";
        return next;
      });
      return enqueue(async () => {
        await ensure(profile);
        for (const id of toolIds) {
          if (current[id] === "using") continue; // don't downgrade "using" to "saved"
          await apiFetch("/api/me/tools", { method: "POST", json: { tool_id: id, list: "shortlist" } });
        }
      });
    },
    [enqueue, ensure],
  );

  const savePlan = useCallback(
    async (profile: ClientProfile) => {
      let plan: { id: string; title: string } = { id: "", title: "" };
      await enqueue(async () => {
        await ensure(profile);
        const r = await apiFetch<{ plan: { id: string; title: string } }>("/api/me/plans", { method: "POST", json: { profile: searchProfile(profile) } }); // also adds its tools to Saved
        plan = r.plan;
      });
      return plan;
    },
    [enqueue, ensure],
  );

  const value = useMemo(
    () => ({ lists, ready, setList, saveMany, savePlan, refresh, version, count: Object.values(lists).filter((l) => l !== "stopped").length }),
    [lists, ready, setList, saveMany, savePlan, refresh, version],
  );
  return <MyToolsContext.Provider value={value}>{children}</MyToolsContext.Provider>;
}

export function useMyTools(): Ctx {
  const c = useContext(MyToolsContext);
  if (!c) throw new Error("useMyTools must be used inside MyToolsProvider");
  return c;
}
