// Remove an entry from Owner asks by its exact text (capital letters and extra spaces don't matter),
// so typing the same words in the owner flow adds it again. (The app skips an exact repeat typed
// within a day, so the old entry has to go first.)
//   npm run clear-owner-ask -- "Translate job instruction(s) and safety notes into Spanish for my crew"          # show matches
//   npm run clear-owner-ask -- "Translate job instruction(s) and safety notes into Spanish for my crew" --yes    # remove them
try {
  process.loadEnvFile(".env.local");
} catch {
  /* env may already be set */
}

async function main() {
  const { adminClient } = await import("@/lib/supabase");
  const args = process.argv.slice(2);
  const yes = args.includes("--yes");
  const raw = args.filter((a) => !a.startsWith("--")).join(" ");
  // the same clean-up the app does when it saves an ask
  const text = raw.trim().replace(/\s+/g, " ").slice(0, 300);
  if (text.length < 2) {
    console.error('Which ask? Give its text in quotes: npm run clear-owner-ask -- "the exact words" [--yes]');
    process.exit(1);
  }
  const db = adminClient();
  // exact match, ignoring capitals: escape the characters ilike treats as wildcards
  const pattern = text.replace(/[\\%_]/g, (c) => "\\" + c);
  const { data, error } = await db.from("unmet_needs").select("id, kind, text, status, created_at").ilike("text", pattern).order("created_at");
  if (error) throw new Error(error.message);

  console.log(`Owner asks matching "${text}":`);
  if (!data.length) {
    console.log("  none. Typing it in the owner flow will add it.");
    return;
  }
  for (const n of data) console.log(`  ${n.created_at.slice(0, 16)} · ${n.kind} · ${n.status} · "${n.text}"`);
  if (!yes) {
    console.log("\nNothing changed. Run again with --yes to remove them.");
    return;
  }
  const { error: delErr } = await db.from("unmet_needs").delete().in("id", data.map((n) => n.id));
  if (delErr) throw new Error(delErr.message);
  console.log(`\n✓ Removed ${data.length}. Typing it in the owner flow will add it again.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

export {};
