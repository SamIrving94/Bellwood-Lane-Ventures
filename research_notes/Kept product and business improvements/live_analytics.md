# Live analytics of the Kept public site and enquiry funnel (as of 8 Dec 2026)

Data pulled 8 Dec 2026, about 08:15 UTC. 8 Dec is a part day.

Source shorthand used in every line below:

- **PH-SQL** = PostHog project 235869 ("Default project", EU cloud, app URL `www.wearekept.co.uk`), HogQL run through the PostHog MCP `execute-sql` tool. Date range on every query: 9 Sep 2026 00:00 to 9 Dec 2026 00:00 (the 90-day window) unless a line says "last 30" (8 Nov to 8 Dec 2026). Link: https://eu.posthog.com/project/235869/sql
- **PH-Inbox** = PostHog "self-driving inbox" reports in the same project (written by PostHog's own agent, read with `inbox-reports-retrieve`).
- **PH-Ads** = Google Ads and Meta Ads tables synced into the PostHog data warehouse (`googleads_*`, `metaads_*`), queried with the same tool.
- **Vercel** = Vercel MCP, team `samjlirving-gmailcoms-projects`, projects `bellwood-web`, `bellwood-app`, `bellwood-api`.
- **Repo** = files in `/home/user/Bellwood-Lane-Ventures`.

Filters used (applies to every PostHog number unless a line says "all traffic"):

- Host = `www.wearekept.co.uk` only (drops `bellwood-web.vercel.app`: 7 pageviews, and `localhost:3011`: 2 pageviews).
- PostHog's bot flag off (`$virt_is_bot != true`). This removed 56 pageviews.
- `utm_source != 'test'` on the channel and landing-page tables (the project's own internal-traffic convention).
- "GB only" is stated where used (`$geoip_country_code = 'GB'`).
- A "session" = PostHog `$session_id` with at least one pageview. On this site that is close to "one page load", see the first section.

## How many visitors and sessions does the public site get per week, and from which sources?

### Takeaway
The site is tiny and almost wholly paid or self-generated: 406 non-bot sessions in the whole window (only 276 from the UK), about 110 to 120 sessions a week since ads started on 22 to 25 Nov, and close to zero organic search (6 sessions) and zero AI-assistant visits. PostHog only has data from 5 Oct 2026, and a visitor ID lives in memory only, so "visitors" really means "page loads" and weekly unique people cannot be known.

### Cited Findings

**How much data there is**
- PostHog's first event from the public site is 5 Oct 2026 14:06 BST. There are 0 events between 1 Jul and 5 Oct 2026. So the "90-day" window is really 64 days. — [PH-SQL: event inventory by host, 9 Sep to 8 Dec; plus count of events 1 Jul to 5 Oct](https://eu.posthog.com/project/235869/sql)
- All traffic on `www.wearekept.co.uk` in the window: 650 pageviews, 449 sessions, 441 "persons", 256 pageleaves, 344 web-vitals events. — [PH-SQL: event inventory by host](https://eu.posthog.com/project/235869/sql)
- After the bot filter: 594 pageviews in 406 sessions. 276 of the 406 sessions (68%) were from the UK; 130 (32%) were not (mostly US, then NL and SE). — [PH-SQL: sessions by period, channel, device with GB count; pageviews by bot name, country, device, browser](https://eu.posthog.com/project/235869/sql)
- Bot pageviews flagged by PostHog: Google-AdWords-Express 38, Google Adwords 6, GoogleOther (AI crawler) 5, meta-externalads 3, Pageburst 3, NotebookLM 1. — [PH-SQL: pageviews by `$virt_bot_name`](https://eu.posthog.com/project/235869/sql)
- PostHog runs "cookieless" on the public site: visitor ID in memory only (lost on reload), no autocapture, no session recording, IP not stored. A returning visitor is a new visitor. — [Repo: apps/web/app/layout.tsx and packages/analytics/posthog/client.tsx](/home/user/Bellwood-Lane-Ventures/packages/analytics/posthog/client.tsx)

**Per week, all traffic on the www host (week starts Monday)**

| Week of | Pageviews | "Visitors" | Sessions | Form starts | Form sends | Bot pageviews |
|:---|---:|---:|---:|---:|---:|---:|
| 5 Oct | 71 | 27 | 29 | 0 | 0 | 10 |
| 12 Oct | 61 | 39 | 40 | 1 | 0 | 3 |
| 19 Oct | 107 | 57 | 60 | 9 | 4 | 9 |
| 26 Oct | 67 | 46 | 46 | 4 | 1 | 13 |
| 2 Nov | 2 | 2 | 2 | 0 | 0 | 0 |
| 9 Nov | 2 | 2 | 2 | 0 | 0 | 0 |
| 16 Nov | 31 | 19 | 19 | 2 | 2 | 4 |
| 23 Nov | 136 | 120 | 120 | 5 | 4 | 6 |
| 30 Nov | 148 | 113 | 114 | 4 | 1 | 10 |
| 7 Dec (2 days) | 25 | 17 | 17 | 3 | 2 | 1 |

— [PH-SQL: weekly `$pageview`, form start and form submit counts, 9 Sep to 8 Dec](https://eu.posthog.com/project/235869/sql)

- Between 31 Oct and 21 Nov (22 days) PostHog recorded 9 pageviews in total, with zero on 31 Oct to 7 Nov. — [PH-SQL: daily pageviews 1 Oct to 8 Dec](https://eu.posthog.com/project/235869/sql)

**Sources, non-bot sessions, by week (sessions / of which UK)**

| Week of | Direct | Google Ads (click ID) | Meta paid, FB+IG (`utm_source=fb/ig`) | Meta paid, Audience Network (`utm_source=an`) | Meta, no UTM (fbclid or Facebook referrer) | Google, no click ID |
|:---|:---|:---|:---|:---|:---|:---|
| 5 Oct | 14 / 11 | 0 | 0 | 0 | 5 / 0 | 0 |
| 12 Oct | 37 / 36 | 0 | 0 | 0 | 0 | 0 |
| 19 Oct | 51 / 50 | 0 | 0 | 0 | 1 / 0 | 1 / 1 |
| 26 Oct | 25 / 20 | 0 | 0 | 0 | 12 / 0 | 2 / 0 |
| 2 Nov | 2 / 2 | 0 | 0 | 0 | 0 | 0 |
| 9 Nov | 2 / 1 | 0 | 0 | 0 | 0 | 0 |
| 16 Nov | 16 / 6 | 0 | 0 | 0 | 0 | 0 |
| 23 Nov | 34 / 10 | 4 / 4 | 10 / 10 | 35 / 35 | 30 / 3 | 3 / 3 |
| 30 Nov | 27 / 9 | 42 / 42 | 7 / 7 | 12 / 12 | 17 / 1 | 1 / 1 |
| 7 Dec (2 days) | 2 / 1 | 7 / 7 | 2 / 2 | 2 / 2 | 3 / 0 | 0 |

— [PH-SQL: sessions by week and entry channel (click IDs, UTM tags, referring domain of the first pageview)](https://eu.posthog.com/project/235869/sql)

**Last 30 days (8 Nov to 8 Dec), 257 non-bot sessions, 157 from the UK**
- Direct: 82 sessions (28 UK). — [PH-SQL: sessions by period, channel, device](https://eu.posthog.com/project/235869/sql)
- Google Ads: 54 sessions, all UK (53 carried a Google click ID, 1 came from `ads.google.com`). 41 mobile, 10 desktop, 3 tablet. — [PH-SQL: same query](https://eu.posthog.com/project/235869/sql)
- Meta paid, Audience Network placement (`utm_source=an`, `utm_medium=paid`, campaign `120248752935100018`): 49 sessions, all UK. — [PH-SQL: same query, and session entry source table](https://eu.posthog.com/project/235869/sql)
- Meta paid, Facebook and Instagram placements (`utm_source=fb` or `ig`): 19 sessions, all UK. — [PH-SQL: same query](https://eu.posthog.com/project/235869/sql)
- Meta with no UTM tag (an `fbclid` or a Facebook referrer only): 50 sessions, only 4 UK. — [PH-SQL: same query](https://eu.posthog.com/project/235869/sql)
- Organic search (a search-engine referrer and no click ID): 3 sessions in the last 30 days, 6 in the whole window. — [PH-SQL: same query](https://eu.posthog.com/project/235869/sql)
- AI assistants: 0 sessions. No session in the window has a ChatGPT, Claude, Perplexity, Gemini or Copilot referrer, and the only `utm_source` values seen are `an`, `fb`, `ig`. — [PH-SQL: full list of entry referring domain x utm_source x utm_medium x click ID, 9 Sep to 8 Dec](https://eu.posthog.com/project/235869/sql)
- Other referral: 1 session (a Microsoft Teams link) in the whole window. — [PH-SQL: same list](https://eu.posthog.com/project/235869/sql)

**What the ad platforms say they sent (for scale)**
- Google Ads, 26 Nov to 8 Dec: 48 clicks, 1,165 impressions, GBP 516.84 cost, 0 conversions recorded. Daily cost went GBP 6.65 (28 Nov), 35.84 (4 Dec), 108.57 (5 Dec), 198.73 (6 Dec), 74.14 (7 Dec). — [PH-Ads: `googleads_campaign_stats` by day from 9 Sep](https://eu.posthog.com/project/235869/sql)
- Meta Ads, 25 Nov to 8 Dec: GBP 258.99 spend, 7,093 impressions, 135 clicks of all kinds, 90 link clicks. — [PH-Ads: `metaads_campaign_stats` by day from 9 Sep](https://eu.posthog.com/project/235869/sql)
- PostHog saw 53 Google click-ID sessions against 48 Google clicks, and 68 UTM-tagged Meta sessions against 90 Meta link clicks. — [PH-SQL weekly channel table vs PH-Ads daily tables](https://eu.posthog.com/project/235869/sql)

### Inferences
- Run-rate now is about 115 sessions a week, of which about 65 to 70 are UK. Before ads (5 Oct to 7 Nov) nearly all traffic was "direct", UK, desktop: that pattern fits the founders, testers and people sent the link by hand, not strangers.
- Growth is coming from paid only. Google Ads went from 4 to 42 sessions week on week. Organic search and AI assistants contribute nothing measurable yet.
- The 130 non-UK sessions (US mobile Chrome with one pageview, Facebook referrers with `fbclid`, "direct" desktop from the US and NL) look like unflagged automation: ad-review and link-scanning traffic. They inflate "direct" and "Meta, no UTM". UK-only numbers are the safer base.
- Google click-to-session match (53 vs 48) says tracking is not losing Google visitors. Meta's 68 landed vs 90 link clicks suggests about a quarter of Meta clicks never load the page far enough to fire a pageview (typical of accidental Audience Network taps), but the two counts are not like for like.
- The 31 Oct to 21 Nov trough is more likely "nobody came" than "tracking broke": a few events still arrived mid-November and no tracking-related commit shows in that window. It cannot be proven from one source.

### Gaps
- No data before 5 Oct 2026. The 90-day view is a 64-day view.
- Unique people per week cannot be measured. The memory-only ID makes every reload a new visitor, so "visitors" (441) is roughly page loads, and repeat visits are invisible.
- No second source to check PostHog against. Vercel Web Analytics is not enabled on `bellwood-web` (the API returned "Web Analytics not found", 404). Google Analytics exists behind the cookie banner but there is no connector to it here.
- Internal traffic cannot be removed properly. The PostHog cohort "Internal / Test users" has 0 members, and nothing sets the `internal_traffic` property. Only `utm_source=test` visits can be excluded. Among UK direct sessions, one city accounts for 37% (28 cities in total), which hints at a founder/team cluster but does not prove it.
- The `kept-plugin` Vercel project is not visible in the connected Vercel team (only `bellwood-app`, `bellwood-api`, `bellwood-web` are listed), and PostHog holds no `$mcp_tool_call` events. So plugin (ChatGPT/Claude) usage and its hand-off to the site could not be measured at all.
- Meta Instant Form leads never touch the site, so they are not in any of these numbers (stated in `docs/marketing/TRACKING-EVENTS.md`).

## Which landing pages get traffic, and which convert to an enquiry start and an enquiry submit (by page, source, device)?

### Takeaway
Two pages carry 81% of pageviews: `/sell` (the homepage redirects to it) and `/probate`. Across the window `/sell` turned 6.6% of sessions into a form start and 3.4% into a sent enquiry, but conversion by source is wildly uneven: Facebook/Instagram ad clicks convert at about 26% to a sent form, Google Ads at about 2%, and Meta's Audience Network at 0%.

### Cited Findings

**Pages**
- Pageviews by page, non-bot, whole window (last-30 in brackets): `/sell` 413 (221), `/probate` 70 (49), `/about` 17 (8), `/chain-break` 15 (9), `/legal/privacy` 15 (10), `/problem-property` 14 (8), `/why-we-wont-buy-any-home` 9 (5), `/separation` 8 (1), `/your-situation` 6 (3), `/guides` 5 (2), `/en` 5 (1), `/agents` 4 (0), `/keyhole` 3 (3), `/relocation` 2 (1), each guide article 1, `/instant-offer` 1 (0). — [PH-SQL: pageviews by `$pathname`](https://eu.posthog.com/project/235869/sql)
- `/` redirects to `/en`, which redirects to `/sell`. `/sell` is the real homepage and holds the main form. — [Repo: apps/web/next.config.ts and apps/web/app/[locale]/(home)/page.tsx](/home/user/Bellwood-Lane-Ventures/apps/web/next.config.ts)

**Landing page (first page of the session), non-bot, whole window**

| Landing page | Sessions | Last 30 | One-page sessions | Mobile | Form starts | Sends | Paid sessions | Paid starts | Paid sends |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/sell` | 320 | 188 | 265 (83%) | 155 | 21 (6.6%) | 11 (3.4%) | 135 | 7 | 5 |
| `/probate` | 44 | 42 | 41 (93%) | 29 | 1 (2.3%) | 1 (2.3%) | 32 | 1 | 1 |
| `/chain-break` | 8 | 5 | 6 | 3 | 0 | 0 | 1 | 0 | 0 |
| `/legal/privacy` | 7 | 7 | 6 | 6 | 0 | 0 | 7 | 0 | 0 |
| `/problem-property` | 7 | 6 | 7 | 4 | 0 | 0 | 1 | 0 | 0 |
| `/about` | 6 | 2 | 4 | 3 | 0 | 0 | 0 | 0 | 0 |
| `/keyhole`, `/your-situation`, `/legal/fca-disclosure` | 3 each | | | | 0 | 0 | 0 | 0 | 0 |
| `/why-we-wont-buy-any-home` | 2 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 |
| `/separation`, one guide article, `/en` | 1 each | | | | 0 | 0 | 0 | 0 | 0 |

— [PH-SQL: sessions by entry `$pathname` with start/submit flags; "paid" = click ID or `utm_medium=paid` on the first pageview; excludes `utm_source=test`](https://eu.posthog.com/project/235869/sql)

- `/relocation` has never been a landing page in the window, and `/separation` once. Only 1 session landed on a guide article. — [PH-SQL: same query](https://eu.posthog.com/project/235869/sql)
- 7 sessions landed on `/legal/privacy`, all of them carrying a paid click marker. — [PH-SQL: same query](https://eu.posthog.com/project/235869/sql)

**By source, last 30 days, non-bot**

| Source | Sessions (UK) | One-page | Form starts | Sends | Start rate | Send rate |
|:---|---:|---:|---:|---:|---:|---:|
| Meta paid, FB + IG | 19 (19) | 16 | 5 | 5 | 26% | 26% |
| Google Ads | 54 (54) | 48 | 2 | 1 | 3.7% | 1.9% |
| Meta paid, Audience Network | 49 (49) | 49 | 0 | 0 | 0% | 0% |
| Meta, no UTM | 50 (4) | 45 | 1 | 0 | 2% | 0% |
| Direct | 82 (28) | 72 | 2 | 1 | 2.4% | 1.2% |
| Organic search | 3 (3) | 2 | 0 | 0 | 0% | 0% |

— [PH-SQL: sessions by period, channel, device, 8 Nov to 8 Dec](https://eu.posthog.com/project/235869/sql)

- Before ads (5 Oct to 7 Nov) direct desktop traffic had 99 sessions, 11 form starts and 5 sends; direct mobile had 28 sessions, 1 start, 0 sends. — [PH-SQL: same query, "earlier" period](https://eu.posthog.com/project/235869/sql)

**By device, whole window, non-bot (sessions with a pageview, excluding `utm_source=test`)**
- Mobile: 204 sessions, 8 form starts (3.9%), 4 sends (2.0%). — [PH-SQL: sessions by period, channel, device, summed](https://eu.posthog.com/project/235869/sql)
- Desktop: 187 sessions, 13 starts (7.0%), 7 sends (3.7%). — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- Tablet: 15 sessions, 1 start, 1 send. — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- Last 30 days only: mobile 164 sessions (110 UK), 7 starts, 4 sends; desktop 78 (32 UK), 2 starts, 2 sends; tablet 15 (15 UK), 1 start, 1 send. — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)

**Totals**
- 14 enquiry sends were recorded in the whole window: 11 `sell_form_submitted` and 3 `situation_form_submitted`. 5 were in October, 9 from 22 Nov onward. — [PH-SQL: event inventory; list of form-start sessions by day](https://eu.posthog.com/project/235869/sql)
- Situations chosen on sent forms: "other" 5, relocation 4, probate 3, chain break 2. — [PH-SQL: form events by step, situation, path, device](https://eu.posthog.com/project/235869/sql)
- Every one of the 24 sessions that started a form was from the UK. — [PH-SQL: list of form-start sessions with country](https://eu.posthog.com/project/235869/sql)
- Cost so far per sent enquiry, taking platform spend over PostHog sends: Google Ads GBP 516.84 for 1 send; Meta GBP 258.99 for 5 sends (about GBP 52 each). — [PH-Ads spend tables and PH-SQL channel table](https://eu.posthog.com/project/235869/sql)
- PostHog's own agent reported on 7 Dec: Google Ads had spent GBP 428.18 in 30 days and none of its 44 visitors had started the form; Meta had spent GBP 235.02 and produced 5 starts; of 5 Meta-tagged starts and sends "one of each [was] an internal test visit". — [PH-Inbox report "Google Ads spent GBP 428 in 30 days..."](https://eu.posthog.com/project/235869/inbox/2bc5e122-7328-5e2f-bcd4-165a095dc31f)
- Since that report was written, Google Ads produced its first 2 form starts (7 and 8 Dec) and its first send (7 Dec, desktop). — [PH-SQL: list of form-start sessions by day and channel](https://eu.posthog.com/project/235869/sql)

### Inferences
- The best traffic Kept buys today is Facebook and Instagram feed placements. The worst is Audience Network: 49 UK sessions, no starts, median 2.3 seconds on the page. That placement took 72% of the Meta-tagged sessions.
- Google Ads visitors read (median 19 to 31 seconds, half scroll) but do not start. With 54 sessions the sample is small: at the site's overall 6.6% start rate about 3 to 4 starts were expected and 2 happened. It is a warning, not a verdict.
- The situation pages other than `/probate` get too little traffic to judge. `/probate` gets traffic (44 landings, 32 paid) but only 1 start from a landing, which is weak next to `/sell`.
- October's "direct desktop" conversions (11 starts, 5 sends) are probably partly the team testing the new form. If so, real stranger conversion before ads was near zero and true enquiries in the window are fewer than 14.
- Privacy-notice landings with ad click markers suggest an ad or sitelink points at the privacy page, or people re-open the site from the cookie banner link after a reload. Either way it is wasted paid clicks.

### Gaps
- How many of the 14 sends are real sellers versus internal tests is not knowable from PostHog. The database (`QuoteRequest`) would say, but the `bellwood` MCP server failed to connect in this session. At least one last-30 send carried `utm_source=test`, and PostHog's agent counted one Meta-tagged send as internal.
- Conversion rates by page x source x device are single digits per cell. No cell has enough sends for a reliable rate.
- No view of enquiries that arrive outside the site forms (Meta Instant Forms, phone, email, WhatsApp, the plugin).
- Organic versus paid comparison is not possible: 3 organic sessions in 30 days.

## Where in the enquiry form or chat flow do people drop off?

### Takeaway
The big loss is before the form, not in it: about 93% of `/sell` sessions never get a valid address accepted, and that step is invisible because the first event only fires after the postcode check passes. Once someone starts, 14 of 24 sessions (58%) send; the largest single in-form loss is at the last step (contact details), where 4 of 18 who reached it left, one of them after three HTTP 400 failures.

### Cited Findings

**How the form is instrumented**
- `/sell` form steps: address, property, condition, situation, contact, done. `sell_form_started` fires when the address step passes (a UK postcode must be found in the address text). `sell_form_step` fires on each later "Continue" with the step being entered. Back clicks and failed checks send nothing. — [Repo: apps/web/components/home/offer-form.tsx](/home/user/Bellwood-Lane-Ventures/apps/web/components/home/offer-form.tsx)
- Landing-page forms (`/probate` etc.) have no "situation" step: address, property, condition, contact. Events are `situation_form_started/step/submitted/failed`. — [Repo: apps/web/components/home/situation-offer-form.tsx](/home/user/Bellwood-Lane-Ventures/apps/web/components/home/situation-offer-form.tsx)
- The form sits in the first section of `/sell`; the header buttons link to `#offer`. — [Repo: apps/web/app/sell/page.tsx](/home/user/Bellwood-Lane-Ventures/apps/web/app/sell/page.tsx)

**`/sell` form, event counts, whole window, all devices**

| Step | Sessions | Kept from previous step |
|:---|---:|---:|
| Landed on `/sell` (non-bot sessions) | 320 | |
| Address accepted (`sell_form_started`) | 21 | 6.6% |
| Reached condition step | 20 | 95% |
| Reached situation step | 18 | 90% |
| Reached contact step | 16 | 89% |
| Sent (`sell_form_submitted`) | 11 | 69% |

— [PH-SQL: form events by event, step, path, device; landing page table](https://eu.posthog.com/project/235869/sql)

**Landing-page forms**: 6 started (5 on `/probate`, 1 on `/your-situation`), 5 reached condition, 5 reached contact, 3 sent. — [PH-SQL: same query](https://eu.posthog.com/project/235869/sql)

**Furthest point reached, per session, both forms together (24 sessions that started)**
- Stopped at the property step (address accepted, nothing more): 2 (both desktop). — [PH-SQL: furthest form step per session by device](https://eu.posthog.com/project/235869/sql)
- Stopped at the condition step: 2 (both mobile). — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- Stopped at the situation step: 2 (1 desktop, 1 mobile). — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- Stopped at the contact step: 4 (3 desktop, 1 mobile). — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- Sent: 14 (9 desktop, 4 mobile, 1 tablet). — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- Completion once started: desktop 9 of 15 (60%), mobile 4 of 8 (50%), tablet 1 of 1. — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)

**Speed through the form**
- Median time from landing to the first accepted step: 32 seconds on desktop (16 sessions), 56 seconds on mobile (8 sessions). — [PH-SQL: time to first step and to submit by device](https://eu.posthog.com/project/235869/sql)
- Median time from first step to send: 48 seconds on desktop, 94 seconds on mobile; slowest 264 seconds. — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)

**Failures**
- `sell_form_failed` fired 3 times in the window, all in one desktop session on 25 Oct, all HTTP 400, situation "relocation". — [PH-SQL: form events by status](https://eu.posthog.com/project/235869/sql)
- PostHog's agent traced it: the visitor finished all five steps, three sends were rejected with 400, the page showed only "That didn't go through", and 90 seconds later the same browser sent through a landing-page form instead. Its diagnosis: `/api/quote` returns the failing field in `details` but the form never reads it, and three fields can pass the browser check yet fail the server check (email format, an asking price of 0, notes over 2,000 characters). Status: ready, unclaimed, no fix linked as of 6 Dec. — [PH-Inbox report "fix(offer-form): a failed send on /sell shows the seller no reason..."](https://eu.posthog.com/project/235869/inbox/c0a26c54-53ba-5b0e-b24d-3e72bbede913)

**Chat flow**
- The older chat form (`/instant-offer`, events `instant_offer_*`) recorded 0 events and 1 pageview in the window. The tracking doc says it is not linked from the site today. — [PH-SQL: count of `instant_offer*` events; pageviews by path](https://eu.posthog.com/project/235869/sql); [Repo: docs/marketing/TRACKING-EVENTS.md](/home/user/Bellwood-Lane-Ventures/docs/marketing/TRACKING-EVENTS.md)

### Inferences
- The form itself is short and quick (about one to two minutes) and holds people well through the middle steps. The contact step is the one real in-form leak: asking for name, phone and email is where 4 of 18 stopped.
- The 93% who never "start" is the number that matters, and it hides two different groups that cannot be told apart today: people who never touched the form, and people who typed an address that failed the postcode check (for example an address with no postcode) and gave up.
- Mobile visitors take about twice as long per step and finish less often, on small numbers. Paid traffic is 75%+ mobile, so the mobile form is the one that decides paid results.
- The HTTP 400 dead end has cost at least one seller a clean first attempt, and nothing has changed in the form's handling since, so it will recur.

### Gaps
- No event for seeing the form, focusing or typing in the address box, or failing the address check. The largest drop cannot be split into "ignored" versus "tried and failed".
- No event for validation errors on any step, and none for Back clicks. Step re-entry cannot be seen.
- Sample size: 24 form-start sessions in 64 days. Step rates above are indicative only.
- The "done" screen (booking link shown) and what happens after a send are not measured in PostHog: `book_call_clicked` exists in code since 1 Dec 2026 but has 0 events.

## Are there rage clicks, dead clicks, front-end errors, or slow pages (web vitals) on key pages?

### Takeaway
Speed is good on the pages that matter and there is no sign of a front-end fault hurting real sellers. Rage clicks exist in the heatmap data but almost all come from non-UK desktop sessions that look automated; only 6 of 24 rage-click sessions were UK and only 1 was a paid UK visitor. Dead clicks and JavaScript errors are not captured at all.

### Cited Findings

**Web vitals, UK only, non-bot (thresholds for "good": LCP under 2.5s, INP under 200ms, CLS under 0.1)**
- Mobile, last 30 days: LCP p75 1,019 ms (39 samples, 4 over 2.5s); INP p75 74 ms (8 samples); CLS p75 0.00 (7 samples). — [PH-SQL: `$web_vitals` by device and period, GB only](https://eu.posthog.com/project/235869/sql)
- Desktop, last 30 days: LCP p75 1,260 ms (16 samples, 1 over 2.5s); INP p75 56 ms (11); CLS p75 0.003 (15 samples, 2 over 0.1). — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- Desktop, 5 Oct to 7 Nov: LCP p75 1,861 ms (64 samples, 11 over 2.5s). Mobile, same period: 1,753 ms (11 samples). — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- Tablet, last 30 days: LCP p75 2,725 ms, 3 samples. — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)

**By page, all countries, non-bot, whole window**
- `/sell` desktop: LCP p75 2,052 ms (76 samples, 7 over 4s); FCP p75 1,944 ms; INP p75 48 ms (50); CLS p75 0.00 (61). — [PH-SQL: `$web_vitals` by path and device](https://eu.posthog.com/project/235869/sql)
- `/sell` mobile: LCP p75 1,021 ms (38 samples, 2 over 4s); INP p75 40 ms (9 samples, 1 over 500 ms). — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- `/probate`: desktop LCP p75 1,334 ms (5), mobile 1,067 ms (7). Desktop CLS p75 0.611 but on 2 samples only. — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- `/separation` desktop: LCP p75 5,236 ms on 2 samples. `/probate` tablet: 4,637 ms on 1 sample. — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)

**Rage clicks (heatmap table; this table has no bot or country field)**
- `/sell`, wide screens: 237 sessions with heatmap data, 106 clicked, 532 clicks, 23 rage clicks in 20 sessions. — [PH-SQL: `heatmaps` by path, viewport width, type, 9 Sep to 8 Dec](https://eu.posthog.com/project/235869/sql)
- `/sell`, narrow screens (under 768px): 126 sessions, 58 clicked, 181 clicks, 2 rage clicks in 1 session. — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- `/probate`: 1 rage click (wide). `/legal/privacy`: 2. No other page has any. — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- 15 of the 23 wide-screen rage clicks on `/sell` were on a fixed element in the top 400px (the sticky header), one per session. 6 more were in the 400 to 800px band (the hero and form area). — [PH-SQL: `heatmaps` clicks and rage clicks on `/sell` by 400px band and `pointer_target_fixed`](https://eu.posthog.com/project/235869/sql)
- Who rage-clicked (24 sessions joined to events): 10 "direct" US desktop, 4 Google-click-ID US desktop (26 to 30 Oct, before ads were live), 4 direct UK desktop (9 to 25 Oct; 2 started the form, 1 sent), 3 Meta-no-UTM non-UK, 1 NL desktop, 1 direct UK mobile, 1 Google Ads UK mobile (4 Dec). — [PH-SQL: sessions whose ID appears in `heatmaps` rage clicks, by channel, country, device](https://eu.posthog.com/project/235869/sql)

**Scroll and time on page**
- `/sell`, narrow screens (88 sessions with scroll data): median reach 1,344px; 37 (42%) never went past the first screen (average viewport 697px); 28 reached 3,000px; 16 reached 6,000px. — [PH-SQL: per-session max scroll reach on `/sell` from `heatmaps` scrolldepth rows](https://eu.posthog.com/project/235869/sql)
- `/sell`, wide screens (171 sessions): median reach 1,840px; 98 (57%) never went past the first screen; 37 reached 6,000px. — [PH-SQL: same](https://eu.posthog.com/project/235869/sql)
- Mobile clicks on `/sell` cluster in three places: fixed elements in the top 800px (53 clicks), non-fixed content at 800 to 1,600px (86 clicks in about 20 sessions), and 8,800 to 11,200px (38 clicks). — [PH-SQL: `heatmaps` clicks on `/sell` by band](https://eu.posthog.com/project/235869/sql)
- Time on `/sell` from `$pageleave`: desktop median 41.5s (96 leaves, 22 under 5s); mobile median 27.2s (86 leaves, 21 under 5s). `/probate` mobile median 30.3s (18 leaves). — [PH-SQL: `$pageleave` duration and scroll by previous path and device](https://eu.posthog.com/project/235869/sql)

**Errors and dead clicks**
- `$exception` events: 0, and the event has never existed in this project. `$autocapture`, `$rageclick`, `$dead_click` events: 0. — [PH-SQL: counts of those events, 9 Sep to 8 Dec, with taxonomy warning "not found"](https://eu.posthog.com/project/235869/sql)
- Project settings: dead-click capture off (`capture_dead_clicks: false`), heatmaps on, web vitals on, session recording off. The site's SDK config turns autocapture off. — [PostHog `project-get` for project 235869](https://eu.posthog.com/project/235869/settings/project); [Repo: packages/analytics/posthog/client.tsx](/home/user/Bellwood-Lane-Ventures/packages/analytics/posthog/client.tsx)

### Inferences
- Site speed is not what is losing people. Mobile LCP around one second for UK paid visitors is comfortably fast.
- The header rage clicks are almost all automated traffic (US desktop, one burst each, before ads existed). The 4 UK desktop sessions in October are likely internal testing. There is no evidence of a broken control frustrating real sellers, though the sticky header is worth one manual check on desktop.
- Roughly half of visitors never scroll past the first screen. The form is in that first screen, so the hero and the form have to do the whole job; the long page below (why, promise, how, FAQ) is seen by a minority (under 1 in 5 mobile sessions reach 6,000px).
- The mobile click cluster at 800 to 1,600px is most likely the form's own buttons, and the cluster near 9,000 to 11,000px the FAQ and the bottom call to action. Without autocapture this is a guess from page order.

### Gaps
- No JavaScript error tracking on the public site at all. A front-end crash on a seller's phone would leave no trace in PostHog, and Vercel only sees server-side errors.
- Dead clicks are not captured.
- Heatmap rows cannot be filtered by bot or country, and cannot name the element clicked (no autocapture). Click targets above are inferred from position.
- Only 39% of pageviews have a matching `$pageleave` (256 of 650), so time-on-page covers a minority of visits.
- Web-vitals samples per page are small outside `/sell`. The poor `/separation` and `/probate` CLS readings rest on 1 to 2 samples.
- Vercel Speed Insights is not installed (no `@vercel/speed-insights` or `@vercel/analytics` import in `apps/web`), so there is no second speed source.

## How do paid visitors behave compared with organic ones (bounce, depth, conversion)?

### Takeaway
There is no organic baseline to compare with (3 organic sessions in 30 days). Comparing paid sources with each other is the useful cut: Facebook/Instagram clicks behave like buyers of the service, Google Ads clicks read but rarely start, and Audience Network clicks leave within about two seconds.

### Cited Findings

**UK only, last 30 days, non-bot, by source and landing page**

| Source | Landing | Device | Sessions | One-page | Median seconds on landing page (n with a leave event) | Left in under 5s | Scrolled past 25% | Starts | Sends |
|:---|:---|:---|---:|---:|:---|---:|---:|---:|---:|
| Google Ads | `/sell` | Mobile | 35 | 30 | 18.9 (22) | 2 | 11 | 1 | 0 |
| Google Ads | `/sell` | Desktop | 6 | 5 | 30.7 (6) | 1 | 3 | 1 | 1 |
| Google Ads | `/probate` | Mobile | 5 | 5 | 26.0 (3) | 1 | 1 | 0 | 0 |
| Google Ads | `/probate` | Tablet | 2 | 2 | 441.9 (2) | 0 | 1 | 0 | 0 |
| Google Ads | `/probate` | Desktop | 2 | 2 | 392.5 (2) | 0 | 1 | 0 | 0 |
| Meta, Audience Network | `/sell` | Mobile | 34 | 34 | 2.3 (19) | 14 | 1 | 0 | 0 |
| Meta, Audience Network | `/sell` | Tablet | 11 | 11 | 1.5 (11) | 8 | 0 | 0 | 0 |
| Meta, Audience Network | `/sell` | Desktop | 3 | 3 | 4.5 (3) | 2 | 0 | 0 | 0 |
| Meta, FB + IG | `/sell` | Mobile | 14 | 13 | 31.2 (7) | 0 | 2 | 3 | 3 |
| Meta, FB + IG | `/probate` | Mobile | 3 | 2 | 131.2 (1) | 0 | 0 | 1 | 1 |
| Direct | `/sell` | Desktop | 14 | 10 | 254.5 (7) | 2 | 1 | 1 | 1 |
| Direct | `/sell` | Mobile | 9 | 6 | 0.7 (1) | 1 | 0 | 1 | 0 |

— [PH-SQL: GB-only sessions 8 Nov to 8 Dec by channel, entry path, device, with first `$pageleave` duration and scroll; groups of 2+ sessions shown](https://eu.posthog.com/project/235869/sql)

- One-page ("bounce") share, last 30 days, all countries: Audience Network 49 of 49 (100%); Google Ads 48 of 54 (89%); Meta FB+IG 16 of 19 (84%); direct 72 of 82 (88%); Meta no-UTM 45 of 50 (90%). Average pages per session: Google Ads desktop 2.0, Google Ads mobile 1.24, Meta FB+IG mobile 1.12, Audience Network 1.0. — [PH-SQL: sessions by period, channel, device](https://eu.posthog.com/project/235869/sql)
- Google Ads clicks by landing page and device (platform data): `/sell` mobile 23 clicks, GBP 270.62; `/sell#how` mobile 9 clicks, GBP 112.14; `/sell` desktop 7 clicks, GBP 68.16; `/probate` mobile 5, GBP 27.74; `/probate` desktop 1, GBP 18.40; `/probate` tablet 1, GBP 17.97; `/chain-break` desktop 1, GBP 8.05; `/sell#how` tablet 1, GBP 4.58; `/problem-property` mobile 1, GBP 3.59. Average cost per click about GBP 10.77 (GBP 516.84 over 48 clicks). — [PH-Ads: `googleads_landing_page_stats` and `googleads_campaign_stats`, from 9 Sep](https://eu.posthog.com/project/235869/sql)
- Google search terms that got a click, by cost: "sell your home fast" GBP 21.50; "highest paying house buyers near me" 21.37; "how does springbok properties work" 18.64; "can you sell a house before probate is granted" 18.40; "can you put house on market before probate" 17.97; "sell house privately" 17.18 (2 clicks); "private property seller" 16.74; "sell your house for cash" 13.59; "buy probate property uk" 13.56; "how to calculate cgt on inherited property" 12.10; "which is the best we buy any house company" 12.04; "houses in probate" 11.94; "best quick house sale companies uk" 10.39; "off agent" 8.38; "can you sell a house while waiting for probate" 8.05; "how do you sell your house yourself" 6.86; "selling without an estate agent uk" 6.65; "selling houses without estate agents" 6.40; "we buy any home" 4.28. — [PH-Ads: `googleads_search_term_stats`, terms with clicks, from 9 Sep](https://eu.posthog.com/project/235869/sql)
- Google Ads has 8 conversion actions and every one has `include_in_conversions_metric = false`, including the three marked primary ("Lead Conversion", "Lead form - Submit", "manual_event_SUBMIT_LEAD_FORM"). The campaign shows 0 conversions. — [PH-Ads: `googleads_conversion_action`](https://eu.posthog.com/project/235869/sql); [PH-Inbox report](https://eu.posthog.com/project/235869/inbox/2bc5e122-7328-5e2f-bcd4-165a095dc31f)
- 9 Google clicks (GBP 112.14) landed on `/sell#how`, the "how it works" section far down the page, not the form. — [PH-Ads: `googleads_landing_page_stats`](https://eu.posthog.com/project/235869/sql); [Repo: apps/web/app/sell/page.tsx, `section id="how"`](/home/user/Bellwood-Lane-Ventures/apps/web/app/sell/page.tsx)
- Ad tags (Google, Meta, GA) fire only after the visitor accepts cookies, so the platforms see fewer conversions than the site records. — [Repo: docs/marketing/TRACKING-EVENTS.md](/home/user/Bellwood-Lane-Ventures/docs/marketing/TRACKING-EVENTS.md)

### Inferences
- About 72% of Meta-tagged sessions came through Audience Network and behaved like accidental taps. Whatever share of the GBP 259 Meta spend went to that placement bought nothing.
- Google Ads is paying about GBP 10.77 a click for visitors who mostly read one screen for 20 seconds. Roughly a third of the search terms above are information-seeking or wrong-intent ("how to calculate cgt", "sell house privately", "how does [competitor] work", "buy probate property"), which fits low form starts.
- Sending paid mobile clicks to `/sell#how` drops them about 5 screens below the form. Those 9 clicks cost GBP 112.
- Google Ads cannot optimise towards enquiries while no conversion action counts. Its bidding is running blind, during a spend ramp that hit GBP 199 in one day.

### Gaps
- No organic baseline: 3 organic sessions in 30 days.
- Meta spend by placement (Audience Network versus Facebook/Instagram feeds) is not in the synced campaign table, so cost per placement is not known here.
- Bounce and depth are overstated for everyone: a reload starts a new session, and leaving-time is known for under half of sessions.
- Cookie consent rate is not measured anywhere reachable, so the gap between site-recorded and platform-recorded conversions cannot be sized.

## What do session recordings of people who started but did not finish an enquiry show?

### Takeaway
There are no session recordings. Recording is switched off in both the site code and the PostHog project, so nothing can be watched. The only substitute is event timing for the 10 sessions that started and did not send.

### Cited Findings
- Recorded sessions in the window: 0. — [PH-SQL: `uniq(session_id)` from `raw_session_replay_events`, 9 Sep to 8 Dec](https://eu.posthog.com/project/235869/sql)
- The public site sets `disable_session_recording: true` (part of the "cookieless" setup that keeps PostHog outside the cookie banner), and the project has `session_recording_opt_in: false`. — [Repo: packages/analytics/posthog/client.tsx](/home/user/Bellwood-Lane-Ventures/packages/analytics/posthog/client.tsx); [PostHog `project-get`](https://eu.posthog.com/project/235869/settings/project)
- The 10 start-but-no-send sessions (all UK): 7 direct sessions between 15 and 26 Oct (6 desktop, 1 mobile), 1 direct mobile on 25 Nov, 1 Meta-no-UTM mobile on 30 Nov, 1 Google Ads mobile on 8 Dec. Session lengths ran from 0.3 to 48.3 minutes, most between 0.5 and 3.5 minutes. — [PH-SQL: list of form-start sessions by day, channel, device, pageviews, minutes](https://eu.posthog.com/project/235869/sql)
- Where they stopped: 2 at the property step, 2 at condition, 2 at situation, 4 at contact. — [PH-SQL: furthest form step per session](https://eu.posthog.com/project/235869/sql)
- One completed session shows the failure pattern in event form: three rejected sends (HTTP 400) over about two minutes on `/sell`, then a successful send through a landing-page form. — [PH-Inbox report](https://eu.posthog.com/project/235869/inbox/c0a26c54-53ba-5b0e-b24d-3e72bbede913)

### Inferences
- 7 of the 10 non-finishers were October direct sessions, which may be the team trying the form. Real-stranger abandonment after starting is perhaps 3 sessions in the window: too few to draw a pattern from.
- Turning recording on would need a change to the privacy position (today PostHog is "always on" because it stores nothing and records nothing). That is a founder decision, not a setting to flip.

### Gaps
- No recordings exist, so nothing visual can be said about hesitation, mis-taps, keyboard problems or what was on screen when people left.
- No field-level events, so it is not known which contact field (name, phone, email) people stop at.

## Which important steps have no event at all?

### Takeaway
Measurement covers "address accepted", each later step, send and server failure, and nothing else. The moments before the first accepted step, every click that is not a form Continue, consent choices, errors, and everything after the send are dark.

### Cited Findings

**What is tracked today**
- Custom events with data: `sell_form_started` (22), `sell_form_step` (54), `sell_form_submitted` (11), `sell_form_failed` (3), `situation_form_started` (6), `situation_form_step` (10), `situation_form_submitted` (3). Plus `$pageview`, `$pageleave`, `$web_vitals` and heatmap rows (3,475). — [PH-SQL: event inventory; `heatmaps` row count](https://eu.posthog.com/project/235869/sql)

**Steps with no event**
- Seeing the form, focusing the address box, typing, or failing the address check. The first event fires only after a postcode is found. — [Repo: apps/web/components/home/offer-form.tsx, `advance()` and the address check](/home/user/Bellwood-Lane-Ventures/apps/web/components/home/offer-form.tsx)
- Validation errors on any step (`setError` calls send nothing), and Back clicks (by design). — [Repo: same file](/home/user/Bellwood-Lane-Ventures/apps/web/components/home/offer-form.tsx)
- All non-form clicks: header "#offer" buttons, the bottom "Send us your details" button, FAQ opens, situation links, and 8 `mailto:` links. Autocapture is off and no custom click event exists. No `tel:` or `wa.me` link was found on the public site. — [Repo: grep of apps/web for `track(`, `mailto:`, `tel:`, `wa.me`](/home/user/Bellwood-Lane-Ventures/apps/web); [PH-SQL: 0 `$autocapture` events](https://eu.posthog.com/project/235869/sql)
- Cookie banner choices. Accept or decline is stored in the browser and never sent to PostHog, so the consent rate that governs what Google and Meta can see is unknown. — [Repo: apps/web/components/cookie-consent.tsx](/home/user/Bellwood-Lane-Ventures/apps/web/components/cookie-consent.tsx)
- The enquiry conversion itself as one event. `generate_lead` goes to the ad tags only, not PostHog; PostHog has two separate submit events instead. PostHog's "Website enquiry" conversion goal is an action (ID 194834), not a single event. — [Repo: docs/marketing/TRACKING-EVENTS.md](/home/user/Bellwood-Lane-Ventures/docs/marketing/TRACKING-EVENTS.md); [PostHog `project-get`, marketing analytics config](https://eu.posthog.com/project/235869/settings/project)
- After the send: `book_call_clicked` is in the code (added 1 Dec 2026) but has 0 events and is not in the project's event list; there is no "booking link shown" event. — [Repo: apps/web/components/book-call-link.tsx; git log for that file](/home/user/Bellwood-Lane-Ventures/apps/web/components/book-call-link.tsx); [PH-SQL: 0 `book_call_clicked` events](https://eu.posthog.com/project/235869/sql)
- The seller's private pages (offer letter, deal timeline, viewing booking) send no pageview to PostHog by design. — [Repo: apps/web/components/cookie-consent.tsx, `PRIVATE_PATHS` and `noPostHogPageView`](/home/user/Bellwood-Lane-Ventures/apps/web/components/cookie-consent.tsx)
- JavaScript errors (`$exception`): never captured. Session recordings: none. Dead clicks: off. — [PH-SQL: counts](https://eu.posthog.com/project/235869/sql)
- The old chat flow has events in code (`instant_offer_started/requested/result/failed/accepted`) and 0 events in data. — [Repo: apps/web/app/instant-offer/components/chat-flow.tsx](/home/user/Bellwood-Lane-Ventures/apps/web/app/instant-offer/components/chat-flow.tsx); [PH-SQL: 0 events](https://eu.posthog.com/project/235869/sql)
- The plugin (ChatGPT/Claude): no `$mcp_tool_call` events in PostHog and no arrivals tagged with an assistant's `utm_source`. — [PH-SQL: event inventory and utm_source list](https://eu.posthog.com/project/235869/sql)

**Structural limits**
- Visitor identity is lost on reload, so a person who looks today and enquires tomorrow is two strangers, and the lead-source record on an enquiry is "Not known" after a reload. — [Repo: packages/analytics/posthog/client.tsx; docs/marketing/TRACKING-EVENTS.md](/home/user/Bellwood-Lane-Ventures/docs/marketing/TRACKING-EVENTS.md)
- The internal-traffic filter has nothing to work with: the cohort is empty and no visit carries `internal_traffic`. — [PH-SQL: `system.cohorts`; PostHog `project-get` test-account filters](https://eu.posthog.com/project/235869/sql)

### Inferences
- The single most valuable missing event is "tried the address step and was refused". It would split the 93% pre-start loss into a copy problem and a form problem.
- The second is a consent-choice event, because without it nobody can say why Google Ads and Meta report fewer conversions than the site.
- Internal visits need a reliable marker (the team already uses `utm_source=test` sometimes). Until then every small-number rate is polluted.

### Gaps
- Whether PostHog's server-side client (`packages/analytics/posthog/server.ts`) is used anywhere to record a saved enquiry was not traced. No server-side enquiry event appears in the data.
- GA4 may hold some of these steps for consenting visitors. GA4 was not reachable from this session.

## Any production runtime errors on the web, app or api Vercel projects in the last 14 days that hurt sellers or lose enquiries?

### Takeaway
No. The public site had zero runtime errors in 14 days, and both enquiries checked in the logs were saved and emailed. What the logs do show is that every enquiry's background valuation runs degraded: Land Registry feeds are refused, one PropertyData call always fails, and the model triage step has no API key on the web project.

### Cited Findings

**bellwood-web (public site)**
- Runtime error clusters: none in the last 7 days, and none for 24 Nov to 1 Dec. — [Vercel `get_runtime_errors`, project bellwood-web, windows "7d" and 24 Nov to 1 Dec 2026](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-web/logs)
- Runtime logs 24 Nov to 8 Dec: 150 lines in total, 149 on `/api/quote` and 1 on `/en`; 78 info, 72 warn, 0 error or fatal. — [Vercel `get_runtime_logs`, group_by requestPath and group_by level, since 14d, production](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-web/logs)
- Sample of the last 3 days (two enquiry requests on 7 Dec): both sent the seller's confirmation email and the internal notification. — [Vercel `get_runtime_logs`, since 3d, production, 40 lines](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-web/logs)
- Warnings repeated on both requests: Land Registry price-paid API returned 403 and the HPI API 404; PropertyData `/sourced-properties` returned 422 "Invalid radius (miles): must be an integer between 1 and 200"; no EPC record found; tenure unavailable; "[@repo/ai/claude] no API key for routed model, returning null". — [Vercel `get_runtime_logs`, same sample](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-web/logs)
- One of the two ended with "no valuation": PropertyData sold-prices timed out after 10 seconds and the Land Registry postcode and sector lookups were unreachable. — [Vercel `get_runtime_logs`, same sample](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-web/logs)
- One warning line reads "[property-data/hmlr-ppd] live fetch failed (HMLR PPD API 403), using synthetic". — [Vercel `get_runtime_logs`, same sample](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-web/logs)
- PostHog recorded 7 form sends between 24 Nov and 8 Dec, and 0 `sell_form_failed` events since 25 Oct. — [PH-SQL: daily form submits; form events by status](https://eu.posthog.com/project/235869/sql)

**bellwood-app (founder dashboard)**
- `/guide.rsc`: "Functions cannot be passed directly to Client Components", count 5 in each 7-day window, first seen 24 Sep, last 4 Dec. — [Vercel `get_runtime_errors`, project bellwood-app, both windows](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-app/logs)
- `/settings/scouting`: "Task timed out after 300 seconds", count 1, last 29 Nov. — [Vercel `get_runtime_errors`, bellwood-app, 24 Nov to 1 Dec](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-app/logs)

**bellwood-api (crons)**
- `/cron/auction-scan`: model output "did not match schema" (auction lot extraction), 1 per window, last 7 Dec. — [Vercel `get_runtime_errors`, project bellwood-api, both windows](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-api/logs)
- `/cron/overnight-research`: "all providers failed ... Too Many Requests", count 1, 25 Nov. — [Vercel `get_runtime_errors`, bellwood-api, 24 Nov to 1 Dec](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-api/logs)

### Inferences
- No enquiry appears to have been lost to a server fault in the last 14 days. About 21 log lines per enquiry and 149 lines in total fits the 7 sends PostHog counted.
- The seller is not hurt directly, because no figure is shown on screen and a person reviews every enquiry. The cost is internal: the founder gets enquiries with thin or missing valuation data and no model triage, which slows the 24-hour response.
- The "using synthetic" log line deserves a look by whoever owns the valuation code, given the project rule that the AVM never values without a real sale. This research did not trace whether that synthetic data can reach a stored valuation.
- The `/sourced-properties` 422 is a plain bug (a non-integer radius is being sent) that fails on every enquiry and is cheap to fix.
- The dashboard and cron errors are founder-facing only (the in-app guide page, a long scouting run, auction parsing, an overnight research job).

### Gaps
- Vercel runtime errors and logs show server-side console output only. HTTP status codes per request (for example how many `/api/quote` calls returned 400 or 429) are not available through this tool, and the wide-window text search timed out.
- Only 3 days of log lines were read in full (2 enquiries). The other 12 days are counts only.
- Client-side errors on sellers' devices are not captured anywhere (see the errors section).
- `kept-plugin` could not be checked: the project is not in the connected Vercel team's list.
- Whether the saved enquiries match the database could not be checked: the `bellwood` MCP server failed to connect.
