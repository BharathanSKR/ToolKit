// Remove every trace of one tool's website, so the search treats it as new again and it can be
// added and approved again. The search skips a website that appears in tools, companies (vendors)
// or review requests (any status), so all three are removed for that website.
//   npm run reset-tool -- undesked.com          # show what would be removed (changes nothing)
//   npm run reset-tool -- undesked.com --yes    # remove it
// A full link works too: npm run reset-tool -- https://www.undesked.com/platform/ai-translation/
try {
  process.loadEnvFile(".env.local");
} catch {
  /* env may already be set */
}

async function main() {
  const { adminClient } = await import("@/lib/supabase");
  const { rootDomain } = await import("@/lib/fetchPage");
  const { knownDomains } = await import("@/lib/catalog");
  const args = process.argv.slice(2);
  const yes = args.includes("--yes");
  const site = args.find((a) => !a.startsWith("--"));
  if (!site) {
    console.error('Which tool? Give its website: npm run reset-tool -- example.com [--yes]');
    process.exit(1);
  }
  const domain = rootDomain(site.includes("://") ? site : `https://${site}`);
  if (!domain) {
    console.error(`"${site}" isn't a website.`);
    process.exit(1);
  }
  const db = adminClient();
  const sameSite = (u: unknown) => typeof u === "string" && !!u && rootDomain(u.includes("://") ? u : `https://${u}`) === domain;

  const [tools, vendors, reqs] = await Promise.all([
    db.from("tools").select("id, name, details->>website_url, vendor_id"),
    db.from("vendors").select("id, name, website_url"),
    db.from("review_requests").select("id, type, status, candidate_name, candidate_domain, source_url, submitted_at"),
  ]);
  for (const r of [tools, vendors, reqs]) if (r.error) throw new Error(r.error.message);

  const vendorHit = vendors.data!.filter((v) => sameSite(v.website_url));
  const vendorIds = new Set(vendorHit.map((v) => v.id));
  const toolHit = (tools.data as { id: string; name: string; website_url: string | null; vendor_id: string }[])
    .filter((t) => sameSite(t.website_url) || vendorIds.has(t.vendor_id));
  const reqHit = reqs.data!.filter((r) => r.candidate_domain === domain || sameSite(r.source_url));

  console.log(`Website: ${domain}\n`);
  console.log(`Tools to delete (${toolHit.length}):`, toolHit.map((t) => `${t.name} [${t.id}]`));
  console.log(`Companies to delete (${vendorHit.length}):`, vendorHit.map((v) => `${v.name} (${v.website_url})`));
  console.log(`Review requests to delete (${reqHit.length}):`, reqHit.map((r) => `${r.candidate_name ?? "?"} · ${r.type} · ${r.status} · ${r.submitted_at.slice(0, 16)}`));

  if (!toolHit.length && !vendorHit.length && !reqHit.length) {
    console.log("\nNothing to remove. The search already treats this website as new.");
    return;
  }
  if (!yes) {
    console.log("\nNothing changed. Run again with --yes to do it.");
    return;
  }
  const must = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); };
  if (reqHit.length) must(await db.from("review_requests").delete().in("id", reqHit.map((r) => r.id)));
  if (toolHit.length) must(await db.from("tools").delete().in("id", toolHit.map((t) => t.id)));
  if (vendorHit.length) must(await db.from("vendors").delete().in("id", [...vendorIds]));

  const stillKnown = (await knownDomains()).has(domain);
  console.log(stillKnown ? `\n⚠ ${domain} is still known somewhere. The search will skip it.` : `\n✓ Done. A new search will show ${domain} as new again.`);
  if (stillKnown) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

export {};
