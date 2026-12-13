# Scouting Roadmap — Real Lead Sources for Bellwood Ventures

**Last updated:** 8 May 2026
**Owner:** Engineer agent (drives sourcing) · CEO (approves spend)

---

## Where we are

The daily scouting cron (`apps/api/app/cron/scouting/`) now pulls from three sources in parallel:

| Source | Status | Cost | Coverage |
|---|---|---|---|
| `HMCTS Probate API` | **Placeholder — returns `[]`** | — | — |
| `The Gazette` | ✅ Live, free | £0 | UK probate notices over £5k estate (legal requirement) |
| `PropertyData /sourced-properties` | ✅ Live, paid | ~3 credits/postcode/day | Distressed listings (probate, repos, BMV) |

Synthetic-fallback data has been disabled in production (commit `0093e6e`, 8 May 2026). The DB was purged of 100 fabricated rows on the same day.

---

## Unsold auction lots (live, free) — added 13 Dec 2026

_Last verified against the code: 2026-12-13_

Separate from the scout run. `/cron/auction-unsold` runs every morning and
reads the lists the auction houses publish for post-auction offers:

| House | Page | Lots on 13 Dec 2026 | Notes |
|---|---|---|---|
| Auction House UK | `/unsold` | 418 | One page, full address and guide. No sale date on the list. |
| Clive Emson | `/properties/unsold-lots-still-available/` | 27 | List gives the town and "available at" price; the lot page gives the address. 8 lot pages a run (the site asks for 10 seconds between requests). |

Stored in `UnsoldAuctionLot`, shown at the top of `/auctions`, scan areas
first. A new lot in a scan area raises one founder card a day. No paid
call, no model call, nobody contacted.

Not covered yet: **Savills** (each past sale's results print "Available at
£x", 10 lots a page) and **Allsop** (results load with JavaScript). EIG
covers all houses behind a paid login: see `docs/proposals/eig-subscription.md`.

**Sorted since 13 Dec 2026.** `/cron/auction-unsold-enrich` runs 25
minutes later. It opens each new Auction House UK lot page once and stores
what the page prints (tenure, branch phone, sale date, headline, and
signals read by plain patterns: executors, receivers, vacant, needs work,
let, short lease, cash only and so on) in `UnsoldLotDetail`. It then adds
the middle Land Registry sold price for that kind of home in the postcode
sector, from the free yearly Price Paid files. `/auctions` groups repeat
listings into one home and ranks it; "Worth a call" was 28 of 421 homes on
the first full read. Clive Emson lots carry only their list heading, so
few of them reach the short list.

These lots are still NOT scout leads and are NOT valued. The local sold
price is an area figure for ordering the list, never a valuation. Sending
the in-area ones through the scout for a real valuation costs paid
lookups, so it needs the founder.

---

## The HMCTS placeholder — context

`packages/scouting/src/probate-data.ts` was scaffolded against `https://api.probate.service.gov.uk/search/grants` — **this endpoint does not exist publicly**. HM Courts & Tribunals Service runs the [probate search service](https://probatesearch.service.gov.uk/) at £1.50/search through a web UI; there is no public bulk/JSON API.

The original developer left a TODO. Until/unless HMCTS releases an API, this source returns an empty array. **Do not re-enable a synthetic fallback** — it pollutes the DB and the founder dashboard.

---

## Source 1 — The Gazette (live, free)

_Last verified against the code: 2026-12-10_

**Modules:** `packages/scouting/src/gazette.ts` (fetching),
`packages/scouting/src/gazette-notice.ts` (reading a notice)
**Function:** `fetchGazetteProbateNotices(sinceDays, limit, { districts })`

The Gazette is the UK government's official journal of public notices. Notices of deceased estates are published there under the Trustee Act 1925, s.27. Each one gives the deceased's last address, a date claims close, and the firm handling the estate.

- **Endpoint:** `https://www.thegazette.co.uk/wills-and-probate/notice/data.json?noticecode=2903` (list), `/notice/{id}/data.json?view=linked-data` (one notice)
- **Auth:** none — public API
- **Cost:** £0
- **Cadence:** read on each founder-triggered scout run

### How a notice is read (Dec 2026)

- **Address and claim deadline come from the list feed's own fields** ("Address of Deceased", "Date of Claim Deadline"). They used to be pattern-matched out of prose on the notice page.
- **Only notices in the scan districts are kept.** The feed is national. An out-of-area notice is skipped from the list row, with no request of its own, so an area scan reads up to 40 pages.
- **Dropped, and counted in the log line:** overseas addresses, care homes (unless the notice names a "formerly of" home, which is then labelled), notices with no date.
- **The notice page is fetched only for kept notices**, for the firm to write to and the date of death. If it fails, the lead is still made from the feed's fields.
- **In-area notices get reserved places** in the scout run (`noticeReserve`, default 10). See CLAUDE.md, "Probate notices have their own door".

### Limitations

- Notices don't always include a property address (sometimes just "the deceased's estate")
- ~1-3 week lag between grant of probate and Gazette publication
- Coverage is voluntary in some cases (smaller estates skip publishing)

### Quality bar

Expected real flow: 5–15 notices per day with usable property addresses. Many will be lower-value or out-of-area; expect ~20–30% to score ≥ 70 once enriched.

---

## Source 2 — PropertyData `/sourced-properties` (live, paid)

**Module:** `packages/property-data/src/propertydata.ts`
**Function:** `getSourcedProperties(postcode)`

PropertyData curates distressed property listings from across UK property portals. The `/sourced-properties` endpoint returns:

- Probate sales currently listed
- Repossession listings
- Below-market-value distressed listings

The wrapper is postcode-scoped — the cron hits it once per target postcode (defaults to `AGENT_PROSPECTING_POSTCODES` env var, same patch as the Marketer's Monday prospecting cron).

- **Endpoint:** `https://api.propertydata.co.uk/sourced-properties`
- **Auth:** `PROPERTYDATA_API_KEY`
- **Cost:** ~3 credits per postcode per call
- **TTL:** 24 hours per postcode
- **At 16 postcodes daily:** ~48 credits/day = ~1,440 credits/month (within the 5k plan)

### Quality bar

Higher-quality leads than The Gazette — these are already-listed properties, so the vendor is actively trying to sell. Expected flow: 2–10 new distressed listings per postcode per week. Across 16 postcodes that's 30–150/week.

---

## Source 3 — HMCTS (deferred)

**Status:** placeholder, returns `[]`
**Module:** `packages/scouting/src/probate-data.ts`

Until/unless HMCTS releases a public API, leave this stubbed. If you ever need to enable it:

1. Find a real provider (commercial only — Probate Data Online, Smartr, EstateSearch)
2. Update `fetchProbateGrantsLive()` to call the provider's API
3. Set the env var (e.g. rename `HMCTS_PROBATE_API_KEY` to `PROBATE_DATA_ONLINE_API_KEY`)
4. Update `source` field in the returned ProbateLead

Commercial probate APIs run £400–£800/month. **Don't pay until Phase 1 deal volume justifies it.** The Gazette + PropertyData together should produce 50+ qualified leads/week — sufficient for Phase 1.

---

## Source 4 — The strategic answer (always-on)

The most reliable lead source is **agents pushing fall-throughs via `/save-the-sale`**. That's running independently of this cron and produces Founder Actions immediately on submission.

The daily scout exists to keep the funnel topped up between agent-driven submissions. **Don't optimise the scout at the expense of agent prospecting.**

---

## What "good" looks like 90 days from now

| Metric | Target | How |
|---|---|---|
| Real leads / week (cron) | 50+ | Gazette + PropertyData firing reliably |
| Score ≥ 70 / week (cron) | 10–20 | After enrichment + scoring |
| Founder Actions / week from cron | 1–2 (`review_leads`) | Auto-created when ≥ 1 lead scores ≥ 70 |
| Cron run reliability | 100% | Vercel cron + alert on failure |
| Synthetic leads in DB | 0 | Permanently |
| Credit usage / month (PropertyData) | < 2,000 | 5k plan headroom |

---

## Operational checklist for Engineer agent

1. **Watch Vercel logs daily** for `[scouting/...]` warnings — first week is parse-tuning territory for The Gazette
2. **Confirm `PROPERTYDATA_API_KEY` is set on `bellwood-api`** (it is — confirmed 7 May 2026)
3. **Confirm `AGENT_PROSPECTING_POSTCODES` is set** to the target patch — drives both the prospecting cron AND the sourced-properties source
4. **If credit usage exceeds 80% of 5k**, raise a `medium` FounderAction
5. **Quarterly review**: is the cron producing real leads? If under 5 score-≥-70 leads/week, escalate to CEO with a recommendation (commercial API, expand postcodes, etc.)
