# AI for Small Business Hack-a-thon: Approach

## Product concept: start from the owner's problem, not from tools

Owners don't know tool names; they know their pain points. The flow should be:

1. **Business profile, about 60 seconds.** Ask for business type, team size, budget, and the software they already use. Make the software question tap-to-select: Square, QuickBooks, Google Calendar, Facebook, Excel, paper.
2. **"What's eating your time?"** Accept free text like "I miss calls while I'm on a job," plus common options to tap. A language model (an AI that understands text) converts the answer into a fixed list of problem categories: missed calls, scheduling, reviews, bookkeeping, marketing posts, inventory.
3. **Recommendations by problem.** Each tool card shows:
   - What it does for *you*, in one plain sentence
   - Monthly cost and setup cost
   - "Works with your Square ✓"
   - Setup difficulty
   - **Trust score**
4. **Recommended stack.** Show a bundle that works together, for example AI answering service, then scheduling, then invoicing for an HVAC business. Include a total monthly cost and a compatibility check.
5. **Side-by-side comparison** of up to 3 tools.
6. **Adoption help.** Give a setup checklist with estimated time, a "get help" option that connects to vetted implementers, and links to free resources: the SBA, SBDCs (Small Business Development Centers) and SCORE mentoring. This also scores the "leverages SBA offerings" rubric item.
7. **Check-ins after adoption.** Ask after 30 days: "Is it saving you time? How much?" Those answers feed back into the ratings.

### Trust score: the answer to "beyond reviews"

Make it a transparent composite score with a visible breakdown:

- **Vendor verified:** registered company, how long it has operated, where it is based
- **Data and privacy:** has a privacy policy, whether it trains on your data, any security certification
- **Pricing transparency**
- **Integrations** with common small-business software
- **Support availability**
- **Peer reviews**
- **Measured outcomes** from similar businesses

Tools you can't verify still appear, with an "Unverified, proceed with caution" label. That directly answers Balaji's question about how to handle them.

## Architecture: show the discovery pipeline

This is 10 points, and it is where you answer Tej's "not static" point.

- **Database of tools** with a structured schema:
  - Vendor, categories, industries
  - Pricing tiers
  - Integrations
  - Trust attributes
  - Source URL and last-verified date

  Postgres or Supabase works fine.
- **Discovery pipeline that runs on a schedule, not in real time:**
  1. Sources: software marketplaces (QuickBooks, Square and Shopify app stores), review directories such as G2 and Capterra, vendor submissions, and user suggestions
  2. A language model extracts structured fields from the vendor's web page
  3. A human reviews and approves
  4. The tool is published
  5. A weekly refresh flags entries that have gone stale
- **In the MVP, build two pieces:**
  - A real seed dataset of 40–80 tools across about 5 business types
  - A working "add a tool" flow: paste a URL, AI extracts the fields, an admin approves. That one demo proves the platform can grow.
- **The AI only ranks and explains tools already in your database. It never invents them.** This prevents fabricated tool recommendations, and it is part of your answer to "why not just ask ChatGPT?"
- **New industries are added as data, not code.** You extend the category list instead of writing new features. Mention this in the scalability section.

**Stack suggestion:** Next.js deployed on Vercel, Supabase, and the OpenRouter key with a cheap model for extracting and classifying text.

## The moat answer: why OpenAI or Anthropic can't do this overnight

- **Verified, curated data.** A chatbot can't confirm who is behind a tool or whether it keeps its data promises.
- **Outcome data from real local businesses.** It accumulates over time, and no competitor can copy it.
- **Local distribution and accountability.** Partners like the Maryland Department of Labor and the SBDC network, plus vetted local implementers, give owners a person to call when something breaks.
- **Neutrality.** The platform isn't selling its own model.

## Research (10 points) to do this weekend

- **Talk to 3–5 real owners on Saturday**, for example businesses on Route 1 in College Park: a barber, a restaurant, a repair shop. Ask three things:
  - What wastes their time
  - Whether they've tried any AI tool
  - Whether they would trust a tool from an unknown company

  Short quotes from these conversations in the video are the strongest "evidence it's valuable" you can show.
- **Back it with published data.** Two good starting points:
  - The Census Bureau's Business Trends and Outlook Survey, which tracks AI use by firm size
  - SBA Office of Advocacy small business statistics

  Look these up and pull 2–3 numbers. Don't rely on figures from memory.

## 48-hour plan

- **Fri night:** Team splits roles. Define the database schema and problem categories. Start the seed dataset.
- **Sat:** One person builds the core flow (profile → problems → recommendations → stack). One person finishes the data and the add-a-tool pipeline. One person does owner interviews and research, then the trust-score logic. Deploy early so the link exists.
- **Sun until 6pm:** Comparison view, adoption checklists, mobile layout, large readable text. A Spanish toggle is a cheap accessibility bonus if there's time.
- **Sun evening:** Record the video and submit with a buffer before midnight.

## Video structure (10 minutes, covering the four required items)

1. **Problem and research, 1.5 min.** Owner quotes and 2–3 statistics.
2. **Live demo, 4 min.** Two contrasting businesses, such as an HVAC company and a café, to show the platform serves diverse needs. Show the trust breakdown, the integration check, the stack, and the add-a-tool pipeline.
3. **How you built it, 1.5 min.** Architecture diagram and the choices you made, including what you left out and why.
4. **16-week plan, 1.5 min.** Automated source crawling, the outcome-feedback loop, implementer marketplace, SBDC and Department of Labor partnerships, security vetting.
5. **Why it's defensible and technically possible, 1 min.** The moat answer.
