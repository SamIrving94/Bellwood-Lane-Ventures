# Operational health sweep (second sweep)

_Read-only. Written 13 Dec 2026 (Sunday), about 07:00 to 08:00 UTC._
_Nothing was changed in the repo, the database, Vercel, PostHog or any ad account. No script in `scripts/` was run. No paid API was called._
_No seller names, phone numbers, emails or addresses are in this file. Counts only._
_New findings only. It does not repeat `reports/Kept product and business improvements.md` (8 Dec) or the known auction-scan and Gazette findings._

## How things were checked

| Source | What it can and cannot show |
|:--|:--|
| **Vercel runtime logs** (`get_runtime_logs`, `get_runtime_errors`) | Only lines the code prints (`console.*`, `log.*`). **No HTTP status and no response body.** A cron that prints nothing leaves no trace, so "no lines" means "no error was printed", not "it worked". Logs reached back to about 27 Nov. |
| **Repo code** | Read at branch `ccr-395e4fe8-sxqyft` (master's last commit is 5 Dec). |
| **GitHub REST** (`gh api`) | Open PRs, check runs, commit statuses. |
| **PostHog SQL** (read-only) | Google Ads and Meta tables synced into PostHog; the PostHog inbox. |

Tags used below: **[Log]** a dated production log line. **[Code]** read in the repo. **[Inferred]** my reading, not checked.

Projects: `bellwood-api` (crons), `bellwood-web` (public site), `bellwood-app` (dashboard). A fourth, `kept-plugin`, shows on PR statuses but not in the Vercel project list I could read.

---

## 1. Cron by cron (27 in `apps/api/vercel.json`)

Window: 6 Dec 07:10 to 13 Dec 07:10 UTC unless stated. "Lines" = log lines under that path in 7 days.

| Cron | Schedule (UTC) | Lines | What the logs and code show |
|:--|:--|--:|:--|
| `lead-appraise` | daily 07:50 | 206 | **Broken for every lead.** Ran with work on 6, 7, 9, 12 Dec (2 + 2 + 1 + 5 = 10 leads). For 10 of 10: PropertyData `/sold-prices` radius call "timed out after 10000ms"; Land Registry postcode feed "HMLR PPD API 403"; Land Registry sector lookup failed ("SPARQL 429" or "aborted"). See finding A. |
| `deep-appraisal` | daily 08:30 | 12 | Ran with work on 9 Dec only (4 properties). All 4: "HMLR PPD API 403", "HMLR HPI API 404", "No EPC records found". So the model was told "You have NO comparables" each time (`packages/valuation/src/deep-appraisal.ts:268-283`). |
| `avm-backtest` | 28th 06:00 | 75 (on 28 Nov) | **75 of 75 lines are "address fetch failed … (HMLR PPD API 403)".** See finding B. |
| `meta-leads-sync` | :05, :35 | 6 | Works. 3 leads alerted (8 Dec 11:35, 9 Dec 07:05, 10 Dec 08:35), 2 emails each. All 3 came from this sweep. `/webhooks/meta-leads` printed nothing in 14 days. See finding E. |
| `google-sync` | :10, :40 | 1 | One line: Google returned a 502 on 9 Dec 20:10. So **Google is connected** in production. No other failures printed. |
| `google-daily` | daily 06:40 | 0 | No failure printed. Output not visible. |
| `provider-health` | daily 06:45 | 14 | Runs daily. Spends 2 PropertyData credits a day on `/uprns` (about 60 a month) as its key check. |
| `agent-prospecting` | Mon 08:30 | 16 | Ran 7 Dec. 16 `/agents` cache hits, 0 credits. Still builds a weekly estate-agent prospect list and drafts outreach for a channel hidden since 11 Oct (`route.ts:24-36`). No report email was sent (no "[@repo/email] sent" line). |
| `auction-scan` | Mon 08:00 | 10 | Known. Not repeated. One extra line: the lot-extract model call failed its schema on 7 Dec (`auction_lot_extract`, first seen 13 Sep, last 7 Dec). |
| `quote-ops` | every 30 min | 0 | Selects only `source: 'agent_quick_form'` (`route.ts:43-45`). That form is hidden, so it runs 48 times a day with nothing to do. [Code] |
| `pipeline-appraise` | daily 07:15 | 0 | No AVM lines at all, so it valued nothing in 7 days. By design it skips enquiry cards (`route.ts:32-38`). |
| `pipeline-outreach` | daily 07:30 | 0 | No send lines. Needs an active `OutreachCampaign`. Output not visible. |
| `pipeline-summary` | daily 08:00 | 0 | No failure printed. Output not visible. |
| `sla-alerts` | daily 09:00 | 0 | No failure printed. (Its 2-day rule is in the earlier report.) |
| `legal-chaser` | weekdays 09:30 | 0 | Only acts on deals at `under_offer` or `exchanged`. Output not visible. |
| `overnight-research` | daily 05:30 | 0 | No failure printed. |
| `marketer-daily` / `-weekly` / `-monthly` | daily 07:45 / Sun 18:30 / 1st 08:00 | 0 | No failure printed. Each files founder cards. Output not visible. |
| `weekly-patterns` | Sun 18:00 | 0 | No failure printed. |
| `event-poller` | every 30 min | 0 | No failure printed. |
| `ch-stream` | every 30 min | 0 | No failure printed. It records a heartbeat even when it skips for a missing key (`route.ts:60-72`), so I cannot tell if `CH_STREAM_KEY` is set. |
| `pipeline-sync` | :10, :40 | 0 | No failure printed. |
| `guide-research` | Sat 06:00 | 0 | No failure printed on 12 Dec. Whether a draft was made, or any guide published, is in the database. |
| `watchdog` | hourly | 0 | Prints nothing by design. See finding G. |
| `keep-alive`, `rate-limit-sweep` | daily | 0 | Nothing to report. |

**Runtime error clusters, 7 days:** `bellwood-api` 1 (the auction model call above). `bellwood-web` 0. `bellwood-app` 0.

**Region:** every `bellwood-api` log line says `region=iad1` (US East). Every `bellwood-web` and `bellwood-app` line says `region=lhr1` (London). No region is set in any `vercel.json`.

---

## 2. Findings in detail

### A. The automatic valuation produced nothing for 10 of 10 leads in the last week

- **[Log]** `/cron/lead-appraise`, 6 to 12 Dec. Counts over 7 days: "falling back to HMLR comps … /sold-prices timed out after 10000ms" = 10. "market signals unavailable" (one per lead) = 10. "sector lookup failed" = 10. "HMLR PPD API 403" = 12 (two kinds of call).
- **[Log]** Also 4 such timeouts on 27 to 30 Nov. So this is not one bad morning.
- **[Code]** The ladder is: PropertyData radius comps, then Land Registry postcode, then Land Registry sector, else `InsufficientEvidenceError` (`packages/valuation/src/base-valuation.ts:440-512`). With all three empty the lead is "declined (no evidence)" and waits 7 days before a retry (`apps/api/app/cron/lead-appraise/route.ts:33-36`).
- **[Code]** The cron then records a **healthy heartbeat** with a note like "appraised 0/5, 5 declined" (`route.ts:466-468`). The watchdog stays green.
- **[Code]** Cause of the first failure: the radius call asks for 100 comps (`packages/valuation/src/distance-comps.ts:108-112`) and uses the 10-second default (`packages/property-data/src/propertydata.ts:31`). Two other slow endpoints were already given 30 seconds for the same reason (`propertydata.ts:1018`, `:2908`).
- **[Log]** The same call from the public site (London region) returned in about 5 seconds on 11 Dec 11:08. From the cron project (US region) it timed out 10 times out of 10.
- **[Inferred]** The 10 leads were declined rather than valued. No "[cron/lead-appraise] failed for" line was printed, which fits the declined path. The stored result is in the database, which I could not read.
- **Answer to an open question in the 8 Dec report:** the "using synthetic" line cannot reach a stored valuation. `realTransactions(...)` strips placeholder rows before comps are built (`base-valuation.ts:402-411`), the scorer ignores them (`packages/scouting/src/scorer.ts:410-415`), and the deep appraisal only prints real rows (`deep-appraisal.ts:263-283`). [Code]
- **Each failed attempt still spends** about 3 PropertyData credits (`/sold-prices`, `/demand`, `/agents`). [Log]

### B. The valuation backtest cannot read, and it marks its failures as done

- **[Log]** `/cron/avm-backtest`, 28 Nov 2026 06:01 UTC: 75 lines, all 75 "address fetch failed for <postcode> (HMLR PPD API 403)".
- **[Code]** The adapter swallows the error and returns `[]` (`packages/property-data/src/hmlr.ts:361-366`). The cron's `try/catch` therefore never fires, `hmlrErrors` stays 0, and the guard `if (sales.length === 0 && hmlrErrors > 0) continue;` never skips (`apps/api/app/cron/avm-backtest/route.ts:129-139`).
- **[Code]** So each snapshot is stamped `lastCheckedAt: now` as if its postcode had been read and no sale found (`route.ts:166-170`). The run then records a healthy heartbeat and a card "too few to read yet" (`route.ts:271-274`, `_lib/avm-backtest.ts:254`).
- **Why it matters:** the founder rule is that the valuation method stays frozen until the backtest gives a reading (CLAUDE.md; `docs/DECISION-STACK.md:164-170`). On this evidence it cannot give one while that feed returns 403.
- The same 403 hits the public site in London (11 Dec 11:08), so it is not a US-region block. [Log]
- I could not test the Land Registry address myself. This session's network blocks `landregistry.data.gov.uk`.

### C. Three free government feeds fail on every call

| Feed | Failure | Count, 7 days | Used for |
|:--|:--|:--|:--|
| Land Registry Price Paid JSON (`hmlr.ts:15`) | 403 | 14 of 14 properties (16 lines) | Postcode comps (AVM step 2), the backtest, deep appraisal |
| Land Registry House Price Index JSON (`hmlr-hpi.ts:20`) | 404 | 14 of 14 | The trend part of the valuation |
| EPC register search (`epc.ts:296-319`) | "No EPC records found" | 14 of 14 | EPC rating, age band, type |

- **[Log]** Counts are from `lead-appraise` and `deep-appraisal`. The public site shows the same three lines on 11 Dec.
- **[Inferred]** The EPC result may be a bad address match rather than a dead feed (the search sends the free-text address). 14 misses out of 14 on listed London homes is not plausible as "no certificate".

### D. Market signals have never worked: the radius is not a whole number

- **[Log]** Every valuation prints `422 … "Invalid radius (miles): must be an integer between 1 and 200 inclusive"` twice. 20 lines in 7 days on the cron project, and the same on `/api/quote` on 11 Dec.
- **[Code]** `getSubjectMarketSignals` defaults `radiusMiles` to `0.25` (`packages/property-data/src/propertydata.ts:1592`). The only caller passes no radius (`packages/valuation/src/index.ts:523`).
- A comment at `propertydata.ts:1593-1597` records the previous bug in the same function (too many lists, fixed 21 Oct). The radius error replaced it.
- It is display-only, so no valuation number is wrong. The "days on market, price cuts, distress nearby" panel is always empty.

### E. Meta's instant alert is not live. Every Meta lead waits for the half-hour sweep

- **[Log]** All 3 Meta leads in the last 14 days were alerted from `GET /cron/meta-leads-sync`, at :05 or :35. `POST /webhooks/meta-leads` printed nothing, and it logs every lead it handles (`apps/api/app/webhooks/meta-leads/route.ts:94`).
- **[Log]** No "webhook setup failed" line in 14 days.
- **[Inferred]** So either `META_APP_ID` / `META_APP_SECRET` are not set (setup is skipped silently, `meta-leads-sync/route.ts:61-66`) or the Meta app is still in Development mode. `docs/META-LEADS.md` Part 2 says Development mode sends no instant alert.
- Cost: up to 30 minutes before the "call now" email, on the channel the 8 Dec report found cheapest.
- **[Log]** No Meta lead alert since 10 Dec 08:35. Meta spend fell from £29.75 (6 Dec) to £7.50 (12 Dec).

### F. Website enquiry copies go to one address on the old domain

- **[Log]** `bellwood-web`, `POST /api/quote`, 4 enquiries in 7 days (7 Dec 11:07, 7 Dec 22:45, 8 Dec 15:09, 11 Dec 11:08). Each sent 2 emails: one to the seller, one founder copy to **a single address at `bellwoodslane.co.uk`**.
- **[Code]** The code default is a Kept address (`packages/deal-updates/src/index.ts:280-282`). So `BELLWOODS_FOUNDER_EMAIL` is set on `bellwood-web` to the old-domain address.
- **[Log]** The dashboard project sends the same kind of copy to a Kept address (1 Dec). Meta lead alerts go to two Kept addresses. So the three projects disagree.
- Not checked: whether the old-domain mailbox is read or forwarded. The email log only reads Kept Workspace mailboxes (CLAUDE.md).

### G. The watchdog watches 11 of 27 crons, and green does not mean working

- **[Code]** `CRON_MAX_STALENESS_HOURS` lists 11 crons (`apps/api/app/cron/_lib/heartbeat.ts:38-63`).
- **[Code]** 13 scheduled crons record no heartbeat at all: `meta-leads-sync`, `pipeline-sync`, `quote-ops`, `event-poller`, `auction-scan`, `agent-prospecting`, `overnight-research`, the three `marketer-*`, `weekly-patterns`, `rate-limit-sweep`, `keep-alive`. The first two are the safety nets for paid leads.
- **[Code]** A watchdog alarm is a dashboard card only (`watchdog/route.ts:72-92`). No email.
- **[Code]** A heartbeat is recorded on "ran", not on "produced something" (findings A and B). The repo's own lesson says the same: "Heartbeat-green is not lead-green" (`docs/LEARNINGS.md`).

### H. The dashboard's Guide page crashes

- **[Log]** `bellwood-app`, `GET /guide`, 29 Nov 16:47 and 4 Dec 17:33, two different deployments: "Functions cannot be passed directly to Client Components", 5 lines per request.
- **[Code]** `apps/app/app/(authenticated)/guide/page.tsx:99` (a server component) passes `icon={t.icon}` to the client component `TourCard` (`tour-card.tsx:1, 26`). Five tours, five errors. The file was last changed on 15 Nov, so it is still broken on master.
- "Guide" is in the sidebar (`components/sidebar.tsx:111`).

### I. An open, unauthenticated endpoint can create pipeline cards

- **[Code]** `apps/api/app/intake/route.ts`: "Public seller intake endpoint — no auth required". A POST with four fields creates a live `Deal` (`source: 'intake_form'`). No auth, no rate limit, no Zod. Two TODOs at lines 64-65 for the confirmation and the alert it never sends.
- **[Code]** Nothing in the repo calls it. **[Log]** No lines under `/intake` in 7 days.

### J. Ad spend since the 8 Dec report (update, PostHog SQL on the synced ad tables)

| Day (Dec) | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|:--|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Google £ | 15.84 | 15.15 | 8.68 | 35.84 | 108.57 | 198.73 | 74.14 | 69.29 | 74.04 | 19.92 | 77.93 | 55.31 |
| Google clicks | 3 | 4 | 2 | 5 | 9 | 12 | 4 | 7 | 10 | 3 | 6 | 5 |
| Google conversions | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 |

- Google 1 to 12 Dec: **£753.44, 70 clicks, about £10.76 a click.** 9 to 12 Dec alone: **£227.20**.
- The campaign's daily budget is **£50** (`googleads_campaign_budget`). Spend was above £50 on 7 of 12 days.
- Meta 6 to 12 Dec: £138.31.
- **Both platforms, 6 to 12 Dec: about £708.** In the same 7 days the logs show **4 website enquiries** (all sources) and **3 Meta form leads**.
- Google recorded **3 conversions on 11 Dec**. The site logged **1 enquiry** that day. The synced table lists 5 enabled actions marked as primary goals, two of them form *starts* ("Sell Form Started", "situation_form_started") filed under the category `SUBMIT_LEAD_FORM`. **[Inferred]** one enquiry is being counted more than once, or starts are being counted as leads.
- The synced `googleads_conversion_action` table still shows all 8 actions with "counted = false". It may lag the ad account.

### K. Deal profit can already be recorded. What is missing is narrower than the 8 Dec report said

- **[Code]** `Deal` has `acquisitionPricePence`, `acquiredAt`, `refurbCostPence`, `legalFeesPence`, `otherCostsPence`, `exitPricePence`, `exitedAt`, `realisedProfitPence` (`packages/database/prisma/schema.prisma`, `model Deal`).
- **[Code]** A panel on each deal records them (`apps/app/app/(authenticated)/deals/[id]/deal-economics-panel.tsx`, `apps/app/app/actions/deals/record-economics.ts`). A **Book** page in the sidebar rolls them up: money in, realised profit, return, win rate (`apps/app/app/(authenticated)/book/page.tsx`).
- **Missing, exactly:**
  1. **The offer is not frozen.** `ourOfferPence` is one field that "Generate offer" overwrites (`apps/app/app/actions/deals/generate-offer.ts:130`). There is no record of the written offer the seller was sent, so "offer made vs price paid" can be lost.
  2. **Days held** is not shown (both dates are stored).
  3. **Finance cost** has no field of its own. It sits inside "other costs".
  4. **No funnel report** (enquiry, call, viewing, offer, completion). It is in the open draft PR #202.
- Whether any deal has figures in it: database, not read.

---

## 3. Open pull requests (20) and branches (106)

Read 13 Dec via `gh api`. "Checks" = GitHub `build` check plus the Vercel deploy statuses.

| PR | Title (short) | Opened | Draft | Checks |
|--:|:--|:--|:--|:--|
| 203 | Scout: probate notices, plus research | 8 Dec | draft | pass, mergeable |
| 202 | Pipeline: Call/WhatsApp, search, Numbers | 5 Dec | draft | pass, mergeable |
| 188 to 197 (10) | Dependabot bumps | 1 Dec | ready | `build` passes; **`kept-plugin` deploy fails on all 10** |
| 186 | Analytics: stop counting our own visits | 29 Nov | draft | pass, mergeable |
| 185 | Research: AI tools for ads | 29 Nov | draft | pass |
| 184 | Remove unused Anthropic dependencies | 29 Nov | draft | pass, mergeable |
| 175 | Capital partner pack (dark) | 28 Nov | draft | pass |
| 153 | Offer letter: match the site's promises | 17 Nov | draft | pass, **merge conflicts** |
| 93 | Volume-book marketing pack | 28 Aug | draft | no status (stale) |
| 89 | Propensity curves | 27 Aug | draft | no status (stale) |
| 5 | Bump pnpm/action-setup 4 to 6 | 3 Jun | ready | no status (stale) |

- **Dependabot security alerts are switched off** for the repo (GitHub API: "Dependabot alerts are disabled for this repository"). Version bumps are on; vulnerability alerts are not.
- New here (not in the 8 Dec report): #184, the 10 Dependabot PRs and their shared `kept-plugin` failure, #89, #93, #5, and the conflicts on #153.

---

## 4. Smaller observations (not ranked)

- `POST /settings/scouting` on the dashboard hit "Task timed out after 300 seconds" once, 29 Nov 20:11. `triggerScoutNow` awaits the whole scout with no timeout (`settings/scouting/areas-actions.ts:646-668`); the sibling action waits 60 seconds and reports "started" (`settings/scouting/actions.ts:253-268`).
- `[@repo/ai/claude] no API key for routed model — returning null` on `/api/quote` (11 Dec). Already in the 8 Dec report.
- The dashboard printed **no log line at all in 7 days** (6 to 13 Dec). The week before it printed 13. I cannot turn that into a usage figure: most dashboard actions print nothing.
- PostHog inbox holds 3 reports, all unclaimed: the form dead-end (29 Nov), the Google Ads gap (7 Dec, updated 10 Dec) and "posthog-js is 230 releases behind" (9 Dec).
- `bellwood-api` has Vercel sign-in protection on everything except custom domains, and it has no custom domain. The code comment says the public alias is open (`_lib/self-origin.ts:17-22`). I did not test it.

---

## 5. Tried and could not check

- **The database.** The `bellwood` connector failed to start. So: stored valuations, heartbeat notes, founder cards, guides drafted or published, deal figures, call bookings.
- **Vercel environment variable names.** The API returned 403 (no permission). Every "is X set?" answer here is from log lines.
- **Cron HTTP status and response bodies.** The runtime-log tool returns printed lines only.
- **Logs older than about 27 Nov.**
- **The Land Registry feeds directly.** This session's network blocks the host.
- **Whether the old-domain mailbox is read.** Would need a lookup that names the company.
- **The Meta app's mode, and the Meta and Google ad accounts themselves.** Read through PostHog's synced copies only.
- **The `kept-plugin` Vercel project.** Not in the project list I could read.
- **Docs with open decisions.** I checked them against the six note files of the first sweep and found no open item those notes had missed, apart from what is above. I did not re-list theirs.

## 6. Second check by the main session (13 Dec 2026)

Re-checked directly, not taken from the sweep above.

- **Google Ads spend (J, ranked 1): confirmed.** Same PostHog table, summed again: £753.44 and 70 clicks for 1 to 12 Dec; £227.20 for 9 to 12 Dec; over £50 on 7 of 12 days; 3 conversions, all on 11 Dec. No duplicate rows. Caveat: Google may spend up to twice the daily budget on one day and evens it out over the month, so a day over £50 is not a fault on its own. The £50 budget figure was not re-checked.
- **Enquiry copy address (F): code confirmed.** The default is a Kept address (`packages/deal-updates/src/index.ts`, `getFounderEmail`). The log lines themselves were not re-read.
- **Valuation waits 7 days after an empty result (A): code confirmed.** `/sold-prices` has no longer timeout; two other endpoints have 30 seconds.
- **Backtest stamps failed rows (B): code confirmed.** The adapter returns `[]` on any error, so the cron's error count cannot rise. Worst case in the code: a snapshot can be marked `expired` without its postcode's sales ever being read.
- **Watchdog list (G): confirmed, 11 crons.** The new `auction-unsold` cron added on this branch records no heartbeat either. `apps/api/vercel.json` now has 28 crons.
- **Guide page (H): code confirmed.** A server page passes an icon component to a client component.
- **Open intake endpoint (I): confirmed.** `apps/api/app/intake/route.ts` creates a `Deal` with no sign-in and no validation.
- **Market signals radius (D): code confirmed.** Default `0.25`.
- **Offer overwritten (K): code confirmed.** `generate-offer.ts` writes `ourOfferPence` each time.
- **Not re-checked:** the log readings behind A, B, C, E and the US region; the pull request table; the two agent-channel crons.
