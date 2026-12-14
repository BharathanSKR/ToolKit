// Try the extractor on one vendor URL.
//   npm run extract -- https://heyrosie.com          # print the draft and the checker's notes
//   npm run extract -- https://heyrosie.com --save   # also queue it in tool_submissions (origin admin_url)
try {
  process.loadEnvFile(".env.local");
} catch {
  /* env may already be set */
}

async function main() {
  const args = process.argv.slice(2);
  const url = args.find((a) => !a.startsWith("--"));
  if (!url) throw new Error("usage: npm run extract -- <url> [--save]");

  const { extractTool } = await import("@/lib/extract");
  const t0 = Date.now();
  const res = await extractTool(url);
  console.log(`\n${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (!res.ok) {
    console.log(`FAILED: ${res.error}`);
    process.exitCode = 1;
    return;
  }
  console.log(`model: ${res.model}\npages read:\n  ${res.pages.join("\n  ")}\n`);
  console.log(JSON.stringify(res.draft, null, 2));
  console.log(`\nchecker notes (${res.notes.length}):`);
  for (const n of res.notes) console.log(`  - ${n}`);

  if (args.includes("--save")) {
    const { createRequest } = await import("@/lib/requests");
    const id = await createRequest({
      type: "add_tool", origin: "admin_url", sourceUrl: url, payload: res.draft, candidateName: res.draft.name, notes: res.notes,
    });
    console.log(`\nQueued for review: review_requests ${id}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});

export {}; // treat this file as a module
