# Schema snapshot

The current shape of our data. **Update this file whenever the schema changes.**

- What a tool / business / vendor input *is*: `lib/schema.ts` (zod)
- Database: `supabase/schema.sql` (original fresh setup) + `supabase/migrations/` (every change since)
- Fixed lists (enums) and weights: `config/*.json`

Last updated: 2026-11-08 (migration 007)

## How schema changes work

| Change | What to do |
|---|---|
| New tool field we don't filter on | Add it to `ToolSchema` in `lib/schema.ts` and the CSV. Stored in `tools.details` (jsonb). **No SQL.** |
| New field we filter/sort on | Add to `ToolSchema` **and** `CORE_COLUMNS`, write a migration |
| New table or column | New file `supabase/migrations/NNN_name.sql`, update this doc |
| New category, business type or software | Edit the JSON in `config/`. No SQL. |
| New review-request type | Add to `RequestType` (lib/schema.ts), the check in a migration, and a handler in `lib/requests.ts` |

**Applying a migration:** Supabase → SQL Editor → paste the file → Run. Never re-run `schema.sql` on a database with data (it drops every table). For a brand-new database: run `schema.sql`, then every migration in order.

### Migrations applied

| # | File | What |
|---|---|---|
| 000 | `schema.sql` | Initial tables |
| 001 | `001_tool_source.sql` | `tools.source` so the CSV importer never touches tools managed in the app |
| 002 | `002_submission_origin.sql` | Submission origin, search query, citations, admin notes |
| 003 | `003_accounts_requests.sql` | Roles, businesses + tool lists + history, vendor ownership, `tool_submissions` → generic `review_requests`, `tool_connections` |
| 007 | `007_saved_plans.sql` | `saved_plans`: a reminder of a search (what they looked for + tools in setup order) |
| 006 | `006_vendor_categories_remove_tool.sql` | `vendors.categories` (kinds of tools they offer); `remove_tool` request type |
| 005 | `005_custom_needs.sql` | Owners' own words: `businesses.business_description`, `businesses.custom_problems`; `unmet_needs` table |
| 004 | `004_business_setup_by.sql` | `businesses.setup_by`: who will set tools up (`self` \| `team` \| `help`) |

## Accounts and roles

Supabase Auth. Roles live in `profiles.role` and are only changed by the server.

| Role | How they sign in | Can do |
|---|---|---|
| `business` | Anonymous account created automatically (can add an email later) | Create/edit own business profile; shortlist / using / stopped lists; history |
| `vendor` | Email + password | Register a company (or claim an existing one); submit new tools; propose edits to own company and tools. **Every vendor change goes through review.** |
| `admin` | Email + password; made admin with `npm run make-admin -- <email>` | Add/edit/remove tools, vendors, businesses directly; review the request queue |

The browser sends `Authorization: Bearer <access token>`; API routes check the role (`lib/auth.ts`). All writes go through API routes with the service-role key.

## Tables

### `profiles`
`user_id` uuid PK → auth.users · `role` (`admin` \| `vendor` \| `business`, default business) · `display_name` · `created_at`

### `vendors`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| name | text, unique | |
| website_url, hq_country, founded_year, verification_source_url | | null = unknown |
| owner_user_id | uuid → auth.users | the vendor account that manages it (null = unclaimed) |
| claimed_at | timestamptz | |
| status | text | `published` \| `pending` (self-registered, awaiting approval) |
| source | text | `csv` \| `admin` \| `vendor` \| `discovery` |
| contact_email | text | |
| categories | text[] | kinds of tools they offer (problem category ids), picked at sign-up |
| created_at, updated_at | timestamptz | |

### `tools`
| Column | Type | Notes |
|---|---|---|
| id | text PK | slug of the tool name, used in `/tool/[id]` |
| vendor_id | uuid → vendors | (deleting a vendor deletes its tools) |
| name | text | |
| status | text | `published` \| `pending` \| `stale`. Stale is also computed on read from `last_verified` (> 90 days) |
| source | text | `csv` \| `admin` \| `vendor` \| `discovery`. The CSV importer only manages `csv` rows |
| tool_kind | text | `standalone` \| `marketplace_addon` \| `built_in_feature` \| `general_assistant` |
| host_platform | text | software id, for add-ons and built-ins |
| business_types, problem_categories, integrations, data_access | text[] | |
| price_monthly_min_usd, price_monthly_max_usd, setup_cost_usd | numeric | null = unknown |
| setup_difficulty | text | `easy` \| `medium` \| `needs_help` |
| last_verified | date | refresh job re-checks every 90 days (`config/discovery.json`) |
| details | jsonb | every other tool field (below) |
| explanations | jsonb | `{business_type_id: "why this fits you" sentence}` |
| created_at, updated_at | timestamptz | |

**Inside `tools.details`:** `website_url`, `one_line_description`, `marketplace_listing_url`, `connects_via` [`zapier`\|`make`\|`api`\|`mcp`\|`webhooks`], `pricing_model`, `free_trial`, `pricing_source_url`, `pricing_plans` [{name, price_monthly_usd}], `setup_minutes`, `setup_steps` [{text, est_minutes}], `prerequisites` [], `setup_guide_url`, `trial_or_signup_url`, `demo_booking_url`, `commitment_terms`, `privacy_policy_url`, `trains_on_customer_data`, `security_certification`, `support_channels` [], `review_rating`, `review_count`, `review_source_url`, `languages` [], `checked` [trust parts someone actually researched: `vendor`\|`privacy`\|`pricing`\|`support`\|`reviews`\|`works_with`], `verified_by`, `notes`.

### `tool_connections` (which tools work together)
`id` · `tool_id` → tools · `target_tool_id` → tools **or** `target_software` (a `config/integrations.json` id) · `method` (`native` \| `marketplace_addon` \| `zapier` \| `make` \| `api` \| `mcp`) · `direction` (`one_way` \| `two_way`) · `source_url` · `notes`

How two tools "work together" is decided in code, best first: **direct** (a connection row, or one lists the other's software) → **shared hub** (both sync with the same software, e.g. Google Calendar) → **connector service** (both on Zapier/Make: extra cost, some setup) → **needs a developer** (API / MCP) → **none** (copy by hand).

### `businesses`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| owner_user_id | uuid → auth.users, unique | one business per account; null if created by an admin |
| name, business_type, team_size, budget | text | ids from `config/` |
| business_description | text | their own words when they pick "Something else" |
| custom_problems | text[] | problems in their own words (nothing in our list fit) |
| setup_by | text | `self` \| `team` \| `help`: "Who will set this up?" |
| software, problems | text[] | |
| problem_text | text | the owner's own words |
| zip, contact_name, contact_email, contact_phone | text | optional |
| source | text | `self` \| `admin` |
| created_at, updated_at | timestamptz | |

### `business_tools` (current lists)
PK (`business_id`, `tool_id`) · `list` (`shortlist` \| `using` \| `stopped`) · `note` · timestamps

### `business_tool_events` (history, append-only)
`id` · `business_id` · `tool_id` (no FK, so history survives tool removal) · `event` (`shortlisted` \| `unshortlisted` \| `started_using` \| `stopped_using` \| `clicked_try` \| `requested_help` \| `viewed`) · `detail` jsonb · `created_at`

### `review_requests` (the admin queue; was `tool_submissions`)
Everything that wants to add or change something public lands here. Nothing is published until an admin approves.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| type | text | `add_tool` \| `update_tool` \| `remove_tool` \| `claim_vendor` \| `add_vendor` \| `update_vendor` |
| origin | text | `admin_url` \| `discovery` \| `refresh` \| `vendor` \| `admin` |
| status | text | `pending` \| `approved` \| `rejected` |
| payload | jsonb | draft tool / proposed full tool / vendor fields / claim form |
| diff | jsonb | update requests: `[{field, from, to}]` |
| candidate_name, candidate_domain | text | domain used to skip vendors we've already seen |
| target_tool_id, target_vendor_id | | what the request is about |
| submitted_by, reviewed_by | uuid → auth.users | |
| source_url, query, citations | | where it came from (discovery: the search and its results) |
| admin_note | text | why it's here + every correction the AI checker made |
| review_note | text | the admin's note when deciding |
| submitted_at, reviewed_at | timestamptz | |

### `unmet_needs` (what owners asked for that we don't cover)
`id` · `kind` (`problem` \| `business_type`) · `text` · `business_type` · `status` (`new` \| `searched` \| `covered` \| `dismissed`) · `created_at`. Server-only. Feeds what discovery searches for next.

### `saved_plans` (reminders of past searches)
`id` · `business_id` → businesses · `title` · `looked_for` jsonb (task labels, incl. own words) · `tools` jsonb `[{order, tool_id, tool_name}]` (names kept if a tool is removed later) · `profile` jsonb (the answers, to re-run the search live) · `created_at`. No prices or reasons: those go stale. Saving a plan also puts its tools in "Saved"; deleting a plan only removes the reminder.

### `help_requests`
`id` · `tool_ids` text[] · `business_id` → businesses · `business_type_id` · `contact_name` · `contact_method` · `best_time` · `message` · `created_at`

### `outcome_checkins` (stub)
`id` · `tool_id` · `business_type_id` · `hours_saved_per_week` · `would_recommend` · `created_at`

## Access rules

| Table | Public (anon key) | Signed-in user (own rows) | Server (service role) |
|---|---|---|---|
| tools | read published/stale | same | full |
| vendors | read published | + own pending vendor | full |
| tool_connections | read | read | full |
| profiles, businesses, business_tools, business_tool_events | none | read own | full |
| review_requests | none | read own submissions | full |
| help_requests, outcome_checkins | none | none | full |

All writes go through API routes. Supabase settings: Data API on, "automatically expose new tables" **off** (explicit grants), automatic RLS on, **anonymous sign-ins on**, email provider on with **"Confirm email" off** (hackathon; avoids email rate limits).

## API routes

| Route | Who | What |
|---|---|---|
| `GET /api/health` | anyone | env + database check |
| `POST /api/classify` | anyone | `{text}` → `{problems, software, business_type, method: ai\|keywords\|none}` (keyword fallback); `{text, kind: "business"}` → `{business_type \| null}`, the closest type for a "Something else" description |
| `POST /api/help-request` | anyone | "Get help setting this up" form → `help_requests` |
| `POST /api/tools/:id/resync` | admin / owning vendor | re-read the tool's website; no changes → marked checked today; changes → `update_tool` request with diff |
| `GET/POST /api/admin/demo` | admin | demo controls: stats, `seed` (tools.csv), `discover`, `refresh`, `wipe` (requires "DELETE") |
| `GET/POST /api/me/plans`, `DELETE /api/me/plans/:id` | signed in | saved plans; POST `{profile}` recomputes the plan on the server, saves its tools, stores the reminder |
| `POST /api/needs` | anyone | `{kind: problem\|business_type, text}`: log an unmet need |
| `GET/PUT /api/admin/needs` | admin | list unmet needs; set status |
| `POST /api/recommend` | anyone / signed in | `{profile}` → ranked picks per problem + stack; `{}` → for my saved business, using my tool lists. Each own-words problem also gets `suggestions` (matched from their words, AI-checked; see `lib/ownWords.ts`) |
| `GET /api/me` | signed in | me + my business, tool lists, history (or my vendor) |
| `PUT /api/me/business` | signed in | create/update my business |
| `POST /api/me/tools` | signed in | `{tool_id, list: shortlist\|using\|stopped\|null}` |
| `POST /api/me/events` | signed in | `{tool_id, event: viewed\|clicked_try\|requested_help}` |
| `POST /api/vendor/register` | vendor account | register company; returns `exists` + `can_claim` if already listed |
| `POST /api/vendor/claim` | vendor account | claim an existing company → queue |
| `GET/PUT /api/vendor` | vendor | my company/tools/requests; propose company edits → queue |
| `POST /api/vendor/tools` | vendor | new tool from `{url}` (AI pre-fill) or `{tool}` → queue; says if already listed |
| `PUT /api/vendor/tools/:id` | vendor | propose edits to own tool → queue (with diff) |
| `DELETE /api/vendor/tools/:id` | vendor | ask to remove own tool → `remove_tool` request |
| `GET /api/vendor/lookup?url=` | anyone | is this company already listed? (sign-up form) |
| `GET /api/admin/requests` | admin | queue, `?status=&type=` |
| `GET/POST /api/admin/requests/:id` | admin | view; `{action: approve\|reject, payload?, note?}` |
| `GET/POST /api/admin/tools`, `PUT/DELETE /api/admin/tools/:id` | admin | direct tool CRUD |
| `GET/POST /api/admin/vendors`, `PUT/DELETE /api/admin/vendors/:id` | admin | direct vendor CRUD; GET includes `owner_email`; DELETE also deletes the managing vendor account |
| `POST /api/admin/vendors/:id/remove-manager` | admin | unlink the company's manager and delete that vendor account |
| `GET /api/admin/usage` | admin | OpenRouter credit left (`limit_usd`, `remaining_usd`, `used_usd`) |
| `GET /api/cron/refresh`, `GET /api/cron/discover` | Vercel Cron | daily scheduled jobs (`vercel.json`); **off** unless `CRON_ENABLED=true`, and require `Authorization: Bearer $CRON_SECRET`. Refresh re-checks 3 tools per run; discover runs one configured search per day into the queue |
| `GET/POST /api/admin/businesses`, `GET/PUT/DELETE /api/admin/businesses/:id` | admin | direct business CRUD |
| `POST /api/admin/extract` | admin | `{url, pasted_text?}` → AI draft → queue |
| `POST /api/admin/discover` | admin | run a small discovery batch now |

## Fixed lists (`config/`)

`business_types.json`, `problem_categories.json` (12, with keywords for the fallback classifier), `integrations.json` (software owners use, incl. `jobber`), `tool_kinds.json`, `data_access.json`, `budgets.json`, `team_sizes.json`, `trust_weights.json`, `ranking_weights.json`, `setup_order.json`, `discovery.json` (search queries + refresh interval), `data_flows.json` (which problems need to share information), `test_profiles.json` (the interviewed businesses, for `npm run recommend`).

Other allowed values (in `lib/schema.ts`): pricing_model `free|freemium|subscription|per_use|quote|unknown` · free_trial `yes|no|unknown` · trains_on_customer_data `no|opt_out|yes|unknown` · security_certification `soc2|iso27001|none|unknown` · support_channels `phone|chat|email` · languages `en|es` · connects_via `zapier|make|api|mcp|webhooks`.
