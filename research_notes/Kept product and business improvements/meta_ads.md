# Meta (Facebook / Instagram) advertising: Kept's own performance and UK quick-sale competitors

_Researched 8 Dec 2026. Read-only. Nothing in any ad account was changed._

**How to read the sources in this file**

- Kept numbers come from the `facebook_ads` MCP tools. Each number names a call ID (C1, C2 ...) from the call log in the first section. Each call lists its date range.
- Competitor ads come from `ads_library_search` (L1, L2 ...).
- Web facts come from **search-result summaries only**. The session's network blocked `www.asa.org.uk` and `developers.facebook.com`, so I could not open those pages. Treat web wording as unverified until someone reads the page.
- **Sample size warning (applies to everything below):** the account has **13 days of delivery, £259 spent and 7 leads**. No creative, audience or placement difference here is statistically reliable. They are pointers for tests, not conclusions.
- No lead's personal details were read or recorded. Aggregates only.

---

## 1. Which ad accounts, campaigns, ad sets and ads exist, which are active, and what does each optimise for?

### Takeaway
There is **one live Kept ad account** with **2 campaigns, 3 ad sets and 5 ads, all active**, and it has only been delivering since **25 Nov 2026**. One of the two main ad sets (half the spend) is **optimising for a pixel event, CompleteRegistration, that the website never sends**.

### Cited Findings

**Call log (all run 8 Dec 2026, `advertiser_job=assess_and_optimize_performance`)**

| ID | Tool and parameters | Date range |
|:---|:---|:---|
| C1 | `ads_get_ad_accounts` | n/a |
| C2 | `ads_get_ad_entities` level=campaign, Kept. account | `last_90d` (in practice 25 Nov to 7 Dec 2026: first delivery was 25 Nov, and the preset excludes today) |
| C3 | `ads_get_ad_entities` level=campaign, Kept. account | `maximum` (25 Nov to 8 Dec 2026, includes part of today) |
| C4 | `ads_get_ad_entities` level=campaign, second (legacy) account | `maximum` |
| C5 | `ads_get_ad_entities` level=adset (settings, targeting, metrics) | `last_90d` |
| C6 | `ads_get_ad_entities` level=ad | `last_90d` |
| C7 | `ads_get_creatives` for the 5 creative IDs in use | n/a |
| C8 | `ads_get_ad_entities` level=adset, breakdowns `publisher_platform` + `platform_position` | `last_90d` |
| C9 | `ads_get_ad_entities` level=adset, breakdowns `age` + `gender` | `last_90d` |
| C10 | `ads_get_ad_entities` level=adset, `time_increment=1` | 25 Nov to 8 Dec 2026 |
| C11 | `ads_get_datasets` for the Kept. account | n/a |
| C12 | `ads_get_dataset_quality`, dataset "Kept Website Pixel 1" | window not stated by the tool (recent days) |
| C13 | `ads_get_dataset_stats` aggregation=`event_total_counts` | 11 Nov 16:00 PST to 8 Dec 2026 (27 days) |
| C14 | `ads_get_dataset_stats` aggregation=`event_source`, daily | same 27 days |
| C15 | `ads_insights_performance_vs_peers` | `last_30d` (tool unavailable for this account) |
| C16 | `ads_insights_industry_benchmark` | `last_30d` (no data) |
| C17 | `ads_insights_anomaly_signal` | tool's own window |
| C18 | `ads_get_opportunity_score` | current |
| C19 | `ads_insights_performance_trend` level=ADSET | full history (tool takes no date range) |
| C20 | `ads_account_get_activity_logs` | 9 Sep to 8 Dec 2026 (124 entries) |

**Accounts**

- Two ad accounts are reachable. Source: C1.
  - **"Kept."** (ID 1446232367614146), owned by business "Wearekept.", GBP, ACTIVE, payment method on file, queryable. This is the real one.
  - A **legacy personal account** (ID 66727333), no owning business. It holds 4 campaigns created in 2013 for an unrelated retail page, all with **£0 spend**. Source: C4. Not Kept. Ignore it.

**Campaigns (both objective `OUTCOME_LEADS`, both ACTIVE, both carry `special_ad_category_country: ["GB"]`)** Source: C2.

| Campaign | Created | Budget | Status |
|:---|:---|:---|:---|
| **Leads** | 25 Nov 2026 | £10/day on each of its 2 ad sets (£20/day total) | Active, delivering |
| **Website Retargeting** | 7 Dec 2026 | £2/day at campaign level | Active, 1 impression so far |

**Ad sets** Source: C5.

| Ad set | Campaign | Performance goal | Conversion location | Optimisation event | Attribution |
|:---|:---|:---|:---|:---|:---|
| **Instant Form** | Leads | `LEAD_GENERATION` (Leads) | `ON_AD` (Meta instant form) | Instant-form lead (`leadgen`) | 7-day click, 1-day view |
| **Website** | Leads | `OFFSITE_CONVERSIONS` | Website | Pixel 4022352004728123, standard event **`COMPLETE_REGISTRATION`** | 7-day click, 1-day view, 1-day engaged view |
| **Retargeting** | Website Retargeting | `OFFSITE_CONVERSIONS` | `WEBSITE_AND_LEAD_FORM` | Pixel custom event **`sell_form_submitted`** | 7-day click, 1-day view |

- All three use bid strategy "Highest volume" (no cost cap). Source: C5.
- None is a traffic or awareness campaign. Source: C2, C5.

**Ads (all ACTIVE)** Source: C6, C7.

| Ad | Ad set | Destination | Format | CTA |
|:---|:---|:---|:---|:---|
| AD1 - Shouldn't be painful | Instant Form | Instant form | Single image (2 image crops) | Get quote |
| AD2 - We Buy Inherited | Instant Form | Instant form | Single image (2 image crops) | Get quote |
| AD1w - Shouldn't be painful | Website | `wearekept.co.uk/sell` | Image, automatic format | Get quote |
| AD2w - We Buy Inherited | Website | `wearekept.co.uk/probate` | Image, automatic format | Get quote |
| Retargeting General | Retargeting | `wearekept.co.uk/sell` | Image, automatic format | Learn more |

- **Every ad is a static image.** No video, no carousel. Source: C7 (`ad_formats` are `SINGLE_IMAGE` or `AUTOMATIC_FORMAT` with image hashes only; no `video_id`).
- **No URL parameters (UTMs) are set on any creative.** I asked for `url_tags` and none came back. Source: C7. `docs/marketing/TRACKING-EVENTS.md` gives the exact UTM string to paste, and says without it the site only records "Facebook / Instagram" from `fbclid`, with no campaign or ad name.

**Account history** Source: C20.

- 25 Oct 2026: "All website visitors" audience created. 26 Oct: a first "Leads" campaign (£20/day, UK-wide) was created, never delivered, and was deleted on 30 Oct.
- 25 Nov 2026 17:28: the current "Leads" campaign, both ad sets and four ads were created and went live.
- 4 Dec 2026: the creative on **AD2w** was swapped (new creative now links to `/probate`).
- 7 Dec 2026: the two Website ads were renamed (AD1b/AD2b to AD1w/AD2w), a "180 Website Retargeting" audience was made, and the "Website Retargeting" campaign was created. It was first named "Google Retargeting".
- **No budget changes and no pauses** since launch.
- 32 billing events from 25 Nov to 7 Dec 2026, totalling **£252.83**. None on 4 or 5 Dec.

### Inferences
- "Last 90 days" and "last 30 days" are the **same window** for this account: its whole life is 25 Nov to 8 Dec 2026.
- The Website ad set's goal looks like a setup slip. Meta is being asked to find people who will fire `CompleteRegistration`, and that event does not exist on the site (see section 3).
- `docs/META-LEADS.md` (27 Nov) says leads were "copied over by hand" before the integration. That fits a two-day gap between launch (25 Nov) and the integration, not an older campaign.

### Gaps
- The tools cannot show **drafts made by other users**, or campaigns run from an agency's own ad account. If the ad manager ran anything earlier from another account, it is not visible here.
- The exact special ad category label (housing) is not returned as a field. It is confirmed indirectly in section 5.

---

## 2. Spend, impressions, CTR, CPC, leads and cost per lead. Which creatives and audiences win or lose? Any fatigue?

### Takeaway
**£259.31 spent, 7,099 impressions, 2,114 people reached, 7 leads, £37.04 per lead** (25 Nov to 7 Dec 2026). The **instant form** produced 5 leads at **£26.20**; the **website** ad set produced 2 pixel leads at **£64.16**, both from an Audience Network click burst on one day. **Six of the seven leads came in the first seven days; the last five days produced none.**

### Cited Findings

**Campaign level** Source: C2 (`last_90d` = 25 Nov to 7 Dec 2026).

| Campaign | Spend | Impr. | Reach | Freq. | Clicks (all) | CTR (all) | Link clicks | Link CTR | CPC (link) | CPM | Landing page views | Leads | Cost per lead |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Leads | £259.31 | 7,099 | 2,114 | 3.36 | 135 | 1.90% | 90 | 1.27% | £2.88 | £36.53 | 5 | 7 | £37.04 |
| Website Retargeting | £0.02 | 1 | 1 | 1.0 | 0 | 0% | 0 | n/a | n/a | £20.00 | 0 | 0 | n/a |

- Of the 7 leads, **5 are on-Meta instant-form leads** and **2 are website `Lead` pixel events**. Source: C2 (`lead`=7, `onsite_conversion_lead_grouped`=5).
- Lifetime including part of 8 Dec: **£264.00, 7,198 impressions, 2,127 reach, 7 leads**. Source: C3.
- Average daily spend £19.95 against a £20/day budget (£259.31 over 13 days). Source: C2, C5.

**Ad set level** Source: C5.

| Ad set | Spend | Impr. | Reach | Freq. | Clicks (all) | CTR (all) | Link clicks | Link CTR | CPC (link) | CPM | LPVs | Leads | Cost per lead |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Instant Form | £131.00 | 3,379 | 1,227 | 2.75 | 68 | 2.01% | 31 | 0.92% | £4.23 | £38.77 | n/a | 5 | **£26.20** |
| Website | £128.31 | 3,720 | 1,258 | 2.96 | 67 | 1.80% | 59 | 1.59% | £2.17 | £34.49 | 5 | 2 | **£64.16** |
| Retargeting | £0.02 | 1 | 1 | 1.0 | 0 | 0% | 0 | n/a | n/a | £20.00 | 0 | 0 | n/a |

- The Website ad set's official "result" (CompleteRegistration) reads **"Not available"**. The 2 leads shown are standard `Lead` pixel events that Meta attributed anyway. Source: C5.
- Instant form: 31 form opens (link clicks) led to 5 submitted leads, about **16%**. Source: C5.

**Ad level** Source: C6.

| Ad | Ad set | Spend | Impr. | Reach | Freq. | Link clicks | Link CTR | CPM | Leads | Cost per lead |
|:---|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| AD2 - We Buy Inherited | Instant Form | £86.00 | 2,353 | 1,063 | 2.21 | 18 | 0.76% | £36.55 | 4 | **£21.50** |
| AD1 - Shouldn't be painful | Instant Form | £45.00 | 1,026 | 464 | 2.21 | 13 | 1.27% | £43.86 | 1 | £45.00 |
| AD1w - Shouldn't be painful | Website | £96.49 | 2,452 | 889 | 2.76 | 49 | 2.00% | £39.35 | 2 | £48.25 |
| AD2w - We Buy Inherited | Website | £31.82 | 1,268 | 649 | 1.95 | 10 | 0.79% | £25.09 | 0 | n/a |
| Retargeting General | Retargeting | £0.02 | 1 | 1 | 1.0 | 0 | n/a | £20.00 | 0 | n/a |

- Quality, engagement and conversion rankings are all "UNKNOWN" (too little data). Source: C5, C6.

**Creative text in use** Source: C7.

- General ads. Headlines: "Every promise, kept." / "A cash offer, in writing". Bodies: "A promise made is a promise Kept. Get a written cash offer for your property, with no pressure and no hidden fees." / "No agents. No chain. No renegotiation. Just a cash offer for your property, in writing, on your timeline." / "Selling your property shouldn't be painful. We make a cash offer in writing, and the price we confirm is the price we complete at." Description: "Free, no-obligation offer".
- Inherited ads. Headlines: "We buy inherited property" / "A cash offer, in writing" / "No renegotiation. A promise Kept." Bodies: "A cash offer for inherited property, in writing. No chain, no fees to the estate, and no renegotiation. A promise made is a promise Kept." / "Selling an inherited property can feel like one more thing to deal with. We keep it simple: one viewing, a written cash offer, and no fees to the estate." / "Selling a property as part of an estate doesn't have to be rushed. We make a written cash offer after one viewing, and you choose when to complete." Description: "Here when you're ready".
- Retargeting ad: one body, one headline ("A cash offer, in writing"), CTA "Learn more".

**Placement** Source: C8 (`last_90d`).

| Platform (both ad sets) | Spend | Share |
|:---|---:|---:|
| Facebook | £209.31 | 80.7% |
| Instagram | £38.95 | 15.0% |
| Audience Network | £10.56 | 4.1% |
| Threads | £0.49 | 0.2% |

- **Website ad set, Audience Network:** £8.61 spend (6.7% of that ad set) produced **41 of its 59 link clicks (69%)** and **both of its "leads"**. Classic: £3.60, 788 impressions, 26 link clicks, 2 leads. Rewarded video: £5.01, 114 impressions, 15 link clicks. Source: C8.
- **Website ad set, Facebook and Instagram:** FB feed £66.26, 1,712 impressions, 12 link clicks, 0 leads. FB Reels £28.92, 541 impressions, 5 link clicks, 0 leads. IG feed £13.47, 288 impressions, 0 link clicks. IG Reels £6.77, 115 impressions, 1 link click. Source: C8.
- **Instant Form ad set:** FB feed £74.42, 2,157 impressions, 2 leads (£37.21 each). **FB Reels £29.95, 689 impressions, 2 leads (£14.98 each).** IG Reels £4.51, 100 impressions, 1 lead. IG feed £7.04, IG Stories £5.36 and FB Stories £5.52: 0 leads. Source: C8.
- Taking Audience Network out: about **48 link clicks on 6,107 impressions (0.79% link CTR)** for £248.75, about **£5.18 per link click**. Derived from C2 and C8.

**Age and gender** Source: C9 (`last_90d`, both ad sets added together).

| Age | Spend | Share of spend | Leads |
|:---|---:|---:|---:|
| 18 to 24 | £4.88 | 1.9% | 0 |
| 25 to 34 | £9.96 | 3.8% | 0 |
| 35 to 44 | £24.28 | 9.4% | 0 |
| 45 to 54 | £54.15 | 20.9% | 2 |
| 55 to 64 | £82.46 | 31.8% | **0** |
| 65+ | £83.58 | 32.2% | **5** |

- Leads by gender: **5 female, 2 male**. Source: C9.
- The 2 website leads were both 65+ female on Audience Network classic. Source: C8, C9.

**Trend (daily)** Source: C10 (25 Nov to 8 Dec 2026).

| Period | Spend | Impr. | Link clicks | Leads | Cost per lead | CPM |
|:---|---:|---:|---:|---:|---:|---:|
| 25 Nov to 1 Dec (7 days) | £150.67 | 4,162 | 64 | 6 | £25.11 | £36.20 |
| 2 Dec to 7 Dec (6 days) | £108.64 | 2,937 | 26 | 1 | £108.64 | £36.99 |

- Instant-form leads landed on 26, 27, 29, 30 Nov and 3 Dec. Both website leads landed on **27 Nov**. Source: C10.
- **4 to 8 Dec: £71.57 spent, 0 leads.** Source: C10.
- **27 Nov, Website ad set:** 29 link clicks on £7.13 and a 5.68% CTR, against 1 to 4 link clicks on every other day. Source: C10.
- **Spend dipped on 4 and 5 Dec**: £9.31 and £2.03 across both ad sets, against £20 to £30 on other full days. Source: C10.
- Meta's trend tool: Website ad set CTR "12.15% change, BAD", cost per link click "36.51% change, BAD". Instant Form CTR "61.00% change, GOOD", conversion rate "81.92% change, BAD", cost per result "5.70% change, BAD". Source: C19.

**Frequency and fatigue**

- Ad set frequency is 2.75 and 2.96 over 13 days; campaign frequency 3.36; daily frequency 1.3 to 2.4. Source: C5, C2, C10.
- Meta's anomaly check found **no** creative fatigue, auction overlap or narrow-audience issue. Source: C17.

### Inferences
- **The instant form is the only thing that clearly produced leads**, and the inherited-home ad did most of it (4 of 5). On 5 leads this is a hint, not a result.
- **The website ad set's two "leads" look weak.** They came from Audience Network on the one day with a click spike. Audience Network is known for accidental taps. They may be real, a test, or junk. Check the two site enquiries dated 27 Nov in Quotes before trusting them. If they are not real, the website ad set has spent £128 for nothing measurable.
- **The 65+ group gave 5 of 7 leads on a third of the spend. The 55 to 64 group took the same spend and gave none.** Too small to act on, and age cannot be targeted anyway (section 5).
- **Reels may be cheaper than feed for form leads** (£14.98 against £37.21). Two leads each. Worth a proper test with a vertical asset.
- **Frequency near 3 in under two weeks on a 2,100-person reach is high for the money.** Meta is showing the same four images to a small pool. Not fatigue yet by Meta's test, but there are only two creative ideas in rotation.
- **The lead flow has slowed**: 6 leads in week one, 1 in the six days after. Causes cannot be separated at this size: chance, the 4 to 5 Dec delivery dip, the 4 Dec creative swap, or early fatigue.
- **Real link CTR is about 0.8%** once Audience Network is removed. The headline 1.27% flatters the ads.

### Gaps
- **Why delivery dipped on 4 and 5 Dec** is not shown. No status or budget change is logged for those days (C20). A billing threshold or payment hold is possible but not confirmed.
- Whether the two 27 Nov website leads were genuine sellers. The dashboard database connector (`bellwood` MCP) failed to connect in this session, so I could not check Quotes.
- No video metrics exist because no video has run.

---

## 3. Is the pixel / dataset / Conversions API healthy? Is the account optimising on a real signal?

### Takeaway
The pixel is **technically healthy** (fresh, server and browser events both arriving, match quality 9.3 out of 10 on `Lead`). The **signal is thin and partly mis-wired**: the Website ad set optimises for an event with **zero** occurrences, and the pixel only sees visitors who accept advertising cookies, so Meta saw **5 landing-page views from 59 paid clicks**.

### Cited Findings
- Two datasets are attached to the account. **"Kept Website Pixel 1"** (created 15 Oct 2026) is active and last fired 7 Dec 2026, both browser and server. **"Kept - Website"** (created 13 Oct 2026) has **never fired**. Both sit under a different business ID from the one that owns the ad account. Source: C11.
- **Events received in 27 days** (11 Nov to 8 Dec 2026): `kept_consent` 193, `PageView` 155, `sell_form_step` 51, `scroll` 24, **`Lead` 18**, **`sell_form_submitted` 18**, `sell_form_started` 18, `situation_form_step` 12, `situation_form_started` 6. Source: C13.
- **`CompleteRegistration` does not appear at all** in those 27 days. Source: C13. It is the event the Website ad set optimises for. Source: C5.
- **No `situation_form_submitted` event** appears, although `situation_form_started` fired 6 times. Source: C13. AD2w sends people to `/probate`, which uses the situation form. Source: C7.
- **Server events arrive as well as browser events** on every active day, usually in equal or greater numbers (for example 7 Dec: 43 server, 19 browser; 27 Nov: 24 and 24). Source: C14.
- **Event match quality:** `Lead` 9.3 / 10 and `sell_form_submitted` 9.3 / 10 (email, phone, first name, IP, user agent and `fbp` all at 100% coverage; country 66.7% on `Lead`). `PageView` 6.1 / 10 (`fbc` click ID on 90.9%). No delayed events. No diagnostics raised. Source: C12.
- Meta lists `sell_form_submitted` as used for optimisation by the Retargeting ad set only. Source: C12.
- A `SubscribedButtonClick` automatic event is also being received (5 in the quality window). Source: C12.
- The site fires Meta's standard `Lead` on every successful form, plus custom events, and **only after the visitor accepts advertising cookies**. It sends hashed email, phone and name with `Lead`. The Meta pixel is loaded through the ad manager's GTM container, not the site's own code. Source: `docs/marketing/TRACKING-EVENTS.md`; `apps/web/lib/consent-tags.ts`; `apps/web/components/cookie-consent.tsx`.
- The repo contains **no Conversions API code**. A search for server-side Meta event calls found none. Source: repo grep, 8 Dec 2026.
- Website ad set: **59 link clicks, 5 landing-page views** (8.5%). Source: C5. Leaving out the 41 Audience Network clicks: 18 link clicks, 5 landing-page views (28%). Source: C5, C8.
- Meta's opportunity score for the account is **93 / 100**. Its only recommendation: the Instant Form ad set is "budget limited" (+5 points). Source: C18.

### Inferences
- **The Website ad set is optimising on nothing.** With zero `CompleteRegistration` events, Meta has no examples to learn from, so delivery is close to untargeted. The correct event is `Lead` (or `sell_form_submitted`), which the pixel does receive.
- **Even the right event is a weak signal today.** 18 `Lead` events in 27 days from *all* traffic (Google, organic, tests, Meta) is far below the volume Meta's delivery system is usually said to need to settle (commonly quoted as about 50 a week per ad set; not verified in this session). The instant form gives Meta a cleaner, on-platform signal.
- **Consent gating is doing its job, and it costs signal.** Meta sees roughly a quarter of real Facebook and Instagram clickers as page views. This is a privacy choice the site made on purpose; it should stay. It does mean website-conversion campaigns on Meta will stay starved at this spend.
- **Some server-side forwarding exists outside the repo** (the dataset shows server events, the repo has no code for them). It is probably set up by the ad manager through GTM or Meta's gateway. Worth confirming it respects the same consent rule as the browser tag.
- `sell_form_started` equalling `sell_form_submitted` (18 and 18) is odd for real traffic. It may reflect internal testing or how the events are counted. Do not read a 100% completion rate into it.
- The opportunity score of 93 says the account follows Meta's setup checklist. It does **not** catch the wrong optimisation event.

### Gaps
- Who runs the server-side events, and whether they are consent-gated, could not be seen from the tools or the repo.
- Whether Meta de-duplicates the browser and server copies of each event correctly (the counts in C13 may be de-duplicated or not).
- The match-quality window length is not stated by the tool.

---

## 4. Lead quality: what does the form ask, and is there a feedback loop back to Meta?

### Takeaway
The instant form asks for **name, email, phone, property type, condition and how quickly they want to sell. It does not ask for an address or postcode.** Leads flow **one way** (Meta to Kept's Quotes). **Nothing about lead quality goes back to Meta**, so Meta optimises for "anyone who submits a form".

### Cited Findings
- The integration saves each instant-form lead as a **draft quote**, gives it a pipeline card at "New", raises a "New Meta lead" action due in 24 hours, and emails the two founders a short alert. **Nothing is sent to the seller.** Source: `docs/META-LEADS.md` ("What happens to a lead").
- "**No valuation.** The form does not ask for an address, and the AVM never values without one." Source: `docs/META-LEADS.md`.
- The doc already says: "Ask the ad manager to add Meta's **Street address** and **Post code** questions. The code picks them up with no change." Source: `docs/META-LEADS.md` ("Add the address to the form").
- The parser reads `full_name`, `email`, `phone_number`, `street_address`, `city`, `post_code`, and stores every other question verbatim. It also stores Meta's own `campaign_name`, `adset_name`, `ad_name`, `form_id`, `platform` and `is_organic`. Source: `apps/api/app/cron/_lib/meta-leads.ts`.
- The test fixture modelled on the live campaign ("Leads" / "Instant Form" / "AD2 - We Buy Inherited") has these questions: full name, email, phone number, "What kind of property?", "What condition is the property in?", "How quickly are you looking to sell?". Source: `apps/api/__tests__/meta-leads.test.ts`.
- Leads arrive by webhook (`/webhooks/meta-leads`, seconds) with a half-hourly sweep as a safety net (`/cron/meta-leads-sync`, last 7 days). Source: `docs/META-LEADS.md`.
- **No feedback loop exists.** The repo has no code that sends lead status to Meta, and the dataset quality report returned a **`web` channel only**: no `crm` and no `offline` channel. Source: repo grep 8 Dec 2026; C12.
- Meta's "Conversion leads" goal, with a CRM integration through the Conversions API, is described by Meta as able to yield higher-quality leads, and currently works only with instant-form lead ads. Source (search summary, page not opened): [Meta developer docs, Conversions API for CRM](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration).
- Vendor-reported results for that setup: an average 21% lower cost per quality lead in a test of 1,031 advertisers (28 Jul to 11 Aug 2025), and a separately quoted 15% figure attributed to Meta. Source (search summary, vendor claims, not independent): [Make blog](https://www.make.com/en/blog/meta-make-conversions-api-for-crm).
- One vendor page says the CRM integration is only available to advertisers with 200+ leads a month. Source (search summary, may be out of date): [Zapier](https://zapier.com/l/meta-conversions-api-crm).

### Inferences
- **With no address, a founder must phone every lead before anything can be assessed.** That protects the "first contact is yours" rule, and it also means junk and out-of-area leads cost founder time. A postcode question would let the pipeline show the area at a glance.
- **Kept already holds the data a feedback loop needs.** Each Meta lead has Meta's lead ID and ends up on a pipeline card with a stage and, if lost, a reason (`DealPlan`). Sending "contacted", "viewing booked" and "offer sent" back to Meta is a small build.
- **At about 12 leads a month, a quality-optimised campaign would not have enough data to learn.** The loop is worth building for *measurement* first (cost per viewing booked, by ad). Switching Meta's optimisation to it only makes sense at much higher volume, and the 200-a-month figure, if still true, would rule it out for now.
- The form's type (Meta's "more volume" or "higher intent" with a review screen) could not be read. If it is "more volume", pre-filled details make accidental submits likely.

### Gaps
- **The live form itself was not read.** The ads tools here expose no lead-form reader, so the question list comes from the repo's test fixture and docs. Intro text, privacy link, form type and thank-you screen are unknown.
- **Actual lead quality is unmeasured in this file.** How many of the 5 form leads answered the phone, were real owners, or reached a viewing sits in the dashboard, which I could not query. This is the single most useful missing number.
- Whether a lead's answers to "how quickly" and "condition" predict a viewing. Not enough leads yet.

---

## 5. Special ad category (housing) in the UK: is it in play, and how does it limit targeting?

### Takeaway
**Yes, it is in play.** Kept's campaigns are flagged for GB and its ads are filed under "Housing" in the Ad Library. In practice: **no age, gender, interest or lookalike targeting**. Kept can still choose **locations** (county level works) and use **its own website-visitor audiences**. **Creative and the form are the only real targeting levers.**

### Cited Findings
- Both Kept campaigns return `special_ad_category_country: ["GB"]`. Source: C2.
- All 6 Kept ads (active and inactive) are returned when the Ad Library is filtered to `ad_type=HOUSING_ADS`. Source: L1b (`ads_library_search`, Kept page, GB, ALL statuses, HOUSING_ADS, 8 Dec 2026).
- All three ad sets target **age 18 to 65+ with no gender, interest or behaviour filters**. Source: C5.
- Location targeting in use: **Essex and Kent** as county-level areas for both prospecting ad sets; a **148 km radius around central London** for retargeting. Source: C5.
- "Advantage+ audience" is **on** for both prospecting ad sets and **off** for retargeting. Source: C5.
- The Retargeting ad set uses two website custom audiences (all visitors, 180 days) and is active. Source: C5.
- Meta's documentation says housing, employment and credit advertisers must declare the special ad category, and that the targeting restrictions apply to advertisers in, or targeting, the US, Canada and Europe; lookalike audiences are among the limits. Source (search summary, page not opened; the UK is not named in the snippet): [Meta developer docs, Special Ad Category](https://developers.facebook.com/docs/marketing-api/audiences/special-ad-category).
- A practitioner guide describes the restrictions as: no age, gender or detailed-targeting options, narrowed location options, no lookalikes, limits on exclusions. Source (secondary, search summary): [Jon Loomer, Special Ad Categories](https://www.jonloomer.com/special-ad-categories-meta-ads/).
- UK competitors are filed under the same category: a search limited to HOUSING_ADS in GB returned an estimated **1,629 active ads** for "sell your house fast" and **248** for "cash house buyer". Source: L2, L3.

### Inferences
- **Kept cannot aim at "55+", "recently bereaved" or "homeowners".** Any plan that depends on demographic or interest targeting on Meta will not work. The message has to pick its own audience: "inherited property", "sale fallen through", "moving into care".
- **Location is the one real dial.** Essex and Kent today. Widening or narrowing the map is the only audience test available besides creative.
- **Retargeting is allowed and is the only "warm" audience.** It is tiny, because it is built from the consent-gated pixel (155 page views in 27 days, C13).
- **Lookalikes of past sellers are not available.** A customer-list upload would not unlock them under this category.

### Gaps
- **Meta's exact current UK rules were not read first-hand** (minimum radius, whether postcode targeting is blocked in GB, exclusion rules). The developer page was blocked by the session network. Kept's live setup shows what is permitted in practice today.
- Whether a customer-list custom audience (for exclusion of existing leads) is usable under the category.

---

## 6. How does Kept compare with benchmarks and peers?

### Takeaway
**No benchmark is available.** Both of Meta's comparison tools returned nothing for this account, and I found no reliable UK property cost-per-lead benchmark. The only fair comparison today is Kept against itself.

### Cited Findings
- `ads_insights_performance_vs_peers` is "unavailable for this ad account". Source: C15 (`last_30d`).
- `ads_insights_industry_benchmark` returned "No industry benchmark data available for the given criteria." Source: C16 (`last_30d`).
- Opportunity score 93 / 100. Source: C18.
- No anomalies flagged. Source: C17.
- Kept's own figures for reference: CPM £36.53, link CTR 1.27% (about 0.79% without Audience Network), cost per link click £2.88 (about £5.18 without Audience Network), cost per instant-form lead £26.20, cost per lead overall £37.04. Source: C2, C5, C8.
- The marketing plan's Phase 1 budget is £1,000 a month on paid acquisition, with Meta retargeting pencilled at 10% of the channel mix. Source: `docs/marketing/PLAN.md`.
- The web search for a UK property lead-ad benchmark returned no figure. Source: WebSearch, 8 Dec 2026.

### Inferences
- **Meta is running at about £600 a month** (£20/day), mostly on cold prospecting. That is well above the 10% retargeting-only share in the plan. Either the plan has moved on or the account has drifted from it. The plan doc should be brought in line with whichever is true.
- A CPM in the high £30s is consistent with a restricted (housing) category, an older audience and a small geography, but without a benchmark that is a guess.
- **The number that matters is not in Meta at all**: cost per *qualified* enquiry (a real owner, in area, who takes the call). At 5 form leads, if 2 were qualified, that is about £65 each; if 4 were, about £33. It needs the dashboard to answer.

### Gaps
- No peer or industry numbers from Meta. Likely cause: the account is two weeks old and too small.
- No sourced UK benchmark for cash-buyer or estate-agency lead ads.
- No comparison with Kept's Google Ads cost per enquiry (outside this brief; another researcher may hold it).

---

## 7. What are UK competitors running in the Ad Library?

### Takeaway
The category is **crowded and loud**: an estimated **1,629 active UK housing ads** match "sell your house fast". Competitors lead with **speed and an instant figure** ("cash offer in 24 hours", "7 days", "enter postcode"). **Nobody leads with a price that holds, or with saying who they are wrong for.** Most ads seen are **under five weeks old**; the longest-running cash-offer ad seen has run **114 days**.

### Cited Findings

**Search log (`ads_library_search`, country GB, run 8 Dec 2026)**

| ID | Query | Filter | Estimated total |
|:---|:---|:---|---:|
| L1 / L1b | Kept's own page | ALL statuses; then HOUSING_ADS | 6 / 6 |
| L2 | "sell your house fast" | ACTIVE, HOUSING_ADS | 1,629 |
| L3 | "cash house buyer" | ACTIVE, HOUSING_ADS | 248 |
| L4 | "probate property" | ACTIVE, HOUSING_ADS | 21 |
| L5 | "We Buy Any Home" (keyword) | ACTIVE, HOUSING_ADS | 9,694 (mostly unrelated property ads) |
| L6 | We Buy Any Home (page) | ACTIVE | 4 |
| L7 | Pages: Springbok Properties, GoodMove UK, Bettermove, Quick House Buyers, Fast House Sale, Sold by Sunday, The Property Buyer | ACTIVE | 134 (50 returned) |
| L8 | "Property Solvers" | ALL statuses, HOUSING_ADS | 24 |
| L9 to L12 | "The Property Buying Company", "National Homebuyers", "Quick Move Now", "Open Property Group" | ALL statuses, HOUSING_ADS | no ads from pages with those names in the first 12 results of each |

- Keyword searches **without** the housing filter returned unrelated global ads (drama apps, shops). Only the HOUSING_ADS filter gave usable UK results. Source: three unfiltered searches, 8 Dec 2026.

**Named competitors**

| Advertiser | Active ads seen | Headlines (link titles) | Earliest start seen | Source |
|:---|---:|:---|:---|:---|
| **We Buy Any Home** | 4 | "Quick home sale" (all four) | 4 Dec 2026 | L6 |
| **Springbok Properties** | 16 | "Selling A House? Get An Offer!", "Inherited A House? Get An Offer!", "Get A Cash Offer For Your House > Enter Postcode", "What Is Your Cash Property Offer? Enter Postcode", "Fast Cash Property Offer >" | 18 Nov 2026 | L7, L4 |
| **GoodMove UK** | 9 | "Turn bad moves into GoodMove!", "Selling Your Home is as Simple as 1-2-3!", "Cash Offer It's that easy!" (emoji in each) | 25 Nov 2026 | L7 |
| **Bettermove** | 12 | "Sold in as little as 7 days", "Cash for your house in as little as 7 days", "A cash offer for your home, in an instant", "We'll pay your legal fees", "Your legal fees, covered", "A firm offer and a date in the diary", "Sell your home without a single viewing", "We buy your home. No viewings.", "Sell your home with no chain", "Put your house sale on fast-forward" | 4 Dec 2026 | L7 |
| **Property Solvers** | none confirmed active | "Sell your house fast with no fees" | last ad seen started 13 Apr 2026; earlier ones 27 Jan and 20 Mar 2026 | L8 |
| **The Property Buying Company, National Homebuyers, Quick Move Now, Open Property Group** | not found | n/a | n/a | L9 to L12 |

**Other UK cash-buyer advertisers surfaced**

- **Quick House Buyers:** "Sale fallen through? Get a cash offer", "No need to find a buyer first", "Sell your house as it is", "We're the buyer". Earliest start 10 Nov 2026. Source: L7.
- **Sold by Sunday:** "Cash Offer Within 24 Hours", "£85,000 Paid in Just 14 Days", "Inherited a Property? Get an Offer in 24 Hours". Started 11 Nov 2026. Source: L7, L4.
- **Fast House Sale:** "Sell Your House For Close To Market Value In 7-Days*" (6 copies). Started 23 Nov 2026. Source: L7.
- **Sell Scotland:** "Fair Cash Offer + Fast Sale" (13 or more copies, most started 7 Dec 2026). Source: L2.
- **Secure Space Housing:** "Sell Your House Before Your Moving Date", "Get An Offer Before You Pay For Repairs", "Sell Your 2–4 Bed House For Cash", "Stop Prepping For Viewings, Sell For Cash", "Sell An Inherited House At Your Own Pace". Started 24 Nov 2026. Source: L3, L4.
- **Tareton Property Wealth:** "Sell Your House Direct To A Cash Buyer", "Sell Your House Without Waiting On Another Chain", "Sell Your Peterborough House As It Is". Started 29 Nov 2026. Source: L3.
- **Sorted-Homes:** "Get Your Cash Offer in 24 Hours" (5 copies). Source: L3.
- **Trinity Properties:** "Receive a cash offer within 48 hours". **Sell My House Quickly:** "Fair Cash Offer — No Fees". **Heritage Property Consultants:** "Sell Your Property in as Little as 7 Days". **Apex Home Buyers:** "Get Your Quote Now". **City Move Property:** "Need to Sell Quickly? Get a Private Cash Offer". **SwiftMove Home Buyers:** "Get a Free, No-Obligation Quote for Your Flat". **Property Problem Solving Experts:** "What is your house worth as it stands?". Source: L2.
- **Swale Homes** (Swale is a district of Kent, inside Kept's target area): "We Want to Buy Your Property". Source: L5.
- **Kerry Buys Houses UK:** "I'll buy it as it is". **Smiths Developments:** "Local buyer – any condition". **Kyley Group Properties:** "Sell Your London Rental for Cash". **Mre.:** "Sell your house for free*". Source: L3.
- **Tenanted-property buyers:** Let Property (Glasgow, Newcastle, England pages): "ACT NOW! Sell Your Tenanted Property", "Full Market Value Tenanted Property Sale". Caledonia Portfolio: "Sell Tenanted Property Fast". Source: L2.

**Inherited / probate angle (only 21 active housing ads matched)** Source: L4.

- Springbok: "Inherited A House? Get An Offer!" Sold by Sunday: "Inherited a Property? Get an Offer in 24 Hours". Secure Space Housing: "Sell An Inherited House At Your Own Pace". RSBN Developers: "Inherited a property you don't want?" (5 Nov 2026). Bexley Real Estates: "Sell An Inherited Property Without The Hassle" (22 Oct 2026). Dragon Property Ventures: "100 CASH OFFER ON ANY HOUSE".
- **Content-led, not offer-led:** Mark Beaumont.com, "Council Tax on a house after someone dies" (started 3 Dec 2026).
- Estate agents also bid on it: Leightons Estate Agency carousel with a "Probate or Inherited Property" card (23 Sep 2026); Purplebricks "Book your sales valuation!" (23 Oct 2026).

**Longest-running ads seen (to 8 Dec 2026)**

- **The Property Buyer**, "Selling Your House - Compare Cash Offers!": started 16 Aug 2026, **114 days**. Source: L4.
- **Express Estate Agency**, "Get A Cash Offer Today": started 26 Aug 2026, **104 days**. Source: L4.
- Leightons Estate Agency carousel: 23 Sep 2026, 76 days. Source: L4.
- Among the named quick-sale brands, the oldest active ad seen is Quick House Buyers (10 Nov 2026, 28 days) and Springbok (18 Nov 2026, 20 days). Source: L7.
- Kept's own: first delivery 25 Nov 2026; headlines "Every promise, kept." and "A cash offer, in writing". Source: L1.

**Recurring patterns in the headlines** Source: L2 to L8.

- **Speed with a number:** "7 days" (Bettermove, Fast House Sale, Heritage), "24 hours" (Sorted-Homes, Sold by Sunday), "48 hours" (Trinity), "14 days" (Sold by Sunday).
- **A figure up front:** "Enter Postcode" to get "your cash offer" (Springbok); "in an instant" (Bettermove); "Get Your Quote Now" (Apex).
- **Price reassurance:** "Fair Cash Offer", "Close To Market Value", "Full Market Value".
- **No cost:** "No Fees", "We'll pay your legal fees", "for free*".
- **No hassle:** "No viewings", "as it is", "any condition", "Stop Prepping For Viewings".
- **Situation hooks:** inherited; "Sale fallen through?"; "Before Your Moving Date"; "Before You Pay For Repairs"; tenanted or rental property.
- **Many near-identical copies** of one ad per advertiser (Sell Scotland 13+, Springbok 8 of one headline, Fast House Sale 6).
- **Mass refreshes:** We Buy Any Home, Bettermove and Sell Scotland each restarted their whole set within the last five days.

### Inferences
- **Kept cannot and should not match the speed claims.** "Offer in 24 hours" and "7 days" are exactly the claims CLAUDE.md forbids. Kept's honest position is slower and firmer: a person views, a written offer follows within two working days of viewing, and the price holds.
- **The gap in the market is certainty, not speed.** Only Bettermove's "A firm offer and a date in the diary" comes near it. No one seen says the price will not drop, and no one says "an agent may get you more".
- **Kept's current headlines are brand lines, not hooks.** "Every promise, kept." tells a stranger nothing about what Kept does. Competitors name the situation in the headline. Kept's best ad so far is the one that does ("We buy inherited property").
- **Probate on Meta is thinly contested** (21 active housing ads against 1,629 for the generic term), and it is Kept's lead segment. The one content-led ad there ("Council Tax on a house after someone dies") shows a softer way in that suits Kept's voice and its guides.
- **Short ad lifetimes suggest fast fatigue or constant testing.** The few long runners are comparison ("Compare Cash Offers!") and plain ("Get A Cash Offer Today") offers.
- **The situations competitors hook on map onto Kept's own landing pages**: chain break, relocation, problem property, inherited. Kept has pages for each and ads for only one.
- **A local Kent buyer (Swale Homes) is advertising in Kept's patch.**

### Gaps
- **The Ad Library tool returns only the headline, page, dates and a link.** It gives **no body text, no image or video, no format, no spend and no reach**. So formats (video against static), on-image claims and offers could not be assessed. Someone needs to open the snapshot links by hand for that.
- **Results cap at 50 per search with no paging.** For pages with more ads (the seven-page search had 134), older ads may exist that were not returned. "Earliest start seen" is a floor, not the true longest run.
- **Four named brands were not found** (The Property Buying Company, National Homebuyers, Quick Move Now, Open Property Group). Keyword search matches loosely and I did not have their page IDs. This does **not** show they are not advertising.
- Property Solvers' results came from an all-statuses search, so whether any are still active is unknown.
- Inactive (ended) ads and their run lengths were not pulled, so true "winners that ran for a year" cannot be identified.

---

## 8. UK rules on quick-sale advertising that shape what Kept can say

### Takeaway
The ASA has repeatedly ruled against quick-sale ads for **absolute or unqualified claims**: guaranteed speed, "100% of market value", and implying a firm buys directly when it does not. **Qualifiers must be in the ad itself.** Kept's own ads say **"No renegotiation"** flat out, while Kept's copy rules say three exceptions exist and must **always** be stated.

### Cited Findings
_All web items below are from search summaries; the ASA pages could not be opened in this session._

- **Rapid Sale:** the claim "Cash in Bank in 7 Days 'Guaranteed'" was found misleading; the firm was told not to use it unless it could show customers always got their money within seven days. Source: [ASA ruling, Rapid Sale](https://www.asa.org.uk/rulings/rapid-sale-a15-304018.html).
- **We Buy Any House (Eclectic Financial Solutions):** found misleading because the company generally did not buy properties directly from sellers despite cash-buyer messaging. Source: [ASA ruling, Eclectic Financial Solutions](https://www.asa.org.uk/rulings/eclectic-financial-solutions-ltd-a14-276823.html).
- **A 2017 ruling:** a firm claiming to pay up to 100% of market value, "fast", was ordered to drop the claims. Source: [Mortgage Solutions, 5 Apr 2017](https://www.mortgagesolutions.co.uk/news/2017/04/05/property-firm-ordered-remove-misleading-fast-sale-claims-asa/).
- **BDW Trading (David Wilson Homes):** "100% market value" claims were misleading because a material qualifier sat only in small print; the ASA said it needed to be in the ad itself. Source: [ASA ruling, BDW Trading](https://www.asa.org.uk/rulings/bdw-trading-ltd-a13-242103.html).
- **Not upheld, Property Rescue:** leaving out that sellers would not get full market value was not misleading, because people respond to such ads mainly for speed. Source: [ASA ruling, Property Rescue](https://asa.org.uk/rulings/property-rescue-ltd-a16-333913.html).
- ASA rulings also exist against **Springbok Properties** and **Express Estate Agency** (both advertising on Meta now); their content was not retrieved. Source: [ASA, Springbok Properties](https://www.asa.org.uk/rulings/springbok-properties-a13-252195.html); [ASA, Express Estate Agency](https://www.asa.org.uk/rulings/express-estate-agency-ltd-a13-226041.html).
- **OFT / CMA, 2013:** after a market study, formal investigations were opened into quick house sale providers; firms gave undertakings, including not to reduce conditional or final offer prices without a valid reason. Source: [GOV.UK, CMA case: providers in the quick house sales sector](https://www.gov.uk/cma-cases/providers-in-the-quick-house-sales-sector-investigation).
- The OFT said sellers to quick-sale firms usually receive around 10 to 25% less than market value. Source: [MoneySavingExpert, Aug 2013](https://blog.moneysavingexpert.com/news/2013/08/quick-house-sale-firms-warned-on-shoddy-practice).
- National Trading Standards warned in 2020 about "quick sale agents" and advised an independent solicitor review. Source: [National Trading Standards](https://www.nationaltradingstandards.uk/news/bbc-radio-4-report-on-quick-sale-agents).
- No dedicated CAP "quick sale" advice page was found; the nearest is CAP's sale-and-rent-back entry. Source: [CAP Advice Online, sale and rent back](https://asa.org.uk/advice-online/property-sale-and-rent-back.html).
- **Kept's own binding rules:** the promise is 24-hour response, we view every property, written offer within two working days of viewing (binding upon Kept for a week), completion in weeks, as little as two weeks. "Three documented renegotiation exceptions, always stated." "Sellers pay their own legal costs; we pay ours. Never imply the offer figure lands whole." "No numbers in probate copy." Never: urgency timers, "instant cash", exclamation marks. No indicative offers and no figure before viewing. Source: `docs/brand/KEPT.md` (Copy truth rules); `CLAUDE.md` (Public promises).
- **Kept's live ad text includes:** "No agents. No chain. No renegotiation."; headline "No renegotiation. A promise Kept."; "the price we confirm is the price we complete at"; "no hidden fees"; "no fees to the estate". Source: C7.
- Every Kept prospecting ad uses the CTA button **"Get quote"**. Source: C7.

### Inferences
- **"No renegotiation" with no exceptions stated breaks Kept's own rule** ("always stated") and is the kind of absolute claim the ASA has ruled against when a qualifier lives elsewhere (the BDW logic). It is also the sector's historic sore point (the 2013 undertakings were about late price cuts). This is the most important copy fix. A short line such as "The only exceptions are set out in your offer letter" would bring it in line, checked first against the live site's exact wording.
- **"No fees to the estate" and "no hidden fees" should be checked against "sellers pay their own legal costs".** True as a statement about Kept's fees; it could be read as "the sale costs you nothing".
- **"Get quote" may set the wrong expectation.** Kept gives no figure before a viewing. A seller who taps "Get quote" and gets a phone call may feel misled. "Learn more" or "Contact us" fits the real next step.
- **Kept's ads are otherwise clean.** No speed claims, no price or percentage, no numbers in probate copy, no urgency. That is a real difference from the competitor set, and several competitor claims ("7 days", "close to market value", "24 hours") look like the type the ASA has acted on.
- Kept **does** buy with its own capital (per the site's FCA disclosure page text in the repo), so the "not really the buyer" problem does not apply, and "we're the buyer" is a claim Kept can make firmly.

### Gaps
- **No ruling was read in full**, so dates, media and exact wording are unverified. Before relying on any of them in a decision, open the ASA pages.
- No ASA ruling from 2024 to 2026 on quick-sale Meta ads was found.
- Whether the current law on unfair commercial practices (the 2024 Act that replaced the 2008 Regulations) adds anything specific for quick-sale firms was not researched.
- The live site's exact wording of the three renegotiation exceptions was not re-read for this file.

---

## 9. What tests would most likely lower cost per qualified enquiry? (ranked)

### Takeaway
**Fix the plumbing before testing creative.** Three zero-cost fixes come first (wrong optimisation event, Audience Network, missing UTMs), then form changes that raise lead quality, then situation-led creative. With about £600 a month and about 12 leads a month, **run one test at a time** and judge on calls and viewings, not on Meta's lead count.

### Cited Findings
- Website ad set optimises for `COMPLETE_REGISTRATION` (C5); that event has 0 occurrences in 27 days while `Lead` has 18 (C13).
- Audience Network: 6.7% of Website ad set spend, 69% of its link clicks, both of its leads, on one day (C8, C10).
- No UTMs on any creative (C7); the paste-ready string is in `docs/marketing/TRACKING-EVENTS.md`.
- Instant form: 5 leads at £26.20; website: 2 at £64.16 (C5). Inherited ad: 4 leads at £21.50 (C6).
- Form asks no address or postcode; the code already accepts both (`docs/META-LEADS.md`).
- No quality feedback to Meta (C12; repo).
- Budget is split £10 / £10 across two ad sets with two ads each, plus £2 retargeting (C5). Meta flags the Instant Form ad set as budget limited (C18).
- All creative is static image; Reels placements gave form leads at £14.98 against £37.21 in feed, on 2 leads each (C7, C8).
- Age, gender and interest targeting are unavailable (section 5).
- Competitors lead with situation hooks and speed; none leads with a firm price or with who they are wrong for (section 7).
- "No renegotiation" is stated without the exceptions (C7; `docs/brand/KEPT.md`).

### Inferences

**Ranked changes to test.** Each is a recommendation for the founder and ad manager. None has been made.

**A. Fix now (no test needed, no extra spend)**

1. **Point the Website ad set at the right event, or pause it.**
   - Today it optimises for an event that never fires. Either switch it to `Lead`, or pause it and move its £10/day to the instant form until the pixel has volume.
   - **My lean: pause and consolidate.** At 18 `Lead` events a month from all sources, the website signal is too thin for Meta to learn from, and the instant form is producing at under half the cost.
   - **Case against:** website enquiries carry an address and go through Kept's own form, so they may be better quality. If the two 27 Nov website leads turn out to be real sellers, keep the ad set and fix the event instead.
2. **Remove Audience Network from the Website ad set** (and the Retargeting one). It buys clicks that do not load the page.
3. **Add the UTM string to every ad** so each website enquiry names its campaign and ad in Kept's own record.
4. **Fix the "No renegotiation" wording** to state or point to the exceptions, and check "no fees to the estate". This is a compliance fix, not a performance test.
5. **Swap "Get quote" for "Learn more" or "Contact us"** on prospecting ads, to match the no-figure-before-viewing rule. (Could be run as a test: it may cost some clicks and gain better-matched leads.)

**B. Measure properly (needed before any creative test means anything)**

6. **Define "qualified enquiry" and count it weekly per ad.** Suggested: real owner or executor, property in the buying area, answered or returned the call. The pipeline already stores ad name and stage. A simple weekly table of spend, leads, qualified, viewings booked, by ad, is the scoreboard. **Without this, every test below is judged on the wrong number.**
7. **Label the 7 leads so far by hand.** Ten minutes of founder time gives the first real cost-per-qualified figure.

**C. Tests, in order (one at a time, about two to three weeks each at this spend)**

8. **Form quality test: add postcode (and street address) plus one qualifying question.**
   - Add Meta's "Post code" and "Street address" questions (already supported). Add "Are you the owner or the executor?" Use the "higher intent" form type with a review screen.
   - **Expect:** fewer leads, higher cost per lead, lower cost per *qualified* lead and less wasted calling.
   - **Case against:** at 12 leads a month, any drop in volume makes results slow to read. Add postcode first; add the rest only if junk leads are a real problem in step 7.
9. **Situation-hook creative against the brand-line creative.** Keep "We buy inherited property" as the control. Add one new hook at a time:
   - **Chain break.** Headline: "Sale fallen through?" Body: "If your buyer has pulled out, we can step in as the buyer. We reply within 24 hours and view every property. You get a written offer within two working days of viewing."
   - **The promise, plainly.** Headline: "A cash offer, in writing" Body: "What happens when you get in touch. A reply within 24 hours. We view every property. A written offer within two working days of viewing. Completion in weeks, as little as two weeks."
   - **Who we are wrong for.** Headline: "Is a cash buyer right for you?" Body: "If you have time and your home is ready to market, an estate agent will usually get you more. If you need certainty or a date, talk to us. We will say which we think you are."
   - **Problem property.** Headline: "A home that is hard to sell" Body: "Short lease, structural problem, or a property that will not mortgage. We buy with our own money, so there is no lender to say no. We view every property before we make an offer."
   - All four avoid figures, speed claims beyond the public promise, urgency and exclamation marks. **Check each against the live site wording before use.**
10. **One vertical video for Reels.** A founder to camera, 20 to 30 seconds, saying the promise in plain words. Reels gave the cheapest form leads so far and every competitor headline seen is a static-style offer. **Case against:** two leads is not evidence; treat it as a cheap bet, not a finding.
11. **Content-led probate ad into a guide.** For example an ad for an existing Kept guide on what to do with an inherited house, sent to the guide page, with retargeting picking up readers. It suits the voice and builds the retargeting pool. **Case against:** the pixel only sees consenting visitors, so the pool grows slowly; and it adds a step before the enquiry.
12. **Geography test.** Location is the only audience lever left. Compare Essex and Kent against a wider or different area where Kept wants stock. **This is a strategy call for the founder** (where Kept is willing to view and buy), not an ad setting.

**D. Later (only once volume justifies it)**

13. **Send lead outcomes back to Meta** (contacted, viewing booked, offer sent) through the Conversions API for CRM, for measurement first. Consider Meta's "conversion leads" goal only when monthly lead volume is many times today's. **Needs a founder decision and a privacy-notice update first**: it sends hashed seller contact details and outcome data to Meta.
14. **Keep retargeting small.** £2/day is about right for a pool this size. Do not expect results until site traffic grows.

**What not to do**

- **Do not copy competitor speed or price claims.** They break Kept's rules and resemble claims the ASA has ruled against.
- **Do not judge creative on Meta's lead count alone.** The cheapest "leads" in this account (£1.80 each on Audience Network) are the least trustworthy.
- **Do not launch several tests at once.** £20 a day cannot feed more than one comparison.

### Gaps
- **No test can be sized properly** without knowing the qualified rate of the first 7 leads.
- Whether the ad manager chose `CompleteRegistration` on purpose (for example, mapping it in GTM later) is unknown. Ask before changing it.
- The form's current type and intro text are unknown (section 4), so test 8 may partly be in place already.
- Draft copy above has **not** been checked against the live site by me in this session. The live site wins if they differ.
- Google Ads performance is outside this brief; the best use of the next £100 may be there, not on Meta.
