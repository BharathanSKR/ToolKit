ToolKit is a full working app for three kinds of users: business owners, tool makers and admins.

For business owners

Home and info pages
- Home (/): one line about what the site does, a "Get started" button, and a "How we check tools" link.
- How we check (/how-we-check): what we look at before a tool is shown, in plain words.
- Free help (/help): Maryland SBDC, SCORE, the SBA local-help map, Women's Business Centers, Veterans Business Outreach Centers, the SBA data-protection guide, SBA free courses and Maryland Commerce. It also has a "Trusted local helpers: coming soon" section.
- Old addresses: /problems redirects to /start, and /business redirects to /account.

The questions (/start)
- Four screens, one question each, problem first:
  - What would you like a tool to do for you? Tap the cards or type in your own words.
  - Do you want tools that work with what you already use? Answer Yes or No first, then pick the software.
  - What could you spend each month? This belongs to this search only and is never saved to the business.
  - What kind of business? "Something else" asks for a short description, and the AI matches it to the closest business type on our list (or none if nothing is close).
- Typed answers ("Find matching tasks"): the AI sorts free text into our fixed problem list and can pick up software and business type.
  - If the AI call fails, keyword matching takes over.
  - If the AI answers that nothing fits, we trust it and keep the owner's words as their own problem. Keywords don't override it.
  - "Or just add this, in my own words" skips the sorting and keeps the words as typed. Up to 5 own-words problems per search.
  - Vague money worries ("I'm losing money") count as "I don't know which items make me money". Everyday business names (bakery, food truck, roofer) map to the closest type.
  - Problems typed in Spanish are understood too (spot-checked). The site itself is in English.
- Skipping:
  - Every step after the first can be skipped.
  - If the business type is already known, that question is skipped. The budget screen says which type we'll use ("Based on your past activity…" or "your account's business type") and has a "Choose a different one" link.
- Navigation: a Back button on every step except the first.
- Starts fresh every visit: the answers live in the page address. "Change answers" on results goes back with everything filled in, including "Something else" and the owner's own words.
- What gets remembered:
  - Background (no sign-up) account: keeps the latest search's business type and software, so the next search starts from them.
  - Real account: starts from the account's business type and software. A search can use a different type, but searches and saves never change the account. Only the business card on My tools does that.

Results (/results)
- Your plan comes first: the recommended set of tools, with total cost and a "Save my plan" button.
- Picks per problem: up to 3 tools for each problem, ranked by fixed rules (no AI), and every point has a written reason.
- Labels: "Try this first: you already have it" (a built-in feature), "Best match" and "Lowest cost". A decent cheaper option always gets a slot.
- Honesty flags: an "Over budget" tag (the tool is still shown), a limited-information flag, and "Unverified: proceed with caution".
- Compare: each problem gets a "Compare these N side by side →" link.
- Closest business type: when "Something else" was matched to one of our types, the page says so ("We matched … to Home services, the closest type we have") and offers "Show tools for any business instead". A close match scores a little lower than an exact one.
- Matched from your own words: an own-words problem gets up to 2 suggested tools, each with "Why it might help" and a quote from the tool's description. They are labeled as matched from the owner's words and kept out of the plan. See "Own-words matching" below.
- Problems we don't cover: the page says we won't guess, and points to free help. Own-words problems are logged in Owner asks for the admins (an exact repeat within a day is skipped).

Own-words matching (a small RAG workflow: retrieve, augment, generate)
- When it runs: for each problem kept in the owner's own words. Problems on our list always use the rule-based ranking instead.
- Step 1, filter: keep only tools this owner could use (published, right business type, add-ons only for software they own, not already used or stopped).
- Step 2, retrieve: turn the owner's words and each tool's text (name, description, problems it helps with) into embeddings (OpenAI text-embedding-3-small through OpenRouter) and compare them with cosine similarity. Keep the closest, up to 4, at or above the 0.33 cutoff.
- Step 3, augment: give the AI the owner's words plus only those tools' names and descriptions.
- Step 4, generate: for each tool, the AI says whether it really helps, copies the exact words that show it, and writes a one-sentence "why".
- Step 5, verify in code: the tool must be one we sent and the quote must really be in its description. Anything else is dropped, and at most 2 are shown.
- What keeps it safe: it can only suggest tools already in our database, and any failure means no suggestions, never a broken page.
- No vector database: tool embeddings are kept in server memory and redone only when a tool's text changes. A bigger catalog could move to pgvector.
- Tuning: the cutoff and limits are in config/matching.json, set with calibrate-matching from test sentences.

The owner-ask loop (how a dead end becomes an answer)
- An owner types a need we can't match, and it lands in Owner asks.
- An admin presses "Search for tools", adds a real result, reviews the pre-filled form and approves it.
- The next owner with that need can be matched to it, even when none of our problem categories covers it.

Tool cards answer three questions at a glance:
- What does it do for me? A one-line description, plus a badge for add-ons and built-in features (for example "Already in your Square").
- What does it cost? Monthly price plus setup fee, or "Price: ask them".
- Can I trust it? The trust score, with the unverified badge when it applies.
- Each card also has a Save button.

Tool page (/tool/[id])
- Price: shown with a link to where it's posted, and a "price may be out of date" note when it's old.
- Trust breakdown: six parts you can tap open (is the company real, privacy, prices out in the open, support, reviews, works with common software). Each has plain reasons and source links. Parts nobody has researched yet say "Not checked yet".
- Reviews: only count when they come from an independent site. More reviews count for more, with full credit at 150. With fewer, the page says how many there are and that they count for less.
- Safety tip: the SBA guide to protecting your business data.
- What it can see: your customers, your sales and so on, or "We couldn't confirm: ask before connecting".
- How to get started, three paths:
  a. Try it: the button depends on the tool type (sign-up, install from the app store, or turn it on in your existing software). Contract terms show right above the button.
  b. Set it up yourself: what you'll need first, numbered steps with times and a total, and a link to the company's own guide.
  c. Get help: links to free SBA-backed advisors, plus a help request form.
- Results from businesses like yours: shows "coming soon".
- Resync button: for admins and the company that owns the listing.

Step-by-step plan (/stack)
- Tool choice: tries combinations to find the best set. One tool that covers several problems beats several tools, and built-in features always come first.
- Setup order: a numbered list with a data-based reason for each step (for example "Do this first: your answering service puts jobs on your schedule").
- Totals: monthly cost, setup fees and total setup time. Unknown prices are never counted as $0.
- Things to know: unverified tools, tools that don't work together (with how well they connect, from a direct connection down to copying by hand), and how far over budget the plan is.
- Free help: "Find a free advisor near you" through the SBA.

Compare (/compare)
- Up to 3 tools side by side: price, setup fee, how to try it, trust, works with your setup, what it can see, setup effort, support, reviews and languages.
- "✓ best" marks appear only where values differ and are all known.
- Phones: the table scrolls sideways with the questions pinned on the left.

Saving and My tools (/account)
- No sign-up needed: the first Save quietly creates an account in the background.
- Lists: each tool can be in Using, Saved or Stopped, and every change is kept in a history.
- Saved plans: each plan keeps what you looked for and its tools in setup order. Deleting a plan keeps the tools.
- Business card: your answers, which you can edit.
- Compare groups: saved tools that cover the same problem can be compared.
- Keeping it: a one-line "Saved on this device only" banner opens the form. Adding an email and password turns the background account into a real one with the same data. There is also a Sign in link for people who already have an account.
- Tools marked Using count as software you already have in future recommendations.

For tool makers (/vendor)

Sign-up
- Company lookup: if the company is already listed, the person claims it with proof (10-character minimum). If it's new, they register it.
- Checked first: the claim or registration is checked before the account is created.
- Rules: one company per account, and the work-email domain is compared with the company website.

Dashboard
- Company: shows the company's status, and edits are proposals.
- Tools: add one from a link (AI pre-fills it) or from a form with a live preview, propose edits, or ask for removal.
- Requests: the status of everything they've sent.
- Review: nothing goes public until an admin approves it.

For admins (/admin)

- Requests queue: new tools, tool updates, tool removals, company claims, new companies and company edits.
  - The review form is editable, with unknowns highlighted and changes shown as a before/after.
  - Business types are required ("Any business" covers everyone). "Problems it solves" can be empty: that tool never appears under a problem, only through own-words matching.
  - Approve or reject with a note. Rejecting a claim or a new company deletes that account.
- Vendors and tools: add, edit and delete companies and tools. Shows who manages each company, with "Remove manager".
- Data quality: tools ranked worst first by missing information, with one-click fixes or resync.
- Businesses: add, edit and delete business profiles.
- Owner asks: problems and business types owners described that we don't cover, with a one-click search for tools or Dismiss. Filter by new, searched, covered or dismissed.
- Find new tools:
  - Web search: candidates are listed first, with why each looked relevant and where it was seen. Ones we already have are listed as skipped. Nothing is added until you press "Add to Requests".
  - Add to Requests: the AI reads the company's site and is told what the search was for, so the description can mention that use if the pages show it.
  - Add from a link: the AI pre-fills the form from the company's site. If the site blocks us, paste the page text instead.
- Demo panel:
  - Data: stats, load the catalog, clear all tools & companies, or clear owner & vendor accounts (both resets need you to type DELETE).
  - Jobs: run discovery or refresh now.
  - Credit: AI credit left.

Behind the scenes

- Accounts: three account types, each sent to its own area, and sign-out goes straight home. Permissions are enforced on the server, and the AI key never reaches the browser.
- Judges' account: a shared admin login (make-admin --reviewer) with a banner saying it's shared. It can do everything an admin does except the two demo resets, which are hidden and also blocked on the server.
- Trust score: fixed rules with weights in config/. Missing data lowers the score and is shown honestly.
- AI is used only to:
  - sort typed text into our fixed problem list
  - match a "Something else" business to the closest type on our list
  - match an owner's own words to tools by meaning (embeddings), then check each match with a required quote
  - pre-fill tool details from a company's site
  - search for new tools

  Results are checked in code: categories must be on our lists, and prices, years and links read from a site must appear on the pages we read. Outside proof is never filled in by the AI; an admin adds it. Descriptions are checked by the admin who approves the tool.
- If the AI fails: typed problems fall back to keyword matching, own-words matching shows no suggestions, and the admin tools show an error. Broken JSON gets up to 3 quick repair tries (no new search or page reading) before that.
- Discovery and refresh:
  - Discovery: search results must be real and not already listed, and the website must load.
  - Refresh: re-reads each tool's own pages. Unchanged tools get a new checked date; changes go to the queue.
- Scheduled jobs: daily discovery and refresh are built but off unless CRON_ENABLED=true and CRON_SECRET are set.
- Easy to tune: problems, business types, software, weights, the review count for full credit, data flows, setup order and the own-words matching cutoff are all edited as data in config/, no code changes needed.
- Scripts: import and merge the spreadsheet, extract, discover, refresh, classify, recommend, make-admin, calibrate-matching (sets the own-words cutoff from test sentences), reset-tool (removes a tool, its company and its requests by website, so it can be added again), clear-owner-ask (removes an owner ask by its exact text), a 40-check smoke test, and a full check.