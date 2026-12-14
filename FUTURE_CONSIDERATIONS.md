# Future considerations

Product questions and edge cases we discussed but chose not to build yet, with the trade-offs, so a product team can pick them up. Each one notes what we do today.

---

## Matching and recommendations

### 1. Suggest missing problem tags to admins (recommended next)
**Today:** when an owner picks a preset problem, tools come only from the problems each tool is tagged with (reviewed by a person). A tool whose description clearly fits a problem, but isn't tagged for it, never shows up for that problem.
**Idea:** compare each tool's description with each problem's label and keywords (the same embeddings we use for own-words matching). On *Data quality*, show suggestions like "Jobber might also cover *Making the staff schedule is a headache* (0.41). Add it?" One click adds the tag.
**Why we like it:** fixes the data once, keeps owner results fully rule-based and repeatable, and fits "AI finds, people approve".
**Effort:** about an hour, plus a calibration run for its own cutoff.

### 2. Fill thin results for preset problems with "might also help"
**Today:** if a preset problem has fewer than 3 tools for someone's business type (or none), they see what there is, or "we haven't checked a tool for this yet".
**Idea:** when results are thin, run the own-words matching (embeddings + AI check) against untagged tools and show confirmed ones under that problem, labeled "matched from your words".
**Trade-off:** fills gaps right away, but brings AI-picked tools into the main results, where "rules decide" matters most, and repeats the check on every search instead of once. If we do #1 well, this becomes mostly unnecessary.

### 3. Suggest a preset problem when someone's own words clearly match one
**Today:** if an owner types a problem and taps "Or just add this, in my own words" without "Find matching tasks", it's treated as their own problem. Own-words matching then usually finds the right tools anyway (e.g. "i miss calls while I work" finds AI receptionists), shown as "matched to what you wrote".
**Idea:** run the classifier on own-words problems and, if one maps to a preset problem, add "This sounds like “I miss calls while I'm working”. See our full results for it →", which switches it to the preset problem and its full ranked list, labels and plan.
**Why we held off:** the matched tools usually overlap with that list, so it mostly sends the owner to another list of similar options. It was built and tested, then removed. Worth revisiting if owners often skip "Find matching tasks", or if we want own-words problems to count toward the step-by-step plan.

### 4. Re-calibrate the own-words cutoff as the catalog grows
**Today:** cutoff 0.33 (`config/matching.json`), set from `npm run calibrate-matching`: wrong matches scored at most 0.285, real ones mostly 0.34+. That was measured on ~40 tools.
**Idea:** re-run the calibration at 100 and 300 tools, add real owner sentences from *Owner asks* to the test set, and adjust. Consider storing tool embeddings in the database (pgvector) once the catalog is large; today they're cached in memory and rebuilt on a fresh server (a fraction of a cent).

### 5. Closest business type for saved and admin-entered businesses
**Today:** "Something else" descriptions are mapped to the closest business type in the search flow. Businesses created from the sign-up form or by an admin with "Something else" stay as "any business".
**Idea:** run the same mapping there, and show the owner the guess with a way to change it.

### 6. Remembered business type (done Nov 8)
After an owner saves a tool or plan (which quietly creates an invisible account), the next search says "We'll use the business type from your saved tools" with a **Choose a different one** button that asks the question again for that search (the old "Change it in My tools" link was a dead end, since My tools doesn't let invisible accounts edit their business; the editable card appears once they create an account).
**Decided:** an invisible account takes the latest pick right away; a real account never changes from a search (only from the business card on My tools), so a restaurant can search for an HVAC friend without changing its own profile. Budget is per search and never saved to the business.

### 7. Never show unreviewed (pending) tools to owners
**Decision:** we don't, even with a clear "not reviewed" label. Pending tools are AI drafts whose prices and terms may be wrong; our owners are busy and trusting, so a label isn't enough protection, and brand-new tools are a risk better taken by larger companies first. New tools reach owners once discovery finds them in real search results and a person approves them.

---

## Trust and data

### 8. "Why this fits you" sentences
Planned in the original design: one AI-written sentence per tool, using only database fields, cached per tool and business type. Today the reason lines come from fixed rules instead.

### 9. Results from businesses like yours
Outcome check-ins ("After 30 days, is it saving you time?") are shown as "coming soon". Collecting them and feeding them into the ranking (the `outcomes` weight is reserved at 0) is part of the 16-week plan.

### 10. Document-based vendor verification
Today ownership claims are checked by work-email domain and a written note. Business registration documents, a phone call, or a verification service would make claims much harder to fake.

### 11. Turn on the scheduled jobs
Built but off: a daily discovery search and the 90-day price re-check (`CRON_ENABLED=true` and `CRON_SECRET` in Vercel). Costs a few cents a day.

---

## Accounts and admin

### 12. Finer admin roles
Today there are full admins and a shared judges' account (full admin minus the two demo reset buttons). A real team would want reviewers who can approve but not edit, and a separate permission for deleting.

### 13. Sign-up edge cases
- If an owner with saved tools but no account signs in to an existing account ("Already have an account? Sign in" on My tools), they switch to that account and the tools saved on this device's invisible account no longer show. Merging the two on sign-in would fix it.
- If a vendor's claim or registration fails in the moment between our check and the real request (someone else claimed it first, or the connection drops), they're left with a plain business account. Rare; not worth handling for now.
- The 10-character minimum for claim proof is only enforced in the form, not on the server.
- Creating an account upgrades the invisible account in place (same account, so every saved tool, plan and answer comes along). Vendor sign-up uses the same upgrade: if someone saves tools as an owner and then signs up as a tool maker on the same device, their owner account becomes the vendor account with the owner's saved tools still attached. Harmless and unlikely; the fix is to start a fresh account for vendor sign-up when the invisible account has saved tools.

---

## Reach

### 14. Spanish and accessibility
A Spanish toggle and a full accessibility pass are in the 16-week plan.

### 15. Trusted local helpers
"Get help setting it up" collects requests today. Partnering with SBDC and SCORE advisors, then vetted local implementers, turns that into a real service.
