// Find new tools and queue them for admin review.
//   npm run discover -- --limit 3                 # first 3 queries from config/discovery.json
//   npm run discover -- --offset 3 --limit 3      # next 3
//   npm run discover -- --q "AI review replies for barbershops"   # one custom search
//   npm run discover -- --limit 3 --dry-run       # search only: show candidates, don't extract or save
try {
  process.loadEnvFile(".env.local");
} catch {
  /* env may already be set */
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const { runDiscovery, configuredQueries } = await import("@/lib/discover");
  const custom = arg("q");
  const queries = custom
    ? [{ category: "custom", business_type: "custom", q: custom }]
    : configuredQueries(Number(arg("offset") ?? 0), Number(arg("limit") ?? 3));
  const dryRun = process.argv.includes("--dry-run");

  const events = await runDiscovery(queries, {
    dryRun,
    log: (e) => {
      if (typeof e === "string") console.log(e);
      else console.log(`  [${e.outcome}] ${e.name}: ${e.url}${e.detail ? `\n      ${e.detail}` : ""}`);
    },
  });

  const count = (o: string) => events.filter((e) => e.outcome === o).length;
  console.log(
    `\nDone. queued ${count("queued")} · already known ${count("known")} · not in search results ${count("not_in_results")} · ` +
      `not a vendor ${count("not_a_vendor")} · site failed ${count("site_failed")}${dryRun ? ` · dry run ${count("dry_run")}` : ""}`,
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});

export {}; // treat this file as a module
