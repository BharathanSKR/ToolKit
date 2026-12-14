# Finals Q&A prep: Tue Nov 17, 7:15pm, VMH 1505

The format is 5 minutes of live demo, then **7 minutes of questions**. These are the questions we think are most likely, with suggested answers grounded in what the product actually does.

**How to answer:** start with one sentence, give one concrete example from the product, then stop and let the judges follow up. If you don't know: "Not yet; here's how we'd find out."

**Who takes what:** _(fill in: architecture / admin / data → ___; interviews / business model → ___)_

⚑ = a decision we need to make as a team before the presentation.

---

## 1. "Why wouldn't an owner just ask ChatGPT?" (near certain)

> "ChatGPT will happily recommend a tool, but it can't tell you who's behind it, whether they train on your customer calls, or whether it works with your Square. And it can make tools up. In ours, the AI never picks a tool. Every tool was checked by a person, every trust score is computed by plain code with the sources linked, and the AI only does three things: understand what the owner typed, read a vendor's web page into a form for an admin, and confirm a match by quoting the tool's own description."

## 2. "Where does your data come from, and how do you keep it current?"

> "42 tools across five business types, each researched by hand with a source for every fact: company records, independent review sites, privacy policies. New tools come in three ways: an admin pastes a link, our discovery search finds candidates on the web, or vendors submit their own. All three land in one review queue, and nothing goes live without a person approving it."

**Freshness:**

> "Every tool has a last-checked date. The 90-day re-check is built and runs from the admin panel today; the monthly schedule is switched off until launch, so we don't spend credits on a demo."

*This is accurate: the scheduled jobs are built but off. Don't claim they run automatically.*

## 3. "How do you stop vendors from gaming the trust score?" / "Is this pay-to-play?"

> "The score is code, not opinion. Same rules for everyone, published on our How We Check page. Reviews only count from independent sites like G2, Capterra and app stores; a rating on the vendor's own website is shown but scores zero. Vendors can claim their listing and suggest edits, but every edit goes through the same admin review. They can't change their own score. And we show tools we couldn't verify with a warning label instead of hiding them, so it's honest both ways."

*Optional follow-up: company claims are checked against the vendor's work email domain.*

## 3b. "How is the trust score calculated?" (likely)

**The 20-second answer:**

> "It's six parts, weighted by what scares our owners most: is the company real, and what happens to my data, count the most. Then posted prices, reaching a person, reviews, and whether it works with their software. It's plain code, not AI: same rules for every tool, every point has a reason and a source link you can tap. Reviews only count from independent sites, and if we don't know something, it scores zero and we say 'we couldn't find it.' We never guess."

The score is a **weighted average of six parts, computed by plain code from facts we stored about the tool. No AI is involved.** Every point comes with a plain-English reason line and a source link. The code is in `lib/trust.ts`; the weights are in `config/trust_weights.json`, so they can be tuned without code changes.

### The six parts

| Part (what the owner sees) | Weight | How it's scored (0–100) |
|---|---|---|
| **Is the company real?** | **25** | +40 for outside proof the company exists (e.g. Wikipedia, news, a review site, never the vendor's own site) · +40 if founded at least 2 years ago (+20 if newer, 0 if unknown) · +20 if we know where it's based |
| **What happens to your data** | **25** | +40 for having a privacy policy · whether it trains its AI on your data: **no** +40, **unless you opt out** +25, **yes or unknown** 0 · +20 for an outside security audit (SOC 2 or ISO 27001) |
| **Are prices out in the open?** | 15 | 100 if prices are posted with a link · 50 if we have a price but no link · 40 if you have to ask them · 0 if unknown |
| **Can you reach a person?** | 10 | phone +50 · chat +30 · email +20 (max 100) |
| **What other owners say** | 15 | Star rating × how many reviews, on a log scale: **full credit at 150 reviews.** **Only independent sites count** (G2, Capterra, app stores, Google). A rating on the vendor's own site is shown but scores nothing. **No reviews? This part is left out** and the other weights are rescaled, so a new tool isn't punished just for being new. |
| **Works with common software** | 10 | 25 per program it works with, out of the ones on our list (Square, QuickBooks, Google Calendar…), max 100 |

**Total** = each part × its weight ÷ the total weight. When reviews are left out, the total weight is 85 instead of 100.

### Two special cases

- **An add-on from an official app store** (e.g. the Square App Marketplace) gets +20 on "Is the company real?" The reason line says honestly that Square checked how it connects, not the company itself.
- **A feature built into software you already use** (e.g. Square AI) is scored on the parent company, and the reason line says "Made by Square, which you already trust with your business."

### The Unverified badge

It's separate from the number. A tool shows **"Unverified: proceed with caution"** if **"Is the company real?" scores under 50, or it has no privacy policy.** That way a decent score can't hide a missing privacy policy. Unverified tools are **labeled, not hidden.**

### Two real examples from the live catalog

**Upfirst AI Receptionist: 83 (Strong)**

| Part | Weight | Score | Why |
|---|---|---|---|
| Company real? | 25 | 100 | Outside proof ✓, since 2024 ✓, US ✓ |
| Your data | 25 | 80 | Privacy policy ✓, doesn't train on your data ✓, no security audit |
| Prices | 15 | 100 | Posted on their site |
| Reach a person | 10 | 80 | Phone + chat |
| Reviews | 15 | 53 | 5.0 stars, but only 13 reviews on Capterra |
| Works with | 10 | 75 | Google Calendar, Outlook, Square |

(100×25 + 80×25 + 100×15 + 80×10 + 53×15 + 75×10) ÷ 100 = **83**

**NextClient AI Receptionist: 34, Unverified.** No outside proof, no founding year, no location. Its only company points are the +20 for being in Square's app store. It has no posted prices and no reviews, so reviews are left out and the total is divided by 85: (20×25 + 65×25 + 0×15 + 50×10 + 25×10) ÷ 85 = **34**.

### Likely follow-ups

- **"Why those weights?"** Our interviews and the persona: owners fear scams and data misuse most, so those get 25 each. Reviews get only 15, because they're easy to game and most AI tools are too new to have many. The weights live in a config file and can be tuned without code changes.
- **"Can a vendor game it?"** Vendors can only propose edits, and a person approves each one. Their own-site ratings score zero. Proof has to come from a third party. (See question 3.)
- **"Is a low score bad?"** Not necessarily. It means *we couldn't confirm it yet*. That's why we show the reason lines, and why a new tool like the one in our demo starts low until someone verifies it.
- **"Why log scale for reviews?"** The difference between 5 and 50 reviews matters a lot; between 1,000 and 10,000 it barely does. That's why there's full credit at 150.
- **"Why is a 2024 company fully credited?"** The rule is two years or more. 2026 − 2024 = 2, so it qualifies. A company younger than that gets half credit and a "New company" warning.

## 4. ⚑ "How does this make money?" (very likely; finals judges usually ask)

Our notes don't decide this, so we need to agree on one answer. These models fit the product, and one principle ties them together:

- **Owners never pay.** Most of the owners we interviewed have small budgets.
- **Referral fees from the implementer network.** "Get help setting this up" connects owners to local helpers, and we take a fee per completed setup.
- **Partnerships** with SBDCs, SCORE or state agencies, which already pay to help small businesses adopt technology.
- **Never sell ranking.**

> "The day a vendor can pay to rank higher, the trust score is worthless. Neutrality is the product."

*Affiliate fees from vendors are also possible, but only if they're disclosed and kept away from ranking. Expect a follow-up question about that conflict if we mention them.*

**Our answer:** _(fill in)_

## 5. "Does this scale beyond 42 tools and five industries?"

> "New industries and problem types are data, not code: you add a row and the whole flow picks it up. Matching owner wording to tools uses embeddings, which runs in memory now; past a few thousand tools it moves into Postgres with pgvector, which Supabase supports out of the box. The real bottleneck is human review, so the AI does the reading and the reviewer only approves or fixes, and the 90-day re-check only sends a tool back for review when something actually changed."

## 6. "What happens when the AI is wrong or down?"

> "Every AI call has a non-AI backup. If understanding the owner's words fails, keyword matching takes over. Anything the AI returns is checked against our fixed lists, and anything unexpected is thrown out. When it suggests a tool from the owner's own words, it has to quote the tool's description, and our code checks that the quote is really there. The site never breaks because of the AI."

## 7. "Did you talk to real owners? What did you learn?"

We interviewed four businesses: RJ Bentley's (bar and restaurant, College Park), Shop Made in MD (café and retail), Revo Nails & Spa, and Taqueria Habaneros. Here's how each tied to a feature:

- **RJ Bentley's:** *"I don't know if Square has AI."* That's why built-in features come first: "you already have it, just turn it on."
- **Taqueria Habaneros:** installed Toast himself and wants nothing that takes away authenticity. Owners want control, which is why every reason is shown in plain words.
- **Revo Nails & Spa:** no software at all, and the owner wasn't the one who decides. That's why there are no passwords and there's an option to get help with setup.
- **Shop Made in MD:** 15 people, and the café side eats the time (prep, ordering). They want forecasting tied to Square and spreadsheets, which is why we check what works with the software they already have.

## 8. "Aren't you unfair to new or small AI startups?"

> "New tools aren't hidden. They show with an 'Unverified' badge and the specific reason, like 'we couldn't find a privacy policy.' A startup can fix that by giving us the missing facts. The score rewards transparency, not size."

## 9. "Who are your competitors?"

> "Review sites like G2 and Capterra are built for IT buyers, and they're only reviews. AI directories list thousands of tools with no vetting. ChatGPT gives answers with no accountability. We're the only one that starts from the owner's problem, checks what software they already use, scores trust beyond reviews, and gives a setup order for tools that work together."

## 10. "What would you do with 16 more weeks?"

1. **Automatic discovery** from app marketplaces and review sites, on a schedule
2. **30-day check-ins** ("Is it saving you time?") that feed real outcomes into the scores. This is data no competitor can copy.
3. **A vetted local implementer network**
4. **SBDC and Maryland Department of Labor partnerships** for distribution
5. **A full Spanish version.** The text is translated only on screen, and English stays the source of truth underneath. Owners can already type their problem in Spanish and get matched today.

## 11. "What's the hardest problem you haven't solved?" / "What didn't work?"

This is a good chance to be candid:

> "Vague problems. One of you typed 'I run a bakery and I'm losing money.' We didn't have a match, so it went into our Owner Asks queue for an admin to act on. That's the right safety behavior, but the next step is helping owners turn a vague worry into a specific problem we can solve."

*If we ship the bakery fix before the presentation, say instead: "…we've since fixed that, and the Owner Asks loop is how we found it."*

## 12. "What does it cost to run?" / "What about owners' privacy?"

- **Cost:** the AI calls use a small, cheap model, and matching by meaning costs fractions of a cent per search. **Check the actual spend on the admin demo panel's credit meter before the presentation, so we can quote a real number:** _(fill in)_
- **Privacy:** owners don't create a password or give an email unless they want to keep their account. We store their answers and saved tools, and nothing else.

---

## Backup answers

- **"Why so many admin features in a hackathon?"**

  > "Anyone can make an AI list tools. The hard part is trust: who checked this tool, and when. The admin side is how a person stays in the loop, so the AI never puts anything in front of an owner without a person signing off."

  *Proof: a judge's own test session went straight from the owner flow into admin and used paste-a-link.*

- **"Can owners use it in Spanish?"**

  > "They can type their problem in Spanish today and get matched. A full Spanish version of the site is designed and in our 16-week plan."

  *Only show Chrome's "Translate this page" live if we've tested clicking around after translating; it can break pages.*
