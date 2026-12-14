// Discovery: find NEW tools via web search and queue them for admin review.
// Never publishes. Every candidate must (1) come from a real search result, (2) not already be
// known, (3) have a website that actually loads, and then (4) gets a pre-filled draft via extractTool.
import { z } from "zod";
import discovery from "@/config/discovery.json";
import { chatJSON, type Citation } from "@/lib/llm";
import { rootDomain } from "@/lib/fetchPage";
import { extractTool } from "@/lib/extract";
import { knownDomains } from "@/lib/catalog";
import { createRequest } from "@/lib/requests";

export type DiscoveryQuery = { category: string; business_type: string; q: string };

const CandidatesSchema = z.object({
  candidates: z.array(
    z.object({
      name: z.string(),
      vendor_name: z.string(),
      website_url: z.string(),
      why: z.string(),
    }),
  ),
});

// Sites that are directories, media or marketplaces rather than a vendor's own product site.
const NOT_A_VENDOR = new Set([
  "g2.com", "capterra.com", "getapp.com", "softwareadvice.com", "trustradius.com", "sourceforge.net",
  "producthunt.com", "reddit.com", "youtube.com", "medium.com", "linkedin.com", "facebook.com",
  "instagram.com", "x.com", "twitter.com", "forbes.com", "wikipedia.org", "techradar.com",
  "zapier.com", "squareup.com", "square.com", "intuit.com", "clover.com", "shopify.com", "toasttab.com",
  "google.com", "apple.com", "github.com", "nerdwallet.com", "businessnewsdaily.com", "pcmag.com",
]);

const SYSTEM = `You help a directory for small business owners discover AI software products.
Using ONLY the web search results provided, list specific, real software products that match the request.
Rules:
- Each candidate must be a specific product a small business can sign up for, not a list article, blog, agency or consultant.
- website_url must be the product's or vendor's own website, copied exactly from the search results.
- Skip any product whose own website does not appear in the search results.
- "why" is one short sentence on what it does for the owner, from the search results.
- Return at most ${discovery.max_candidates_per_search} candidates. Return an empty list if nothing fits.`;

export type DiscoveryEvent = {
  query: string;
  name: string;
  url: string;
  outcome: "queued" | "known" | "not_in_results" | "not_a_vendor" | "site_failed" | "dry_run";
  detail?: string;
  why?: string;
  source?: Citation;
};

/**
 * Pre-fill one candidate from its website and put it in the review queue.
 * Used by the search loop and by the admin "Add to Requests" button (one tool at a time).
 */
export async function queueCandidate(
  c: { name: string; url: string; why?: string | null; query?: string | null; source?: Citation | null; citations?: Citation[] },
  opts: { skipKnownCheck?: boolean; submittedBy?: string | null } = {},
): Promise<{ status: "queued"; request_id: string } | { status: "known"; message: string } | { status: "failed"; message: string }> {
  const domain = rootDomain(c.url);
  if (!domain || NOT_A_VENDOR.has(domain)) return { status: "failed", message: "That isn't a product's own website." };
  if (!opts.skipKnownCheck && (await knownDomains()).has(domain))
    return { status: "known", message: "We already have this one (as a tool, a company, or an earlier request)." };

  // the search text, minus the "AI tool for small businesses:" prefix Owner asks adds
  const lookingFor = c.query ? c.query.replace(/^AI tools? for (small businesses|a small [^:]*):\s*/i, "").trim() || c.query : null;
  const ex = await extractTool(c.url, { lookingFor });
  if (!ex.ok) return { status: "failed", message: ex.error };
  const notes = [
    c.query ? `Found by searching for: "${c.query}".` : "Added from a search.",
    ...(c.source ? [`Search result: ${c.source.title} (${c.source.url})`] : []),
    ...(c.why ? [`Why it looked relevant: ${c.why}`] : []),
    "Not yet checked by a person. Confirm the vendor is real, then fill in the vendor proof link and reviews.",
    ...ex.notes,
  ];
  const requestId = await createRequest({
    type: "add_tool",
    origin: "discovery",
    sourceUrl: c.url,
    payload: ex.draft,
    candidateName: ex.draft.name,
    notes,
    query: c.query ?? null,
    citations: c.citations ?? (c.source ? [c.source] : []),
    submittedBy: opts.submittedBy ?? null,
  });
  return { status: "queued", request_id: requestId };
}

export async function runDiscovery(
  queries: DiscoveryQuery[],
  opts: { dryRun?: boolean; log?: (e: DiscoveryEvent | string) => void } = {},
): Promise<DiscoveryEvent[]> {
  const log = opts.log ?? (() => {});
  const events: DiscoveryEvent[] = [];
  const emit = (e: DiscoveryEvent) => {
    events.push(e);
    log(e);
  };
  const known = await knownDomains();

  for (const query of queries) {
    log(`\nSearching: "${query.q}"`);
    const res = await chatJSON({
      system: SYSTEM,
      user: `Find AI software products for: ${query.q}`,
      schema: CandidatesSchema,
      schemaName: "candidates",
      webSearch: { maxResults: discovery.max_results_per_search },
      maxTokens: 1500,
    });
    if (!res.ok) {
      log(`  search failed: ${res.error}`);
      continue;
    }
    const citations = res.citations;
    const citedDomains = new Set(citations.map((c) => rootDomain(c.url)).filter(Boolean) as string[]);
    const candidates = CandidatesSchema.safeParse(res.data).success
      ? (res.data as z.infer<typeof CandidatesSchema>).candidates
      : [];
    log(`  ${citations.length} search results, ${candidates.length} candidates`);

    for (const c of candidates.slice(0, discovery.max_candidates_per_search)) {
      const domain = rootDomain(c.website_url);
      const base = { query: query.q, name: c.name, url: c.website_url };
      if (!domain || NOT_A_VENDOR.has(domain)) {
        emit({ ...base, outcome: "not_a_vendor" });
        continue;
      }
      // Guard against invented tools: the domain must be one the search actually returned.
      const matching: Citation | undefined = citations.find((ct) => rootDomain(ct.url) === domain);
      if (!citedDomains.has(domain) || !matching) {
        emit({ ...base, outcome: "not_in_results" });
        continue;
      }
      if (known.has(domain)) {
        emit({ ...base, outcome: "known" });
        continue;
      }
      known.add(domain); // don't process the same vendor twice in one run

      if (opts.dryRun) {
        emit({ ...base, outcome: "dry_run", detail: c.why, why: c.why, source: matching });
        continue;
      }

      const q = await queueCandidate({ name: c.name, url: c.website_url, why: c.why, query: query.q, source: matching, citations }, { skipKnownCheck: true });
      emit({ ...base, outcome: q.status === "queued" ? "queued" : q.status === "known" ? "known" : "site_failed", detail: q.status === "failed" ? q.message : undefined });
    }
  }
  return events;
}

/** Queries from config, optionally a slice (so a cron run can rotate through them). */
export function configuredQueries(offset = 0, limit = discovery.queries.length): DiscoveryQuery[] {
  return discovery.queries.slice(offset, offset + limit);
}
