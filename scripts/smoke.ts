// End-to-end smoke check of the three roles through the real API.
// Needs the dev server running (npm run dev). Creates temporary accounts and removes them after.
//   npm run smoke                 # against http://localhost:3000
//   npm run smoke -- https://your-app.vercel.app
import { createClient } from "@supabase/supabase-js";

try {
  process.loadEnvFile(".env.local");
} catch {
  /* env may already be set */
}

const BASE = process.argv.slice(2).find((a) => a.startsWith("http")) ?? "http://localhost:3000";
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

let passed = 0;
let failed = 0;
function check(label: string, ok: boolean, detail?: unknown) {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "  ✓" : "  ✗"} ${label}${!ok && detail !== undefined ? `\n      ${JSON.stringify(detail).slice(0, 400)}` : ""}`);
}

async function api(token: string | null, method: string, path: string, body?: unknown) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, body: json as Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
}

const client = () => createClient(URL_, ANON, { auth: { persistSession: false } });

async function main() {
  const { adminClient } = await import("@/lib/supabase");
  const { setRole } = await import("@/lib/auth");
  const svc = adminClient();
  const stamp = Date.now();
  const tempUsers: string[] = [];

  async function tempUser(kind: string) {
    const email = `smoke-${kind}-${stamp}@example.com`;
    const password = `Smoke-${stamp}-pw!`;
    const { data, error } = await svc.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw new Error(`create ${kind}: ${error.message}`);
    tempUsers.push(data.user.id);
    const c = client();
    const s = await c.auth.signInWithPassword({ email, password });
    if (s.error) throw new Error(`sign in ${kind}: ${s.error.message}`);
    return { id: data.user.id, email, token: s.data.session!.access_token };
  }

  try {
    console.log(`\nSmoke test against ${BASE}\n`);
    const { count: toolCount } = await svc.from("tools").select("id", { count: "exact", head: true });
    if (!toolCount) {
      console.log("The catalog is empty: load the tools first (npm run import, or Admin → Demo → Load our tools).");
      process.exitCode = 1;
      return;
    }

    // ---------- not signed in ----------
    console.log("Guards");
    check("admin route rejects anonymous visitors", (await api(null, "GET", "/api/admin/requests")).status === 401);

    // ---------- business owner (anonymous account) ----------
    console.log("Business owner");
    const anon = client();
    const a = await anon.auth.signInAnonymously();
    check("anonymous sign-in works (enable it in Supabase if this fails)", !a.error, a.error?.message);
    if (a.error) return;
    const bizToken = a.data.session!.access_token;
    tempUsers.push(a.data.user!.id);

    let r = await api(bizToken, "PUT", "/api/me/business", {
      name: "Smoke Test HVAC", business_type: "home_services", team_size: "2_5", budget: "50_150",
      software: ["quickbooks", "google_calendar"], problems: ["missed_calls", "quotes_estimates"],
      problem_text: "I miss calls when I'm on a roof",
    });
    check("save business profile", r.status === 200 && r.body.business?.business_type === "home_services", r.body);
    r = await api(bizToken, "PUT", "/api/me/business", { software: ["quickbooks", "made_up_software"] });
    check("rejects software that isn't in our list", r.status === 400, r.body);
    r = await api(bizToken, "POST", "/api/me/tools", { tool_id: "jobber", list: "shortlist" });
    check("shortlist a tool", r.status === 200 && r.body.tools?.[0]?.list === "shortlist", r.body);
    r = await api(bizToken, "POST", "/api/me/tools", { tool_id: "jobber", list: "using" });
    check("mark it as using", r.status === 200 && r.body.tools?.[0]?.list === "using", r.body);
    await api(bizToken, "POST", "/api/me/events", { tool_id: "rosie-ai-receptionist", event: "clicked_try" });
    r = await api(bizToken, "GET", "/api/me");
    check("history has all 3 events", r.body.history?.length === 3, r.body.history);
    check("business owner can't reach admin routes", (await api(bizToken, "GET", "/api/admin/requests")).status === 403);

    r = await api(null, "POST", "/api/recommend", {
      profile: { business_type: "home_services", budget: "150_500", software: ["quickbooks"], problems: ["quotes_estimates"] },
    });
    check("recommendations work without signing in", r.status === 200 && r.body.problems?.[0]?.picks?.length > 0 && r.body.stack?.steps?.length > 0, r.body);
    r = await api(bizToken, "POST", "/api/recommend", {});
    check("recommendations for my saved business skip tools I already use", r.status === 200 &&
      r.body.problems?.find((p: { category: string }) => p.category === "quotes_estimates")?.already_using?.[0]?.id === "jobber", r.body);
    r = await api(null, "POST", "/api/classify", { text: "I miss calls on jobs and we use QuickBooks" });
    check("classify free text", r.status === 200 && r.body.problems?.includes("missed_calls") && r.body.software?.includes("quickbooks"), r.body);

    // ---------- vendor ----------
    console.log("Vendor");
    const vendor = await tempUser("vendor");
    r = await api(vendor.token, "POST", "/api/vendor/register", {
      name: "NiceJob", website_url: "https://get.nicejob.com", hq_country: null, founded_year: null, verification_source_url: null,
    });
    check("registering an existing company says it's already listed", r.body.status === "exists" && r.body.can_claim === true, r.body);
    const nicejobVendorId = r.body.vendor?.id;
    r = await api(vendor.token, "POST", "/api/vendor/claim", {
      vendor_id: nicejobVendorId, contact_name: "Sam Smoke", job_title: "Owner", work_email: vendor.email,
    });
    check("claim is submitted with a 'get back to you' message", r.body.status === "submitted" && /get back/.test(r.body.message), r.body);
    r = await api(vendor.token, "POST", "/api/vendor/claim", { vendor_id: nicejobVendorId, contact_name: "Sam Smoke", work_email: vendor.email });
    check("duplicate claim isn't queued twice", r.body.status === "pending", r.body);
    r = await api(vendor.token, "PUT", "/api/vendor/tools/nicejob", { commitment_terms: "x" });
    check("vendor can't edit tools before the claim is approved", r.status === 403, r.body);

    // ---------- admin ----------
    console.log("Admin");
    const admin = await tempUser("admin");
    await setRole(admin.id, "admin");
    r = await api(admin.token, "GET", "/api/admin/requests?type=claim_vendor");
    const claim = (r.body.requests ?? []).find((q: { submitted_by: string }) => q.submitted_by === vendor.id);
    check("claim shows up in the admin queue", !!claim, r.body.counts);
    r = await api(admin.token, "POST", `/api/admin/requests/${claim?.id}`, { action: "approve", note: "smoke" });
    check("approve the claim", r.body.status === "approved", r.body);
    r = await api(vendor.token, "GET", "/api/vendor");
    check("vendor now manages NiceJob and sees its tool", r.body.vendor?.id === nicejobVendorId && r.body.tools?.some((t: { id: string }) => t.id === "nicejob"), r.body.vendor);

    // vendor edits own tool -> request -> admin approves
    const before = ((await svc.from("tools").select("details->>commitment_terms").eq("id", "nicejob").single()).data as Record<string, string>).commitment_terms;
    r = await api(vendor.token, "PUT", "/api/vendor/tools/nicejob", { commitment_terms: `Smoke terms ${stamp}` });
    check("vendor edit becomes a request with a diff", r.body.status === "submitted" && r.body.diff?.[0]?.field === "commitment_terms", r.body);
    const editId = r.body.request_id;
    r = await api(null, "GET", "/api/health");
    let tool = (await svc.from("tools").select("details->>commitment_terms").eq("id", "nicejob").single()).data as Record<string, string>;
    check("tool is unchanged until approved", tool.commitment_terms === before, { before, now: tool.commitment_terms });
    r = await api(admin.token, "POST", `/api/admin/requests/${editId}`, { action: "approve" });
    tool = (await svc.from("tools").select("details->>commitment_terms").eq("id", "nicejob").single()).data as Record<string, string>;
    check("after approval the tool is updated", tool.commitment_terms === `Smoke terms ${stamp}`, r.body);
    r = await api(vendor.token, "PUT", "/api/vendor/tools/jobber", { commitment_terms: "x" });
    check("vendor can't edit another company's tool", r.status === 403, r.body);

    // the lists the admin console loads
    r = await api(admin.token, "GET", "/api/admin/vendors");
    check("admin console: vendors list", r.status === 200 && r.body.vendors?.length > 0, r.body);
    r = await api(admin.token, "GET", "/api/admin/tools");
    check("admin console: tools list", r.status === 200 && r.body.tools?.length > 0, r.body);
    r = await api(admin.token, "GET", "/api/admin/needs");
    check("admin console: owner asks", r.status === 200 && Array.isArray(r.body.needs), r.body);
    r = await api(null, "POST", "/api/needs", { kind: "problem", text: `smoke need ${stamp}` });
    check("owners can log a need in their own words", r.status === 200, r.body);
    await svc.from("unmet_needs").delete().like("text", "smoke need %");
    // admin creates, edits and deletes a vendor + tool
    r = await api(admin.token, "POST", "/api/admin/vendors", { name: `Smoke Vendor ${stamp}`, website_url: "https://example.com", hq_country: null, founded_year: null, verification_source_url: null });
    const vid = r.body.vendor?.id;
    check("admin adds a vendor", r.status === 200 && !!vid, r.body);
    r = await api(admin.token, "POST", "/api/admin/tools", {
      id: `smoke-tool-${stamp}`, name: `Smoke Tool ${stamp}`, one_line_description: "Test tool.",
      vendor: { name: `Smoke Vendor ${stamp}`, website_url: "https://example.com", hq_country: null, founded_year: null, verification_source_url: null },
      website_url: null, business_types: ["all"], problem_categories: ["missed_calls"], integrations: [], tool_kind: "standalone", host_platform: null,
      marketplace_listing_url: null, data_access: ["unknown"], pricing_model: "unknown", price_monthly_min_usd: null, price_monthly_max_usd: null,
      setup_cost_usd: null, free_trial: "unknown", pricing_source_url: null, pricing_plans: [], setup_difficulty: "easy", setup_minutes: null,
      setup_steps: [], prerequisites: [], setup_guide_url: null, trial_or_signup_url: null, demo_booking_url: null, commitment_terms: null,
      privacy_policy_url: null, trains_on_customer_data: "unknown", security_certification: "unknown", support_channels: [],
      review_rating: null, review_count: null, review_source_url: null, languages: ["en"], notes: null,
    });
    check("admin adds a tool under it", r.status === 200 && r.body.tool?.vendor_id === vid, r.body);
    r = await api(admin.token, "PUT", `/api/admin/tools/smoke-tool-${stamp}`, { price_monthly_min_usd: 19 });
    check("admin edits the tool", r.status === 200 && r.body.tool?.price_monthly_min_usd === 19, r.body);
    r = await api(admin.token, "DELETE", `/api/admin/vendors/${vid}`);
    const gone = await svc.from("tools").select("id").eq("id", `smoke-tool-${stamp}`);
    check("deleting the vendor removes its tools", r.status === 200 && gone.data?.length === 0, r.body);

    // tool page, help form, demo controls, resync permissions
    const page = await fetch(`${BASE}/tool/jobber`);
    check("tool page opens (the 'view' link)", page.status === 200 && (await page.text()).includes("How to get started"));
    r = await api(null, "POST", "/api/help-request", { tool_ids: ["jobber"], contact_name: "Smoke Test", contact_method: `smoke-${stamp}@example.com` });
    check("'Get help setting it up' form saves", r.status === 200, r.body);
    await svc.from("help_requests").delete().eq("contact_method", `smoke-${stamp}@example.com`);
    r = await api(admin.token, "GET", "/api/admin/demo");
    check("demo panel stats", r.status === 200 && typeof r.body.tools === "number", r.body);
    r = await api(admin.token, "POST", "/api/admin/demo", { action: "seed" });
    check("demo: load our tools from tools.csv", r.status === 200 && /Loaded \d+ tools/.test(r.body.message), r.body);
    r = await api(admin.token, "POST", "/api/admin/demo", { action: "wipe", confirm: "nope" });
    check("demo: clear-all refuses without typing DELETE", r.status === 400, r.body);
    r = await api(vendor.token, "POST", "/api/tools/jobber/resync");
    check("vendor can't resync another company's tool", r.status === 403, r.body);

    // search for new tools: lists candidates only, admin adds one at a time
    r = await api(admin.token, "POST", "/api/admin/discover", { q: "" });
    check("empty search is refused", r.status === 400, r.body);
    const reqsBefore = (await svc.from("review_requests").select("id", { count: "exact", head: true })).count ?? 0;
    const t0 = Date.now();
    r = await api(admin.token, "POST", "/api/admin/discover", { q: "AI appointment reminders for dog grooming salons" });
    const secs = Math.round((Date.now() - t0) / 1000);
    const reqsAfter = (await svc.from("review_requests").select("id", { count: "exact", head: true })).count ?? 0;
    check(`search returns a list quickly (${secs}s) and adds nothing by itself`, r.status === 200 && Array.isArray(r.body.events) && secs < 45 && reqsAfter === reqsBefore, { secs, n: r.body.events?.length });
    const cand = (r.body.events ?? []).find((e: { outcome: string }) => e.outcome === "dry_run");
    if (cand) {
      r = await api(admin.token, "POST", "/api/admin/discover/add", { name: cand.name, url: cand.url, why: cand.why, query: "smoke", source: cand.source });
      const ok = r.status === 200 && r.body.status === "queued";
      check("'Add to Requests' queues exactly that one tool", ok || r.status === 422, r.body);
      if (ok) await svc.from("review_requests").delete().eq("id", r.body.request_id);
    }

    // admin CRUD on businesses
    r = await api(admin.token, "GET", "/api/admin/businesses");
    check("admin can list businesses", (r.body.businesses ?? []).some((b: { name: string }) => b.name === "Smoke Test HVAC"));
  } finally {
    // ---------- clean up ----------
    if (tempUsers.length) {
      await svc.from("review_requests").delete().in("submitted_by", tempUsers);
      await svc.from("businesses").delete().in("owner_user_id", tempUsers);
      for (const id of tempUsers) await svc.auth.admin.deleteUser(id);
    }
    console.log(`\n${passed} passed, ${failed} failed. Temporary accounts removed.`);
    console.log("Run `npm run import` to restore any CSV tool the test edited (NiceJob).");
    if (failed) process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
