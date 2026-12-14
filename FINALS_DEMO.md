# Finals demo: the 5-minute cut

The demo is Tue Nov 17, 7:15pm in VMH 1505: **5 minutes of live demo**, then 7 minutes of questions (see `FINALS_QA.md`). Aim for **4:30** so there's time to spare.

## The rule for cutting

Show only what other teams don't have. Every finalist can show "describe a problem, AI suggests tools," and many of them built it with the same AI help we used. What sets us apart:

1. **Trust you can check:** a score computed by code, not by AI, with every source linked.
2. **A plan, not a list:** tools that work together, in a setup order, with a total cost.
3. **A person in the loop that learns from real owners:** when an owner asks for something we don't have, it reaches an admin, who finds a real tool and approves it, and the next owner gets an answer.

Everything else (compare, vendor portal, own-words matching, closest business type, My tools, How to get started, /help) is held back for the questions.

## The story

Close on a judge's own request. Last Thursday, one of the judges typed a problem we had no tool for. We end the demo by closing that loop live: their request → Owner asks → search → approve → the owner flow now has an answer.

**Which request to use:** *"Translate job instructions and safety notes into Spanish for my crew."*
- It's concrete, so the search finds real tools for it.
- It fits the HVAC story (a crew in the field), and it touches Spanish speakers, a topic judges care about.
- Don't use "I run a bakery and I am losing money." It's too vague for the search to find a clear tool, and our fix now matches it to "which items make me money," so it's no longer a dead end.

**Which tool to add: pick the first of these that's in the results.** The live web search drifts: UnDesked was in 6 of 6 searches on the afternoon of Nov 17 and in 0 of 8 two hours later. So there's a ranked list, measured after the `a4a1c54` fix (3 live searches, each site read twice, owner search run 3 times per read):

| Pick | Tool | In the search | Shown to the owner after approval |
|---|---|---|---|
| **1st** | **Whale Auto-Translate** (usewhale.io) | 3 of 3 | **6 of 6** |
| **2nd** | **Otuvy Frontline Translation** (otuvy.com) | 3 of 3 | **6 of 6** |
| **3rd** | **UnDesked AI Translation Engine** (undesked.com), if it appears | 0 of 3 then; 6 of 6 earlier | every time in earlier tests |
| Avoid | SOPX | 3 of 3 | 3 of 6 |
| Avoid | Coplain Document Translator | 3 of 3 | 2 of 6 |
| Avoid | Azumuta | 3 of 3 | 0 of 6 |

Tools to avoid get turned down by our AI check, because their descriptions don't clearly say they translate.

**Go by the website link under each result, not the name.** The search names tools from the page it found, and the names change between runs. For example, Whale showed as "Auto-Translate" and Otuvy as "Frontline." If the name in the review form looks odd, fix it before Approve (e.g. "Whale Auto-Translate"). LadiDone (ladidone.com) sometimes appears too; it's untested, so skip it. **Run one search right before you leave** to see which of the top three appear tonight.

## Run of show

| Time | Screen | What to do | What to say |
|---|---|---|---|
| 0:00–0:20 | Home | — | "A 55-year-old HVAC owner, on his phone at 9pm, scared of getting scammed. He doesn't need more AI tools. He needs to know which ones to trust." |
| 0:20–1:10 | Owner window | Tap **missed calls + booking** → **QuickBooks + Google Calendar** → budget → **home services** | "Four taps, plain words, no account needed." |
| 1:10–1:45 | Results | Point at one card, then **tap its trust score open** | "What it does, what it costs, can I trust it. No AI in this score: it's code, with every source linked. Reviews only count from independent sites." |
| 1:45–2:10 | Stack | Show the set-up order and the total cost | "Owners need tools that work together, so we give them a plan, not a list." |
| 2:10–2:25 | Admin tab 2 → **Owner asks** | Point at the judge's request (dated Nov 12) → **Search for tools**. It opens Find new tools in that tab. | "Last Thursday, one of you typed this, and we didn't have an answer. Every time we can't help an owner, it lands here. One click searches the web for real tools, live." |
| 2:25–2:40 | Owner window (while it searches, ~7s) | Start a new search → paste the sentence → **Or just add this, in my own words** → results | "Here's what you got: we don't guess, so we told you we'd look for one." |
| 2:40–3:10 | Admin tab 2 | Results are in → **+ Add to Requests** on **Whale** (else Otuvy, else UnDesked). It reads their site for ~15–20s. | Talk over the wait: "It only adds tools that came from real search results, skips ones we already have, and now it's reading this one's website to fill in our form." |
| 3:10–3:40 | Review form | **Added. Review it →** → point at the filled-in form → **Business types: tick Home services** → leave "Problems it solves" empty → **Approve** | "A person decides who it's for, and nothing goes live until a person approves it. The AI can never put a tool in front of an owner by itself." |
| 3:40–4:15 | Owner window | New search → paste the same sentence → **Or just add this, in my own words** → **the tool you approved comes up**, with "Why it might help" and its trust score | "Same question, and now there's an answer. It's marked Unverified: it's new to us and we couldn't confirm the company yet, so we say so instead of hiding it." |
| 4:15–4:30 | — | Close | "AI finds and reads, a person approves, code scores. Every owner who can't find help makes it easier for the next one. That's what 16 more weeks builds on." |

If you're running long, shorten the owner flow and the stack. **Never cut the ending.**

## ⚠ The steps that make or break the ending

1. **Tick Business types: Home services (or Any business) before Approve.** The AI leaves it empty for this tool, because translation isn't one of our categories. A tool with no business types is hidden from an owner who picked one. **Without the tick it never shows; with it, it showed every time.** The form also won't approve without it.
   - **Leave "Problems it solves" empty.** None of our problems is about translation. A tool with no problem isn't listed under any problem card; owners find it from their own words, which is exactly this story.
2. **Either button works for the sentence:** "Find matching tasks" or "Or just add this, in my own words." Since the `b25c6db` fix, "Find matching tasks" says nothing fits and keeps the owner's words. Before that fix, it ticked "staff scheduling." If you see that tick, the new version isn't live yet; untick it and use "Or just add this, in my own words."
3. **Pick Whale, else Otuvy, else UnDesked** from the results. Not SOPX, Coplain or Azumuta (see above).
   - **Check the description in the review form before Approve:** it should say the tool translates. If it doesn't, the owner search won't show the tool. Add a few words from the tool's own page, such as "translates instructions into Spanish," then approve.
4. **Never leave the Find new tools page while it's working.** Switching tabs or windows is fine; clicking to another page in that same tab loses the results.

## Windows and tabs

| Window | Signed in as | Tabs |
|---|---|---|
| Normal Chrome | Your admin account | Tab 1: anything you want to show while waiting (Requests, a tool page)<br>Tab 2: Owner asks → becomes Find new tools after the click. Don't click away from it while it works. |
| Chrome incognito, opened fresh | Nobody (a brand-new owner) | The owner flow |

- Tabs in the same browser share one login, so every admin tab is the same account. **Don't sign out in any of them**, because that signs out all of them.
- Don't run the owner flow in the admin window: owner pages send an admin to the admin area.
- Copy the judge's sentence to the clipboard before you start.
- Have a phone hotspot ready in case the venue wifi fails.

## Timings (measured)

| Step | Time |
|---|---|
| Search for tools | about 7 seconds |
| + Add to Requests (reading their site) | 14–19 seconds |
| Approve | instant |

## Rehearsing, then resetting

There are two separate commands. Each one shows what it would remove first; add `--yes` to actually do it.

**1. Reset the tool,** so the search treats it as new again and you can Add and Approve it again. The search skips a website that appears in tools, companies or review requests, so this removes all three for that website:

```
npm run reset-tool -- usewhale.io           # shows what would be removed
npm run reset-tool -- usewhale.io --yes     # removes it
```

Use the website of whichever tool you approved: `usewhale.io` (Whale), `otuvy.com` (Otuvy) or `undesked.com` (UnDesked).

**2. Clear an Owner ask by its text,** so typing the same words as the owner adds it again. The app skips an exact repeat typed within a day, so the old entry has to go first:

```
npm run clear-owner-ask -- "Translate job instruction(s) and safety notes into Spanish for my crew"          # shows matches
npm run clear-owner-ask -- "Translate job instruction(s) and safety notes into Spanish for my crew" --yes    # removes them
```

It matches the exact text, ignoring capital letters and extra spaces.

**Rehearse with your practice sentence**, the one with "instruction(s)," and click **Search for tools** on *that* entry. The judge's Nov 12 entry is spelled differently ("instructions"), so clearing your practice sentence never touches it. Leave the judge's entry alone so it stays under **New** for the stage. If it gets clicked by accident, it moves to **Searched**; ask Claude to set it back to New.

After every rehearsal, run both commands. Then do it once more right before you leave, and check two things: Owner asks shows only the judge's Nov 12 entry, and `reset-tool` says "Nothing to remove" for all three: `usewhale.io`, `otuvy.com` and `undesked.com`. Rehearse with a timer **at least 3 times**.

## Fallbacks

- **None of the top three is in the results:** add one with **Add from a link** on the same page. Use `https://usewhale.io/product/features/auto-translate/` (Whale) or `https://www.otuvy.com/post/translation-with-otuvy-speak-productivity-in-any-language` (Otuvy). Note: Add from a link doesn't get the search hint, so check that the description says it translates before you approve.
- **It doesn't come up for the owner after approval:** check that Home services is ticked. If it is, search again as the owner once; the AI check can occasionally say no. If it still doesn't show, edit the description so it plainly says it translates into each worker's language.
- **Wifi or the AI is down:** the RootControl request a judge added on Thursday is still pending in the queue. *"One of you added this tool last week. Let's approve it live."*

## Held for questions (have these tabs ready)

- Compare (side by side)
- Own-words matching ("matched from your words") and closest business type ("Dental office")
- Paste-a-link to add a tool
- Vendor portal and company claims
- The 90-day re-check and automatic discovery
- My tools, saved plans and history
- How to get started (the three paths), "what it can see," and /help
- Owners can type their problem in Spanish

## Last stable point (in case we need to undo)

**Last stable commit: `0b312f0`**, "data: researched company facts, independent reviews, security and privacy for every seeded tool" (Nov 9). This is what the live site ran before the Nov 17 changes below were pushed.

Pushed on Nov 17, newest first:

| Commit | Change |
|---|---|
| `a4a1c54` | "+ Add" from a search tells the site reader what the owner was looking for, so descriptions say "translates" when the pages show it |
| `01fd4f0` | A tool's "Problems it solves" can be empty (found only from owners' own words) |
| `0c2d8c9` | Review form says "Any business" instead of "Something else" |
| `b25c6db` | When the AI says nothing fits, keep the owner's words (keywords no longer override it) |
| `c5508e1` | Split the demo reset into `reset-tool` and `clear-owner-ask` (scripts only; doesn't change the site) |
| `3235261` | Reset script tweak (scripts only) |
| `4e5c17f` | Reset script added (scripts only) |
| `9169385` | AI-written descriptions keep hyphens ("step-by-step") |
| `adf12bc` | Broken AI answers get repaired (up to 3 quick fixes) instead of re-running the whole call |
| `c0083b7` | "Losing money" → sales insights; bakery, food truck, etc. → closest business type |
| `1cf91be` | Reviews get full credit at 150 |

**To undo, fastest first:**
1. **Vercel dashboard → the project → Deployments.** Find the deployment for `0b312f0` → **⋯ → Instant Rollback**, which is called **Promote** on some plans. The live site goes back in seconds, and the code in git stays untouched.
2. **Undo one change in git:** `git revert <commit>` (for example `git revert 1cf91be` to undo only the review change), then push. Vercel deploys the result.
3. **Undo everything in git:** `git revert --no-edit 0b312f0..main`, then push. This adds commits that undo the changes and doesn't erase history.

Undoing a code change doesn't touch the database. The review change only alters how scores are calculated, so no data needs fixing.
