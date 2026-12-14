# CLAUDE.md: AI Tool Finder for Small Businesses

> **This file is a living scaffold.** Decisions made while building override it, and we update it as we go. The current data model and API surface are in **`SCHEMA.md`**; data-entry rules are in **`starter_docs/DATA_GUIDE.md`**; the original pitch notes are in `starter_docs/hackathon-approach.md`.

## Decisions so far (override anything below)

- **Accounts and roles:** Supabase Auth with three roles: `business` (anonymous account created automatically, can add an email later), `vendor` (email + password), and `admin` (email + password, granted with `npm run make-admin`). The shared admin passcode is gone.
- **Business profiles live on the server** (`businesses`), with a shortlist / using / stopped list per tool and an append-only history (`business_tool_events`). Tools an owner is *using* count as software they have when recommending the next tool.
- **One review queue** (`review_requests`) for everything an admin approves: `add_tool`, `update_tool`, `claim_vendor`, `add_vendor`, `update_vendor`. Sources: admin paste-a-link, the automatic discovery search, the refresh job, and vendors. **Nothing a vendor or the AI submits goes public without admin approval.**
- **Vendors** can register their company, or claim an existing one (form → "we'll get back to you" → admin approves). Vendors propose tool and company edits; admins approve. Claims are checked by work-email domain; no tax documents in the MVP.
- **Discovery** (`npm run discover`, admin button, monthly cron later) finds new tools via OpenRouter web search; every candidate must come from a real search result, is de-duplicated by domain, pre-filled by the extractor, and queued as `pending`.
- **Refresh** (to build): re-check each tool's own pages every 90 days (`config/discovery.json`); unchanged tools get a new verified date, changes are queued as `update_tool` with a diff. The "price may be out of date" warning shows only when a refresh couldn't confirm the price.
- **Which tools work together:** best first: direct connection → shared hub (both sync with the same software) → connector service (Zapier/Make) → needs a developer (API/MCP) → copy by hand. Stored as `tools.integrations`, `details.connects_via`, and `tool_connections`.
- **Model:** `anthropic/claude-haiku-5.5` by default (via `LLM_MODEL`).
- **Problem categories:** added `sales_insights` and `website`; software list added `jobber`.
- **Recommendations (replaces the "Recommendation ranking" section below):** deterministic, every point has a reason. `lib/rank.ts` → filters (problem, business type, add-ons only for software they own, skip tools they stopped/use) → 6 parts with weights in `config/ranking_weights.json`: works with what you have 25, trust 25, fits your business 15, cost 15, easy to start 10 (adjusted by **who sets it up**: me / my team / I'd like help), low risk to try 10, results from similar businesses 0 (reserved) → rules (built-in first, "Best match" / "Lowest cost" labels, a decent cheaper option guaranteed a slot, limited-info flag) → ✓/~/⚠ reason lines.
- **Stack (`lib/stack.ts`):** tries combinations of the top candidates and picks the best *set* (one tool covering several problems beats several tools); penalizes extra tools, going over budget in total, and pairs that need to share information (`config/data_flows.json`) but can't. Built-in features are always step 1. Setup reasons come from the data flows ("Do this first: your answering service puts jobs on your schedule").
- **Trust score** also tracks which parts were actually researched (`checked`), so the page can say "we haven't checked this yet" instead of implying something is missing.
- **Reviews count only from independent sites** (G2, Capterra, app stores, Google). A rating on the vendor's own site, or one with no source or no review count, is shown but left out of the trust score.
- **Compare** (`/compare?ids=`, up to 3): opened from a task on results ("Compare these N side by side") or a task group on My tools. "✓ best" marks only appear when values differ and are known.
- **Scheduled jobs** (refresh + discovery) are built as Vercel crons but **off** until `CRON_ENABLED=true` and `CRON_SECRET` are set. The admin demo panel shows the OpenRouter credit left.
- **Judges' account:** a shared admin with `app_metadata.reviewer = true` (`npm run make-admin -- <email> --password <pw> --reviewer`). It is a full admin except for the two demo reset buttons (Clear all tools & companies, Clear owner & vendor accounts): `assertCanReset` in `lib/auth.ts` blocks them on the server and they're hidden in Demo controls. Deleting single items is allowed; Load our tools restores the catalog. The password is shared only in the submission document, never in the repo.
- **Own-words matching (`lib/ownWords.ts`, `lib/embed.ts`):** when an owner's problem fits none of our categories, we embed their words (OpenRouter `openai/text-embedding-3-small`, fractions of a cent) and compare them with every tool they could use. Tools above `config/matching.json` `cutoff` (0.33, set with `npm run calibrate-matching`: wrong matches scored at most 0.285, real ones 0.34+) go to an AI check that must quote the part of the tool's description that fits; anything unconfirmed is dropped. Shown under their problem, labeled "matched from your words". Tool vectors are cached in memory by text. Any failure means no suggestions. Normal results are still rule-based.
- **"Something else" businesses** get mapped to the closest business type by the AI (`closestBusinessType`, from our list only, strict; null if nothing is close). A mapped type is a close match, not exact: fit 80 instead of 100 (`ranking_weights.json` `fit.closest`) with the reason "Made for X, the closest match to “…”". Results say so and offer "Show tools for any business instead". A guessed type = a real `business_type` plus a `business_description`.
- **What a search remembers (business type, software, budget):** an *invisible* account takes the latest search's business type and software, saved as soon as the search runs (and on any save). A *real* account is prefilled from its own business type and software; the wizard can pick a different type "for this search", but searches and saves never change the account (only the business card on My tools does). Budget belongs to the search (and saved plans), never the business. Rule lives in `businessFields` (lib/myTools.tsx) and `answersFrom` (lib/plans.ts).
- **Pages added:** `/stack` (step-by-step plan), `/help` (free help), `/how-we-check`.
- **Test profiles** for the five interviewed businesses live in `config/test_profiles.json`; `npm run recommend` prints their full results.

## What we're building

A website where a non-technical small business owner (HVAC tech, barber, café, farm) describes their business and problems in plain language and gets AI tools that are **vetted, priced, compatible with software they already use, and explained well enough to adopt**. Think "Angie's List for AI tools", with three differences:

1. Tools are **discovered** by the platform through a growing database fed by a review pipeline, not a static list.
2. Ratings go **beyond reviews**: a transparent trust score covering vendor legitimacy, data privacy, pricing transparency and support.
3. Owners often need **several tools that work together**, so we recommend stacks, not just single tools.

This is a 48-hour hackathon prototype (AI for Small Business Hack-a-thon, UMD Smith School). It must be real working code with a public link. Judges first watch a 10-minute video, then click the link.

## Primary user

A 55-year-old owner of a 5-person HVAC company, on a phone, at 9pm after work. Not tech-savvy, short on time, wary of scams. Every design decision is judged against this person.

## Hard rules

- **The AI never invents tools.** Language models only (a) classify free text into our fixed problem categories, (b) write a short "why this fits you" sentence using only database fields, and (c) extract fields from a vendor page in the add-a-tool flow. All recommendations come from the database.
- **Every AI call has a non-AI fallback.** If the model call fails or returns invalid JSON, use keyword matching for classification and skip the explanation. The demo must never break because of a model call.
- **The OpenRouter key stays on the server.** All model calls go through API routes. Never expose it in client code.
- **Validate model output against our enums.** Discard any category, business type or integration value not in the reference lists.
- **Accounts are light.** Business owners never need a password: they get an anonymous account automatically. Vendors and admins sign in with email + password. Roles are enforced in server routes (`lib/auth.ts`). Any `localStorage` use is wrapped in try/catch.
- **Don't over-engineer.** No microservices, no queues, no Docker, no test suites beyond a smoke check. Don't add a dependency without saying why.
- **Unknown is a valid value.** Never fill in a missing field with a guess. Missing data lowers the trust score and is shown honestly.

## Stack

- Next.js (App Router, TypeScript), Tailwind CSS
- Supabase (Postgres + Auth). The public anon key reads published data (and a signed-in user's own rows) under row-level security. All writes go through server routes with the service-role key.
- Deploy on Vercel
- OpenRouter for model calls. Read the model name from the `LLM_MODEL` environment variable and default to a cheap, fast model.

### Environment variables

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENROUTER_API_KEY=
LLM_MODEL=
```

## UX principles (non-negotiable)

- Mobile-first. Base font 18px, tap targets at least 44px, WCAG AA contrast.
- One decision per screen. A visible "Back" on every step.
- Plain language at about an 8th-grade reading level. Banned words in the user interface: API, integration (say "works with"), LLM, model, agent, SaaS, workflow, platform, leverage.
- Every tool card answers three questions at a glance: **What does it do for me? What does it cost? Can I trust it?**
- Prices always show monthly cost plus setup cost. Never show "contact sales" without saying so plainly ("Price: you have to ask them").
- Trust is shown as a score plus a breakdown the owner can tap open. Unverified tools show a clear "Unverified: proceed with caution" badge. They are labeled, not hidden.

## Reference lists (enums)

These live in the database as reference tables, seeded from `config/*.json`. **New industries and categories are added as data, not code.**

**Business types:** `restaurant_cafe`, `salon_barber`, `home_services` (HVAC, plumbing, landscaping, cleaning), `retail_shop`, `farm_food_producer`, `all`

**Problem categories:**

| id | Owner-facing label |
|---|---|
| `missed_calls` | "I miss calls while I'm working" |
| `scheduling_booking` | "Booking appointments takes too long" |
| `reviews_reputation` | "I need more (or better) online reviews" |
| `social_media` | "I don't have time to post on social media" |
| `email_text_marketing` | "I want to bring customers back" |
| `bookkeeping_invoicing` | "Invoices and bookkeeping eat my evenings" |
| `quotes_estimates` | "Writing quotes and estimates is slow" |
| `customer_questions` | "I answer the same questions over and over" |
| `inventory_ordering` | "I run out of stock or over-order" |
| `staff_scheduling` | "Making the staff schedule is a headache" |
| `sales_insights` | "I don't know which items make me money" |

**Existing software (integrations):** `square`, `clover`, `toast`, `quickbooks`, `google_calendar`, `google_business_profile`, `gmail`, `outlook`, `facebook`, `instagram`, `shopify`, `excel_sheets`, `jobber`, `paper_none`

**Tool kinds:**

| id | Meaning | Card badge |
|---|---|---|
| `standalone` | Its own product, account and bill | none |
| `marketplace_addon` | Third-party app installed from inside the owner's existing software (`host_platform`) | "Add-on for your Square" |
| `built_in_feature` | AI feature inside software the owner already pays for | "Already in your Square: just turn it on" |
| `general_assistant` | ChatGPT/Claude/Gemini, listed only for one specific job | "General AI assistant" |

`host_platform` uses the integrations enum. Badges that say "your X" appear only when the owner selected X in their profile; otherwise show "Add-on for Square" / "Built into Square".

**Data access values:** `customers`, `sales`, `payments`, `calendar`, `messages`, `inventory`, `employees`, `none`, `unknown`

## Data model

> **The current, authoritative schema is in `SCHEMA.md`** (kept up to date as we change things). The block below is the original design. Differences so far: setup steps are stored in `tools.details` instead of a `setup_steps` table; most tool fields live in a `tools.details` jsonb column; lists are text[] columns on `tools` instead of join tables; `tools.source` (`csv` | `admin`) was added.

```
vendors(id, name, website_url, hq_country, founded_year, verification_source_url)
tools(id, vendor_id, name, website_url, one_line_description,
      pricing_model, price_monthly_min_usd, price_monthly_max_usd, setup_cost_usd,
      free_trial, pricing_source_url, setup_difficulty, setup_minutes,
      privacy_policy_url, trains_on_customer_data, security_certification,
      support_channels text[], review_rating, review_count, review_source_url,
      languages text[], status, last_verified, verified_by, notes,
      trial_or_signup_url, demo_booking_url, commitment_terms,
      prerequisites text[], setup_guide_url,
      tool_kind, host_platform, marketplace_listing_url, data_access text[])
business_types(id, label)
problem_categories(id, label, keywords text[])
integrations(id, label)
tool_business_types(tool_id, business_type_id)
tool_problem_categories(tool_id, problem_category_id)
tool_integrations(tool_id, integration_id)
tool_submissions(id, source_url, extracted_json, status, submitted_at, reviewed_at)
outcome_checkins(id, tool_id, business_type_id, hours_saved_per_week, would_recommend, created_at)
setup_steps(id, tool_id, step_order, text, est_minutes)
help_requests(id, tool_ids text[], business_type_id, contact_name, contact_method, message, created_at)
```

- `setup_steps` is populated from the CSV's `setup_steps` column. Steps are separated by `|`; an optional `~N` suffix is the estimate in minutes (`Forward your business line ~10`).
- `help_requests` stores "Get help setting this up" submissions. It is write-only from the public site (insert through a server route) and readable only in `/admin`.

- `tools.status`: `published` | `pending` | `stale`. A tool is `stale` when `last_verified` is more than 90 days old. Stale tools still show, with a "price may be out of date" note.
- `outcome_checkins` is a stub in the MVP: create the table and show "Results from businesses like yours: coming soon" on tool pages. It is part of the 16-week plan.
- Seed data comes from `data/tools.csv`; see `starter_docs/DATA_GUIDE.md` for the columns. Multi-value cells are separated by `|`.

## Trust score

Weights live in `config/trust_weights.json`. The product owner tunes them without code changes. Each subscore is 0–100, and the final score is the weighted average, shown as 0–100.

| Component | Default weight | Rule |
|---|---|---|
| Vendor verified | 25 | +40 if a verification source URL exists; +40 if founded at least 2 years ago (+20 if under 2, 0 if unknown); +20 if headquarters country is known |
| Data & privacy | 25 | +40 if there's a privacy policy URL; trains on customer data: `no` +40, `opt_out` +25, `yes` or `unknown` 0; +20 for SOC 2 or ISO 27001 |
| Pricing transparency | 15 | 100 if prices are published with a source URL; 40 if quote-only; 0 if unknown |
| Support | 10 | phone +50, chat +30, email +20, capped at 100 |
| Reviews | 15 | (rating / 5 × 100) × min(1, log10(count + 1) / log10(151)): full credit at 150 reviews (`reviews_full_credit_at`). If there are no reviews, drop this component and re-normalize the other weights. |
| Works with common tools | 10 | min(100, 25 × number of supported integrations) |

**Tool-kind adjustments:**
- `marketplace_addon` with a `marketplace_listing_url`: +20 to the vendor subscore, capped at 100. Reason line: "Listed in the official Square app store: Square checked how it connects, not the company itself." The listing is a partial signal and must never be shown as full verification.
- `built_in_feature`: inherits the host vendor's trust data. Reason line: "Made by Square, which you already trust with your business."

**Unverified badge:** shown when the vendor subscore is under 50, or when there is no privacy policy URL.

The tool page shows each component with a one-line plain-English reason, such as "We couldn't find a privacy policy", plus the source links.

**What it can see:** every tool page shows `data_access` as plain words with icons ("This tool can see: your customer list, your sales"). `unknown` displays as "We couldn't confirm what this tool can see: ask before connecting." This section sits directly above the How to get started buttons.

## Recommendation ranking (deterministic)

Weights live in `config/ranking_weights.json`.

```
match = 0.35·fit + 0.35·trust + 0.15·budget + 0.15·ease
fit    = average(business_type_match, software_match)
         business_type_match: 100 if the tool lists the owner's type, 60 if "all", else excluded
         software_match: 100 if the tool works with any software the owner uses,
                         or is a built_in_feature / marketplace_addon whose host_platform the owner uses;
                         50 if the owner selected paper_none, else 30
         Add-ons and built-in features for software the owner doesn't use are excluded.
budget = 100 if price_monthly_min ≤ the top of the owner's budget bracket, else 0 (show an "Over budget" tag; don't hide it)
ease   = easy 100 | medium 60 | needs_help 30
```

Show the top 3 tools per selected problem. **Built-in first:** if a `built_in_feature` for the owner's existing software covers the problem, always show it in the top 3 and label it "Try this first: you already have it," even if another tool scores higher. It has no new bill, no new vendor and nothing to connect.

**Stack builder:** for each selected problem, take the top tool. When two candidates are within 10 points, prefer the one that shares integrations with the other chosen tools. Show the total monthly cost and total setup cost. Flag any tool that doesn't work with the owner's existing software: "You'll need to copy information between these by hand."

**Setup order:** the stack is shown as a numbered sequence, "Set these up in this order," because later tools depend on earlier ones. For example, the answering service needs a calendar to book into. The order comes from `config/setup_order.json`, a list of tiers by problem category, editable without code:

```
1. Foundations:        scheduling_booking, bookkeeping_invoicing, inventory_ordering, staff_scheduling
2. Customer contact:   missed_calls, customer_questions, quotes_estimates
3. Growth:             reviews_reputation, social_media, email_text_marketing, sales_insights
```

Within a tier, tools that other chosen tools connect to come first. Each step shows the tool, its setup time, and a one-line reason ("Do this first: your answering service books into this calendar"). Generate that line from the data, not the model.

## Adoption: "How to get started"

Every tool page has a **How to get started** section with three paths as large buttons. Hide any path the tool's data doesn't support.

1. **Try it.** The button depends on `tool_kind`:
   - `standalone` / `general_assistant`: opens `trial_or_signup_url` or `demo_booking_url` in a new tab.
   - `marketplace_addon`: "Install from your Square app store", opening `marketplace_listing_url`. Show the `data_access` list again right above this button: installing grants that access.
   - `built_in_feature`: "Turn it on in Square". No signup; opens the setup steps directly.

   Then, for every kind: Show `commitment_terms` directly above the button in plain text, such as "Free 14 days, no card needed". If the terms are unknown, say "We couldn't find the contract terms: ask before you sign up."
2. **Set it up yourself.** Expands to show:
   - "What you'll need first," from `prerequisites`
   - The numbered `setup_steps`, each with its time estimate, and a total time
   - A link to the vendor's official guide (`setup_guide_url`) for the detailed screens

   Never copy the vendor's screenshots or full guides. Vendors change their interfaces constantly, so we write the short version and link out for details.
3. **Get help setting it up.** Opens a short form (name, phone or email, best time to reach you, optional note) that saves to `help_requests`. Label it honestly: "We're building a network of trusted local helpers. Leave your details and we'll connect you." Also link to `/help` for free options available today.

Below the three paths, show the outcome check-in stub: "After 30 days we'll ask if it's saving you time. Your answer helps other businesses like yours."

## Pages

| Route | Purpose |
|---|---|
| `/` | One sentence of value, one "Get started" button, and a short "How we check tools" link |
| `/start` | 4 screens, problem first, fresh every visit (answers ride in the URL): 1. What's eating your time? (tap cards or type → `POST /api/classify`; unmatched words kept as the owner's own problem) → 2. software they use (skip) → 3. monthly budget (skip) → 4. business type, "Something else" asks for a description (skip) → `/results`. Team size and "who sets it up" were dropped. |
| `/problems` | Redirects to `/start` step 1 (old links). |
| `/results` | Recommendations grouped by problem: tool cards with the AI's "why this fits you" line; buttons for compare and see my stack |
| `/tool/[id]` | Full detail: trust breakdown, pricing with source, works-with list, and the **How to get started** section (Try it / Set it up yourself / Get help) |
| `/stack` | Recommended bundle as a numbered setup order, with total cost, total setup time and compatibility notes. Each step links to that tool's How to get started section. |
| `/compare?ids=` | Side-by-side table for up to 3 tools |
| `/help` | Free help: SBA, Maryland SBDC (Small Business Development Center), SCORE mentors, and a placeholder for vetted local implementers (marked "coming soon") |
| `/business` | Same as `/account`. Signed-in admins and vendors visiting `/account`, `/business` or `/vendor` are sent to their own area (`useHomeRedirect`). |
| `/account` | A business owner's saved profile, shortlist, tools they use, and history. Option to add an email to keep it. |
| `/vendor` | Vendor sign-up / sign-in → register company or claim an existing one → submit tools → propose edits; shows the status of their requests. |
| `/admin` | Admin sign-in → review queue (new tools from discovery / paste-a-link / vendors, tool updates, ownership claims) with an editable form, unknowns highlighted → Approve / Reject. Also: add/edit/remove tools, vendors and businesses; run discovery; help requests. |

## API routes

The full, current list is in `SCHEMA.md`. Still to build:

- ~~`POST /api/classify`~~ **Built:** returns problems + software + business type, keyword fallback.
- `POST /api/explain`: input: profile plus tool id. Output: one sentence of 25 words or fewer, generated **only** from that tool's database fields. Cache the result per (tool, business type) pair.
- `POST /api/extract`: fetch the URL on the server, strip it to readable text and truncate, then have the model fill the tool schema as JSON, including the get-started fields (signup, demo and guide URLs, commitment terms, prerequisites). Any field it can't find is `unknown`. **Built** as `lib/extract.ts` + `POST /api/admin/extract`; saves an `add_tool` request.
- `POST /api/help-request`: validate the input and insert into `help_requests`. Return a plain confirmation message.

## Scripts

- `npm run import`: `data/tools.csv` → database. Adds/updates by tool id; `--dry-run` checks only; `--prune` removes CSV tools deleted from the sheet. Prints rejected rows with reasons. Never touches tools managed in the app.
- `npm run extract -- <url> [--save]`: AI pre-fill of one vendor page.
- `npm run discover -- --limit N [--dry-run] [--q "..."]`: automatic discovery into the review queue.
- `npm run refresh [-- --id <tool> | --limit N | --force]`: the 90-day re-check job (also: Resync button on tool pages, and the admin demo panel).
- `npm run make-admin -- <email> [--password ...]`: grant the admin role.
- `npm run smoke`: end-to-end check of all three roles, recommendations and classification against the running app.
- `npm run check`: type check + lint + production build into `.next-check` (never touches a running `npm run dev`).
- `npm run merge-csv -- <file>`: merge a teammate's sheet into `data/tools.csv` (their row wins on overlap).
- `npm run classify -- "text"`: try the classifier (`--keywords` for the fallback only).
- `npm run recommend [-- --profile rj-bentleys]`: full results for the interviewed businesses.
- `npm run calibrate-matching`: score test sentences against the catalog to set the own-words matching cutoff.
- Staleness is computed on read (no mark-stale script); the refresh job will replace it.

## Out of scope for the MVP (say this in the video)

Payments, the implementer marketplace, vendor self-publishing without review, document-based vendor verification, crawling app marketplaces directly (we use web search), collecting real outcome check-ins, and multi-language support beyond an optional Spanish toggle. All of these are in the 16-week plan.

## How to work in this repo

- Plan before each slice and wait for approval. Keep slices small and vertical.
- After each slice: run it, make a conventional commit, deploy.
- Build order (✓ = done):
  1. ✓ Next.js skeleton + Supabase schema + deploy to Vercel
  2. ✓ CSV import script + reference-table seeds
  2b. ✓ Extraction + discovery into the review queue
  2c. ✓ Accounts/roles, businesses, vendor portal, admin queue and CRUD (API)
  2d. ✓ Classification, trust score, ranking, stack + compatibility (logic + API)
  2e. Refresh job; "why this fits you" sentences
  3. `/start` profile flow
  4. `/problems` + `/api/classify` with fallback
  5. `/results` with ranking + trust score
  6. `/tool/[id]` with trust breakdown and the How to get started section (including the help-request form)
  7. `/stack` with setup order, and `/compare`
  8. ✓ `/login` + `/admin` console: request queue with editable review form, vendors → tools CRUD, businesses CRUD, owner asks, find new tools
  9. `/help`, polish, mobile pass, then the Spanish toggle if time allows
- Keep components simple, using Tailwind utility classes. No component library unless asked.
