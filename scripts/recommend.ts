// Print recommendations for the interview-based test profiles (config/test_profiles.json).
//   npm run recommend                       # all profiles
//   npm run recommend -- --profile rj-bentleys
//   npm run recommend -- --profile hvac-demo --json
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
  const profiles = (await import("@/config/test_profiles.json")).default;
  const { loadCatalog, recommendFrom } = await import("@/lib/recommend");
  const { tools, connections } = await loadCatalog();
  const only = arg("profile");
  const chosen = only ? profiles.filter((p) => p.id === only) : profiles;
  if (!chosen.length) throw new Error(`No profile "${only}". Options: ${profiles.map((p) => p.id).join(", ")}`);

  for (const tp of chosen) {
    const rec = recommendFrom(tools, connections, tp.profile as never, { using: [], stopped: [], shortlist: [] });
    if (process.argv.includes("--json")) {
      console.log(JSON.stringify(rec, null, 2));
      continue;
    }
    const p = tp.profile;
    console.log(`\n${"=".repeat(78)}\n${tp.name}\n  ${p.business_type} · team ${p.team_size} · budget ${p.budget} · setup by ${p.setup_by} · uses ${p.software.join(", ")}`);
    for (const pr of rec.problems) {
      console.log(`\n  ▸ ${pr.label}  (${pr.considered} eligible)`);
      if (pr.none_found_reason) console.log(`      ${pr.none_found_reason}`);
      for (const c of pr.picks) {
        const price = c.price_monthly_min_usd === null ? "price ?" : `$${c.price_monthly_min_usd}/mo`;
        console.log(`    ${String(c.score).padStart(3)}  ${c.name}  [${price} · trust ${c.trust.score}${c.trust.unverified ? " · UNVERIFIED" : ""}]${c.badges.length ? `  «${c.badges.join(" · ")}»` : ""}`);
        const parts = Object.entries(c.parts).filter(([, v]) => v !== null).map(([k, v]) => `${k} ${v}`).join(", ");
        console.log(`         parts: ${parts}`);
        for (const r of c.reasons) console.log(`         ${r}`);
      }
    }
    const s = rec.stack;
    console.log(`\n  ★ Stack (score ${s.score}): $${s.total_monthly}/mo + $${s.total_setup} setup · ~${s.total_minutes} min to set up`);
    for (const st of s.steps) console.log(`    ${st.order}. ${st.tool.name}: covers ${st.covers_labels.join("; ")}\n       ${st.reason}`);
    for (const c of s.connections) console.log(`    ↔ ${c.text}${c.needed ? `  [needed: ${c.why}]` : ""}`);
    for (const w of s.warnings) console.log(`    ⚠ ${w}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});

export {};
