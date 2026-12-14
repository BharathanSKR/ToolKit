// Try the classifier.   npm run classify -- "I miss calls when I'm on a roof and I use QuickBooks"
//                       npm run classify -- --keywords "..."   (fallback only, no AI)
try {
  process.loadEnvFile(".env.local");
} catch {
  /* env may already be set */
}

async function main() {
  const args = process.argv.slice(2);
  const text = args.filter((a) => !a.startsWith("--")).join(" ");
  const { classify, classifyByKeywords } = await import("@/lib/classify");
  const t0 = Date.now();
  const res = args.includes("--keywords") ? classifyByKeywords(text) : await classify(text);
  console.log(JSON.stringify(res, null, 2), `\n${Date.now() - t0}ms`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});

export {};
