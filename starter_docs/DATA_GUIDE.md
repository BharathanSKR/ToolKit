# Data Guide: filling in tools_template.csv

Open `tools_template.csv` in Google Sheets (File → Import). Fill **one row per tool**, then download it as CSV. The app imports this file directly, so the allowed values below must be exact.

## The three rules

1. **Never guess.** If you can't find something on the vendor's own site, write `unknown` (or leave a number blank). Missing data lowers the tool's trust score, and that's the point: it's honest.
2. **Every price needs a source.** Copy the URL of the pricing page into `pricing_source_url`. Judges may check.
3. **Multiple values go in one cell, separated by `|`** with no spaces. Example: `square|quickbooks|google_calendar`

## Target

40–80 tools in total. Cover each **business type** with at least 2–3 tools for each of its most common problems. Pick the **two demo businesses** (for example HVAC and café) first and make their coverage the strongest.

## Where to find tools

- App marketplaces of software owners already use: the Square App Marketplace, QuickBooks App Store, Shopify App Store, Google Workspace Marketplace
- G2 and Capterra category pages (for example "AI answering service" or "appointment scheduling")
- Your owner interviews: ask what they already use or have heard of

## Columns

| Column | What to put | Allowed values / format |
|---|---|---|
| `tool_name` | Product name | text |
| `vendor_name` | Company that makes it | text |
| `website_url` | Product homepage | URL |
| `one_line_description` | What it does **for the owner**, in plain words, 20 words or fewer. No jargon. | e.g. "Answers your phone when you can't and books the job on your calendar." |
| `problem_categories` | Which problems it solves | `missed_calls`, `scheduling_booking`, `reviews_reputation`, `social_media`, `email_text_marketing`, `bookkeeping_invoicing`, `quotes_estimates`, `customer_questions`, `inventory_ordering`, `staff_scheduling`, `sales_insights` |
| `business_types` | Who it fits | `restaurant_cafe`, `salon_barber`, `home_services`, `retail_shop`, `farm_food_producer`, `all` |
| `pricing_model` | How they charge | `free`, `freemium`, `subscription`, `per_use`, `quote`, `unknown` |
| `price_monthly_min_usd` | Cheapest plan per month **on a no-commitment monthly plan**; `0` if there's a free plan. If the cheapest price needs a yearly prepay, use the monthly price here and mention the yearly price in `notes`. | number |
| `price_monthly_max_usd` | Most expensive listed plan per month | number, blank if not listed |
| `setup_cost_usd` | One-time setup fee | number, `0` if none, blank if unknown |
| `free_trial` | Has a free trial? | `yes`, `no`, `unknown` |
| `pricing_source_url` | URL of the pricing page | URL |
| `integrations` | Software it works with that owners already use | `square`, `clover`, `toast`, `quickbooks`, `google_calendar`, `google_business_profile`, `gmail`, `outlook`, `facebook`, `instagram`, `shopify`, `excel_sheets`, `jobber` |
| `setup_difficulty` | Your judgment from their setup docs | `easy` (owner can do it in an evening), `medium` (a few hours, some fiddling), `needs_help` (someone technical should do it) |
| `setup_minutes` | Rough estimate of setup time | number |
| `vendor_hq_country` | Where the company is based | country name, or `unknown` |
| `vendor_founded_year` | Year founded | number, blank if unknown |
| `vendor_verification_source_url` | Proof the company is real: LinkedIn company page, Crunchbase, or a news article | URL, blank if none found |
| `privacy_policy_url` | Link to their privacy policy | URL, blank if none found |
| `trains_on_customer_data` | Does their policy say they use your data to train AI? | `no`, `opt_out` (yes, but you can turn it off), `yes`, `unknown` |
| `security_certification` | Search their site for "SOC 2" or "ISO 27001" | `soc2`, `iso27001`, `none`, `unknown` |
| `support_channels` | How you can reach them | `phone`, `chat`, `email` |
| `review_rating` | Average rating on G2, Capterra or an app store | number 0–5, blank if none |
| `review_count` | Number of reviews behind that rating | number |
| `review_source_url` | Where the rating came from. **Must be an independent site** (G2, Capterra, an app store, Google). A rating on the vendor's own website is shown but **not counted** in the trust score. | URL |
| `languages` | Languages the product supports | `en`, `es` |
| `setup_steps` | 3–5 short setup steps for an owner, separated by `|`. Add a rough time in minutes after `~` if you can. | e.g. `Sign up for the free trial ~5|Connect your Google Calendar ~10|Record your greeting ~15|Forward your business line ~10` |
| `pricing_plans` | Every plan, as `Name:monthly price`, separated by `|`. Use `quote` or `unknown` when there's no price. | e.g. `Core (1 user):49|Connect:139|Enterprise:quote` |
| `verified_by` | Your initials | text |
| `verified_date` | When you checked | `2026-11-07` |
| `notes` | Anything odd you noticed | text |

### "How to get started" columns (added Nov 7)

These five columns power the tool page's three paths: **Try it**, **Set it up yourself**, and **Get help**. They're at the end of the template. If you already started a sheet, add them as the last five columns; the importer matches columns by name, so order doesn't matter.

| Column | What to put | Allowed values / format |
|---|---|---|
| `trial_or_signup_url` | The page where an owner starts a free trial or signs up | URL, blank if there's no self-serve signup |
| `demo_booking_url` | The vendor's "book a demo" or "talk to sales" page | URL, blank if none |
| `commitment_terms` | What the owner is signing up for, in 15 words or fewer, from the pricing page or terms | e.g. `Free 14 days, no card needed, cancel anytime` or `12-month contract required`, or `unknown` |
| `prerequisites` | What the owner needs before setup, separated by `|` | e.g. `Google Calendar login|Access to your phone carrier account` |
| `setup_guide_url` | The vendor's own official setup or help-center guide | URL, blank if none found |

`commitment_terms` matters more than it looks. Owners are scared of being locked in, and this is the line they'll read first.

### Tool kind columns (added Nov 7)

Four columns at the very end of the template. They say what *kind* of tool this is, which changes how the owner adopts it and what we show about it.

| Column | What to put | Allowed values / format |
|---|---|---|
| `tool_kind` | What kind of tool it is | `standalone` (its own product and account, e.g. an AI phone answering service), `marketplace_addon` (a third-party app installed from inside Square, QuickBooks, Clover, Shopify, etc.), `built_in_feature` (an AI feature inside software the owner already pays for: confirm it on the vendor's own site), `general_assistant` (ChatGPT, Claude, Gemini, listed **only** for one specific job, e.g. "write your weekly Instagram post") |
| `host_platform` | For add-ons and built-in features: the software it lives inside. Blank for standalone tools and assistants. | one of `square`, `clover`, `toast`, `quickbooks`, `shopify`, `google_business_profile`, `google_calendar`, `gmail`, `outlook`, `facebook`, `instagram` |
| `marketplace_listing_url` | For add-ons: the tool's page in the host's app store | URL |
| `data_access` | What the owner's data the tool can see once connected. Check the permissions listed on the marketplace page or the vendor's docs. | any of `customers`, `sales`, `payments`, `calendar`, `messages`, `inventory`, `employees`, `none`, `unknown`, separated by `|` |
| `checked` (added Nov 7, last column) | Trust parts you actually researched, **even if you found nothing**. This is how the site tells "we checked: no phone support" apart from "we haven't checked yet". | any of `vendor`, `privacy`, `pricing`, `support`, `reviews`, `works_with`, separated by `|` |
| `connects_via` (added Nov 7) | Other ways it can be connected, beyond the software in `integrations`. Look for "Zapier", "Make", "API", "developers", "MCP", "webhooks" on their site. | any of `zapier`, `make`, `api`, `mcp`, `webhooks`, separated by `|`; blank if none found |

**Built-in features:** `setup_cost_usd` is `0`. If the vendor says it's included in the plan the owner already pays for, set `pricing_model` to `free`, `price_monthly_min_usd` to `0`, and say so in `commitment_terms` (e.g. `Included in your Square plan`). If the price isn't stated anywhere, leave the prices blank and `pricing_model` `unknown`. Don't assume it's free.

**What counts as an AI tool:** include it if AI does a meaningful part of the job the owner cares about (answering, writing, predicting, sorting). Skip ordinary software that just says "AI" in its ads. If unsure, include it and say why in `notes`.

**Where add-ons come from:** search inside the Square App Marketplace, QuickBooks App Store, Clover App Market and Shopify App Store for "AI". Each listing page usually shows price, reviews and the permissions the app asks for, which covers several columns at once.

## Format rules the importer enforces

- **Blank and `unknown` mean the same thing**: we don't know. Never fill in a guess.
- **Numbers** may include `$` and commas (`$1,200` is fine). Text like `cheap` or `varies` is rejected; use blank and explain in `notes`.
- **Dates** must be `YYYY-MM-DD`.
- **Lists** use `|` with no spaces. Values in fixed lists must match exactly (case doesn't matter).
- **`setup_steps`**: steps separated by `|`, optional `~minutes` at the end of each step.
- **`id`** (optional extra column): the tool's id is made from `tool_name` (`Rosie AI Receptionist` becomes `rosie-ai-receptionist`). Only add an `id` column if two tools would get the same id. **Don't rename a tool once it's imported**: a new name means a new id, so it becomes a new tool.
- **`data_access` blank** is recorded as `unknown`, and the tool page will say so.
- **`tool_kind` blank** is assumed `standalone`, with a warning.
- **`paper_none`** describes owners, not tools. Don't put it in a tool's `integrations`.
- **Software that isn't in our list** (Jobber, Zapier, Housecall Pro…) can't go in `integrations`. Mention it in `notes`. If it keeps coming up, ask to add it to the list.

## Patterns from research so far

- **Vendor sites often block automated checks or load prices with JavaScript.** If you can't see a value with your own eyes on the vendor's page, it's `unknown`.
- **Third-party directories** (SourceForge, Kustiq, etc.) are not proof. Use them as leads, then confirm on the vendor's site, LinkedIn, Crunchbase or a news article. If you can't confirm, leave it blank and note the claim in `notes`.
- **Read the privacy policy for AI training**: search the page for "train". "De-identified data may be used to train" counts as `yes`. A settings toggle to turn it off counts as `opt_out`.
- **Integrations that only work through Zapier** don't count as "works with". Note them in `notes`.
- **One-way syncs** (e.g. a calendar that only *shows* jobs, refreshed every 12 hours) still count, but say so in `notes`.

## Checking and importing your sheet

Save the sheet as `data/tools.csv`, then:

```
npm run import -- --dry-run   # check only; prints rejected rows with the reason
npm run import                # add new tools and update existing ones
npm run import -- --prune     # also remove tools you deleted from the sheet
```

Importing never touches tools added through the admin page.

## Quick quality check before sending

- Do the two demo businesses each have tools for at least 3 problems?
- Does every row with a price also have a `pricing_source_url`?
- Are all category, business type and integration values spelled exactly as in the table?
- Did you mark anything you couldn't find as `unknown` instead of guessing?
- Does every tool have at least one way to get started: a signup link, a demo link, or a setup guide?
- Does every add-on or built-in feature have a `host_platform`, and every add-on a `marketplace_listing_url`?
- Do the demo businesses' main software (e.g. Square for the café) each have at least one built-in feature or add-on listed?
