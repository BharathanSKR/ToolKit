// Pick the "might also help" cutoff: run sentences that SHOULD find a tool and ones that should NOT
// against the live catalog, print the closest tools and their similarity, and what the AI check keeps.
//   npm run calibrate-matching            (about a tenth of a cent of AI credit)
try {
  process.loadEnvFile(".env.local");
} catch {
  /* env may already be set */
}

const SHOULD = [
  "I keep forgetting to text customers back after they call",
  "people ask the same thing about our hours and parking on Facebook",
  "I want more five star ratings on Google",
  "Analyze online reviews", // real owner ask
  "I never know what to post or what deals to run", // real owner ask
  "I want to send a coupon to regulars who haven't come in for a while",
  "chasing people to pay their bills takes forever",
  "my techs show up without knowing the job details",
  "figuring out which menu items actually make money",
  "writing up a price for each job takes me an hour",
];
const SHOULD_NOT = [
  "keeping track of our liquor licenses and health inspections",
  "don't have time to clean the floors", // real owner ask
  "my delivery van keeps breaking down",
  "the ice machine leaks every week",
  "my landlord keeps raising the rent",
  "finding a good accountant to do my taxes",
];
const UNCLEAR = ["I need a tool for market research"]; // real owner ask

async function main() {
  const { loadCatalog } = await import("@/lib/recommend");
  const { similarities, confirmMatches } = await import("@/lib/ownWords");
  const matching = (await import("@/config/matching.json")).default;
  const { tools } = await loadCatalog();
  const profile = { business_type: null, software: [], problems: [] };
  const lists = { using: [], stopped: [], shortlist: [] };
  const best: Record<string, number[]> = { should: [], should_not: [], unclear: [] };

  for (const [group, sentences] of [["should", SHOULD], ["should_not", SHOULD_NOT], ["unclear", UNCLEAR]] as const) {
    console.log(`\n=== ${group === "should" ? "SHOULD find a tool" : group === "should_not" ? "should NOT find a tool" : "unclear"} ===`);
    for (const s of sentences) {
      const r = await similarities(s, tools, profile, lists);
      best[group].push(r[0]?.similarity ?? 0);
      const top = r.slice(0, 3);
      // run the AI check on the top 3 regardless of cutoff, to see what it would keep
      const ok = await confirmMatches(s, top.map((x) => x.tool));
      console.log(`\n"${s}"`);
      for (const x of top) {
        const kept = ok.get(x.tool.id);
        console.log(`   ${x.similarity.toFixed(3)}  ${x.tool.name.padEnd(32)} ${kept ? `AI: yes. ${kept.why}` : "AI: no"}`);
      }
    }
  }
  const fmt = (a: number[]) => a.map((v) => v.toFixed(2)).join(" ");
  console.log(`\nBest score per sentence\n  should:     ${fmt(best.should)}\n  should not: ${fmt(best.should_not)}\n  unclear:    ${fmt(best.unclear)}`);
  console.log(`  lowest "should" best: ${Math.min(...best.should).toFixed(3)} · highest "should not" best: ${Math.max(...best.should_not).toFixed(3)} · current cutoff: ${matching.cutoff}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

export {};
