// The re-check job: re-read tools' own websites; unchanged tools get today's date, changes go to Requests.
//   npm run refresh                 # tools not checked in 90 days (config/discovery.json), up to 5
//   npm run refresh -- --limit 20
//   npm run refresh -- --id jobber  # one tool, now
//   npm run refresh -- --force      # demo: re-check the oldest tools even if none are due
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
  const { runRefreshJob } = await import("@/lib/refresh");
  const id = arg("id");
  const results = await runRefreshJob({ limit: Number(arg("limit") ?? 5), ids: id ? [id] : undefined, force: process.argv.includes("--force") });
  if (!results.length) console.log("Nothing is due for a re-check.");
  for (const r of results) {
    console.log(`[${r.status}] ${r.tool_id}: ${r.message}`);
    if (r.status === "queued") for (const d of r.diff) console.log(`     ${d.field}: ${JSON.stringify(d.from)} → ${JSON.stringify(d.to)}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});

export {};
