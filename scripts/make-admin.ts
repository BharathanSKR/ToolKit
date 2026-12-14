// Make an account an admin (the only way to become one).
//   npm run make-admin -- you@example.com                    # existing account
//   npm run make-admin -- you@example.com --password 'xyz'   # create the account too (email pre-confirmed)
//   npm run make-admin -- judges@example.com --password 'xyz' --reviewer   # shared judges' admin: no demo reset buttons
try {
  process.loadEnvFile(".env.local");
} catch {
  /* env may already be set */
}

async function main() {
  const args = process.argv.slice(2);
  const email = args.find((a) => a.includes("@"))?.toLowerCase();
  const pwIdx = args.indexOf("--password");
  const password = pwIdx > -1 ? args[pwIdx + 1] : undefined;
  if (!email) throw new Error("usage: npm run make-admin -- <email> [--password <password>]");

  const { adminClient } = await import("@/lib/supabase");
  const { setRole } = await import("@/lib/auth");
  const db = adminClient();

  let userId: string | undefined;
  for (let page = 1; !userId; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (data.users.length < 1000) break;
  }

  if (!userId) {
    if (!password) throw new Error(`No account for ${email}. Add --password to create one.`);
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw new Error(error.message);
    userId = data.user.id;
    console.log(`Created account ${email}`);
  }

  await setRole(userId, "admin");
  const reviewer = args.includes("--reviewer");
  const { error: mErr } = await db.auth.admin.updateUserById(userId, { app_metadata: { reviewer } });
  if (mErr) throw new Error(mErr.message);
  console.log(`${email} is now ${reviewer ? "a shared judges' admin (no demo reset buttons)" : "a full admin"}.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});

export {};
