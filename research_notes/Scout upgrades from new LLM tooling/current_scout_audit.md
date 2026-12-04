# Current scout audit: how Bellwood/Kept's scout works today, where it uses LLMs, and where it is weak (repo state at HEAD `cbafca1`, 1 Dec 2026; audited 2 Dec 2026)

> Method notes for the report writer.
> - Read-only code and docs audit. Nothing was run against a database, a paid API, or the scout itself.
> - Citations are `path:line` inside `/home/user/Bellwood-Lane-Ventures`. A `~` before a line number means "within a few lines".
> - The clone is shallow (50 commits). Within that visible history the only commit touching `packages/ai`, `packages/scouting`, `apps/api/app/cron/scouting` or `apps/api/app/cron/ch-stream` is `1b872f9` (11 Oct 2026). So the scout and the shared LLM client have had no visible code change for about seven weeks.
> - Live database values (model routing, scorer config versions, feedback counts, lead counts, LLM call logs) cannot be read from the repo. They are listed under Gaps.

## 1. End-to-end pipeline: how a lead gets from a source to the founder's screen

### Takeaway
The scout is one long, founder-triggered function (`runScoutingPipeline`, 2,033 lines) that pulls from about ten sources, dedupes on a normalised address key, runs one cheap LLM read over listing text, shortlists 30, enriches by postcode, scores with a hand-weighted additive rule engine, and saves what clears a fixed threshold of 50. Several of its sources are dark or structurally dead, and most leads arrive without a house number, so the address-matching and enrichment steps downstream work on weak inputs.

### Cited Findings

**Size and shape**
- `packages/scouting/src` is 8,997 lines across 23 source files; the biggest are `index.ts` 2,033, `scorer.ts` 902, `track.ts` 667, `gazette.ts` 638, `companies-house-charges.ts` 603, `receiverships.ts` 433, `scorer-config.ts` 418, `ch-stream.ts` 415, `enrichment.ts` 413 — `wc -l packages/scouting/src/*.ts`.
- Tests: 27 files, 5,121 lines in `packages/scouting/src/__tests__`, with live-response fixtures such as `fixtures/gazette-list-live-2026-07-30.json`, `gazette-insolvency-live-2026-08-05.json`, `planning-brownfield-live-2026-08-05.json`.

**Trigger and budget**
- The scout has no schedule. It is founder-triggered from Settings → Scouting to control PropertyData spend — `CLAUDE.md` § "The automation backbone"; no `scouting` entry in `apps/api/vercel.json`.
- Route: `apps/api/app/cron/scouting/route.ts` (1,062 lines). `export const maxDuration = 800` (`route.ts:27`), `PIPELINE_BUDGET_MS = 620_000` (`route.ts:51`). A comment at `route.ts:66` still talks about 300 s.
- Each run scans up to `MAX_SEEDS_PER_RUN = 6` volume areas (oldest-scanned first) plus every prime area (`route.ts:76`, `:140-157`). Pipeline options: `limit: 30`, `readMotivationLlm: true`, `skipSlowSources: true`, `deadlineMs` (`route.ts:259-285`); `scanShortLeases` defaults to `true` (`route.ts:247`).

**Step 1: sources** (`packages/scouting/src/index.ts:797-867`, run in parallel, then PropertyData lists serially)
- HMCTS probate (`probate-data.ts`): calls `https://api.probate.service.gov.uk/search/grants`, described in code as a "placeholder for real integration" (`probate-data.ts:135-137`). It returns `[]` in production (`probate-data.ts:215-243`). `docs/scouting-roadmap.md:24` says "this endpoint does not exist publicly".
- Gazette probate notices (`gazette.ts`): list feed with `noticecode=2903`, up to `MAX_LIST_PAGES = 5`, then one detail fetch per notice in batches of 3 with 200 ms pauses, 12 s timeout, 3 attempts (`gazette.ts:108-126`).
- Companies House distress (`companies-house-charges.ts`): SIC codes 68100 / 68209 / 68320; `DEFAULT_MAX_CANDIDATES = 20`, `DEFAULT_SINCE_HOURS = 48`; the advanced-search `location` parameter is unverified and falls back to a nationwide page of 200 filtered to districts (`companies-house-charges.ts:515-556`); per-company serial polling of `/charges` and `/filing-history?category=insolvency` (`:563-594`).
- Receiverships (`receiverships.ts`): Gazette insolvency feed, `MAX_FEED_PAGES = 3`, `DEFAULT_SINCE_DAYS = 10`, `DEFAULT_MAX_NOTICES = 25`; client-side category regex for "appointment of … receivers/administrators/liquidators" (`receiverships.ts:69-70`); company number pulled by two regexes (`:84-86`, `:360-363`). Not district-filtered.
- Stalled planning consents (`planning-consents.ts`, 343 lines): `planning.data.gov.uk` brownfield-land dataset (~37.5k rows), `PAGE_SIZE 500`, `MAX_PAGES 90`, runs only on Wednesdays (`RUN_DAY 3`), `MIN_PERMISSION_AGE_MONTHS 18`, `MAX_LEADS_PER_RUN 40`, `MAX_DWELLINGS 40`. The free-text `notes` field is carried but not interpreted.
- PropertyData `/sourced-properties` lists, serial per seed (`index.ts:883-1033`): regex drops for land/garage/plot (`:950-960`), SSTC drop (`:965`), a commercial flag from a keyword regex that includes `bar|inn|unit|shop` matched on the address (`:971-976`). `grantDate` is set to today and `estateValuePence = originalPricePence ?? pricePence`.
- Slow PropertyData sources (`/planning-applications`, `/national-hmo-register`, dissolved companies; `index.ts:1084-1223`) are skipped in production by `skipSlowSources: true` (`route.ts:281`).
- Short-lease scan (`index.ts:1255-1278`) is on by default but its data source always fails (see section 6).
- CH Streaming API (`ch-stream.ts`, 415 lines; cron `apps/api/app/cron/ch-stream/route.ts`, 552 lines, every 30 minutes, `MAX_COMPANIES_PER_RUN 40`, `DRAIN_BUDGET_MS 60_000`) is a second, scheduled route into `ScoutLead` for charges and insolvency cases. It needs `CH_STREAM_KEY` and `COMPANIES_HOUSE_API_KEY`, scores with the same `scoreLead`, and gates on `sourcingScore >= sourcingThreshold` (`ch-stream/route.ts:376`).

**Step 2: normalise and dedupe**
- In-run dedupe uses `normaliseUkAddress(...).key` = `houseNumber|street|postcode`, first source wins by concat order (hmcts, gazette, propertydata, planning, hmo, dissolved, chDistress, receivership, planningConsents, shortLease), then `.slice(0, 500)` (`index.ts:1289-1310`; `CANDIDATE_POOL_CAP = 500` at `index.ts:87`). Signals from two sources for the same property are not merged.
- `address-normalise.ts` (159 lines): 18 street abbreviations; house number is leading digits plus an optional letter only (`address-normalise.ts:~92`); the street is the first comma segment. Match score = postcode 0.40 + house number 0.35 + street-token Jaccard × 0.25; ≥0.85 is "confident", ≥0.5 is "fuzzy".
- Cross-run dedupe is different: `createMany({ skipDuplicates: true })` (`route.ts:367-386`) against `@@unique([address, postcode])`, an exact string match (`packages/database/prisma/schema.prisma:290-342`).

**Step 3: signals, motivation read, shortlist**
- Per-lead signals built at `index.ts:1321-1388`; LLM motivation read at `index.ts:1397-1460` (details in section 2).
- Provisional scoring with no comparables (`scoreLead(..., null, null, signals, config)`) and a prime "capture" door (`index.ts:1486-1528`); shortlist to `limit` with ties allowed to overflow by up to `limit/2` (`index.ts:108-124`) and a guaranteed prime allowance capped at `limit` extra (`index.ts:161-205`, `:1534-1555`).

**Step 4: contact enrichment**
- GDPR sanitise (`index.ts:1561-1569`), then `enrichLeads` (`index.ts:1582`). Tier 1 ProbateData.com (`PROBATE_DATA_API_KEY`), Tier 2 BatchData/ATTOM (`BATCH_DATA_API_KEY`), Tier 3 is a `console.warn` only: "In production this would write to a manual-research queue... For now we emit a structured log" (`enrichment.ts:196-206`). Concurrency 10 (`enrichment.ts:394-413`).

**Step 5: postcode and property enrichment**
- Serial loop over unique postcodes; four PropertyData calls each in parallel: demographics, flood, EPC-by-postcode, tenure (`index.ts:1625-1690`).
- Per-lead fan-out in one unbounded `Promise.all` (`index.ts:1698`): `getPricePaid`, `getHousepriceIndex`, own-property EPC (`index.ts:1707-1713`); `assessModernisation` (`:1731-1738`); `matchProbateAddressToSale` only when `leadType === 'probate'` (`:1811-1825`); `classifyTrack` (`:1846-1853`); prime opportunity (`:1861-1876`); cornerstone marker (`:1898-1903`).
- UPRN resolution is a separate later step in `apps/api/app/cron/_lib/uprn.ts` (`MAX_PER_RUN 25`, `MAX_LISTING_LOOKUPS_PER_RUN 25` at 10 credits each, retry after 30 days). Its own comment records "Street-only leads ('Ecclesall Road, Sheffield S11', 109 of 196 in Oct 2026)".

**Step 6: scoring and gate** (weights in section 3)
- Gate (`index.ts:1941-1950`): volume-track leads need `sourcingScore >= sourcingThreshold && leadScore >= minScore`; prime and block tracks bypass the threshold; `INSUFFICIENT_DATA` is dropped.
- Tracks (`track.ts`): `PRIME_MIN_VALUE_PENCE` £700k, `PRIME_DISCOUNT_MIN_RATIO 0.4`, `PRIME_CAPTURE_VALUE_MIN_RATIO 0.75`, `AUCTION_GUIDE_HEADROOM 0.7`, `CORNERSTONE_MIN_VALUE_PENCE` £1.5M, `MIN_MEANINGFUL_DISCOUNT 0.10`; block, refurb and flat detection are regexes (`track.ts:226-254`); 33 tier-1 London prime districts.

**Step 7: storage and what the founder sees**
- `ScoutLead` (`schema.prisma:290-342`): almost everything lives in `rawPayload` Json (scoreFactors, motivationRead, modernisation, primeOpportunity, propertyEpc, probateMatch, snapshot, avmFull, dealbreaker).
- After persist the route writes: entity-graph rows (`route.ts:394-429`; `GraphEntity`/`GraphEdge`, `schema.prisma:1244`, `:1265`; "NEVER feeds scoring or gating" per `apps/api/app/cron/_lib/entity-graph.ts`), area-rotation write-back (`:437-456`), an `AgentEvent` of type `leads_created` (`:479-525`), and FounderAction cards: `scout-review-leads` (upsert, 48 h expiry), `scout-prime-leads:<day>`, a `dispatch_campaign` card for leads ≥70 (`:658-678`, created not upserted), `scouting-source-error` (`:712-795`), `scout-no-new-leads` dry-streak (`:816-909`). Then a top-8 serial `getPropertySnapshot` (`:929-1017`) and an `after()` trigger of `lead-appraise` (`:1024-1034`).
- `apps/api/app/cron/lead-appraise/route.ts` (482 lines, `maxDuration 800`, scheduled `50 7 * * *` and post-scout): `MAX_APPRAISALS_PER_RUN 8`; prime/block first (take 30) then volume STRONG/VIABLE (take 60); serial per lead: UPRN resolve, snapshot, `runAVM`, `saveAvmSnapshot`, vision condition screen, `combineScore`.
- Calibration surface: `apps/app/app/(authenticated)/leads/calibration/page.tsx` (507 lines).

### Inferences
- The pipeline is a single serial-heavy function with a wall-clock deadline, not a queue of independent steps. Any new per-lead LLM step competes with PropertyData calls for the same 620 s budget unless it moves to a separate route (as `lead-appraise` and `ch-stream` already do).
- Because 109 of 196 leads were street-only in October 2026, every step that depends on a specific address (own-property EPC, HMLR probate match, UPRN, AVM floor area) is degraded for more than half the leads. Address resolution looks like the highest-leverage gap in the data path.
- In-run dedupe (normalised key) and cross-run dedupe (exact string) can disagree, so the same property can be stored twice under two spellings, and a re-seen listing never refreshes its stored signals.

### Gaps
- The dashboard lead pages (`apps/app/app/(authenticated)/leads/[id]`, `leads-table.tsx`, pipeline, Settings → Scouting) were not read line by line. What exactly the founder sees per lead is taken from the data written, not from the UI code.
- Live volumes (leads per run, share per source, run duration, how often the deadline phases trip) are in the database and Vercel logs, not the repo.
- Whether PropertyData `/energy-efficiency` (used by `getEpcByPostcode`, `packages/property-data/src/propertydata.ts:~1680-1700`) currently returns data is uncertain: `docs/LEARNINGS.md` standing hazards said it was retired in May 2026, later entries (17 Sep, 3 Oct 2026) rewrote schemas from real responses.
- The remainder of `source-health.ts` beyond ~line 120 and most of the `ch-stream` cron body were skimmed, not read in full.

## 2. Where exactly LLMs are called in the scout path

### Takeaway
Two LLM calls run in production inside the scout: a batched Haiku "motivation read" over listing summaries and a Haiku "dealbreaker screen" over founder rules; both are one-shot structured calls at temperature 0 with no labelled test set. A third call (score rationale) is dead code, the overnight web-search brief is not connected to leads, and Gazette, Companies House, receivership and planning leads never see an LLM at all.

### Cited Findings

**Shared client (`packages/ai/claude.ts`, 722 lines; `packages/ai/routing.ts`, 308 lines)**
- Helpers: `callClaude`, `callClaudeWithMeta`, `callClaudeForJson`, `callClaudeForObject`, `extractJson`, `hasLlmProvider`. Built on Vercel AI SDK `generateText` / `generateObject` with `createOpenRouter` (and `createAnthropic` still imported) — `claude.ts:50-52`. The helpers never throw; they return null on failure.
- Code-default model constants: `CLAUDE_HAIKU='claude-haiku-4-5'`, `CLAUDE_SONNET='claude-sonnet-4-5'`, `CLAUDE_OPUS='claude-opus-4-7'` (`claude.ts:96-98`), mapped to OpenRouter ids `anthropic/claude-haiku-4.5`, `anthropic/claude-sonnet-4.5`, `anthropic/claude-opus-4.7`; constants for `claude-sonnet-5` / `claude-opus-5` exist but are "Not yet the code defaults: their OpenRouter slugs could not be verified from the build sandbox" (`routing.ts:143-171`).
- Fallback chains (`routing.ts:183-207`, prices dated 2026-09-12): fast = `anthropic/claude-haiku-4.5` → `qwen/qwen3-235b-a22b-2507` ($0.09/$0.35) → `deepseek/deepseek-v4-flash` ($0.05/$0.16); strong = `anthropic/claude-sonnet-4.5` → `z-ai/glm-5.2` ($0.49/$1.56) → `moonshotai/kimi-k2.6` ($0.58/$2.44). Override via `LLM_FALLBACK_CHAIN`.
- Per-feature routing lives in a DB `Setting` row `model_routing` (60 s cache), edited at Settings → AI models (`apps/app/app/(authenticated)/settings/ai/page.tsx`, 87 lines; `routing-table.tsx`, 163 lines). A `ModelRoute` has `model, shadowModel, shadowSampleRate, providerOnly, zdr, denyDataCollection` (`routing.ts:30-43`).
- Defaults: maxTokens 800, temperature 0.3 for text (`claude.ts:369-370`), 0.2 for object calls (`claude.ts:613`). Temperature is sent on every call.
- Prompt caching: `cacheSystemPrompt` exists only on text calls and only when the system prompt is over 1,024 characters (`claude.ts:304-308`). `callClaudeForObject` (`claude.ts:595-696`) has no caching option.
- Shadow evals: the prompt is re-run on `route.shadowModel`, logged as `${feature}__shadow`, and the output is discarded (`claude.ts:446-465`, `:658-676`).
- Logging: `LlmCallMetric` = feature, model, inputTokens, outputTokens, durationMs, success, errorReason; "Never includes prompt content" (`claude.ts:122-137`). The `LlmCallLog` table has the same fields: no cost, no cached-token count, no prompt or output (`schema.prisma:1300-1314`). `/admin/llm-usage` prices from a hard-coded table and costs unknown ids as Sonnet (`docs/LLM-ROUTING.md`).
- Other options available but unused by the scout: `webSearch` (OpenRouter web plugin, `claude.ts:290`, `:403-405`) and `images` (`claude.ts:283`).

**Call 1: `listing_motivation_read` (live)** — `packages/scouting/src/motivation-llm.ts` (200 lines)
- `callClaudeForObject`, model `CLAUDE_HAIKU`, temperature 0, maxTokens 2,500, `attemptTimeoutMs 45_000` (`motivation-llm.ts:168-177`).
- Batching: `BATCH_SIZE 20`, `CONCURRENCY 4`, `MAX_MOTIVATION_READS_PER_RUN 600`, summaries under 40 characters skipped, each summary cut to 600 characters (`motivation-llm.ts:49-58`).
- Output: Zod schema `{reads:[{ref, level: strong|some|none, signals: enum[], leadType: enum|null, evidence}]}` (`motivation-llm.ts:69-79`), closed vocabulary of 15 signals and 9 lead types (`motivation-signals.ts:13-67`).
- Guards: ref must be in the batch; no signals forces level `none`; evidence cut to 160 characters (`motivation-llm.ts:182-198`); a deadline hook between waves (`:135-138`); any failure returns an empty map.
- Scope: only listings that carry `propertyData.summary` are read (`index.ts:1399-1420`). Wired at `index.ts:1398-1460`; the cron opts in at `route.ts:276`.
- Effect on score: `motivationSignalPoints { strong: 8, some: 3 }` (`scorer-config.ts:239`). Lead type is upgraded only on `strong` and only to a higher-scoring type, never downgraded (`motivation-signals.ts:90-102`).

**Call 2: `dealbreaker_screen` (live)** — `packages/scouting/src/dealbreakers.ts` (143 lines)
- `callClaudeForObject`, Haiku, temperature 0, maxTokens 800 (`dealbreakers.ts:119-127`). `MAX_RULES 20`, `BATCH_SIZE 20`, batches run one after another, summary cut to 400 characters. Schema `{violations:[{ref, rule, reason}]}`.
- Only STRONG/VIABLE leads are screened. Rules come from `FounderFeedback.overrides._insights.dealbreakers` over the last 180 days (take 500) (`route.ts:300-357`). Violators are saved with status `passed` and `rawPayload.dealbreaker`.

**Call 3: `scoring_rationale` (dead in production)** — `packages/scouting/src/rationale-llm.ts` (100 lines)
- `callClaude` free text, default Sonnet, maxTokens 200, temperature 0.4 (`rationale-llm.ts:90-96`). The header still refers to `ANTHROPIC_API_KEY` (`rationale-llm.ts:17`).
- `enrichRationaleLlm` defaults to false (`index.ts:672`) and no caller sets it. If enabled it would run inside the unbounded per-lead `Promise.all` (`index.ts:1698`, `:1790-1804`).

**Feeding the scout from outside the pipeline**
- `feedback_insight_extraction` — `apps/app/lib/feedback/insights.ts:73-94`: `callClaudeForObject`, Haiku, temperature 0, maxTokens 700, note cut to 4,000 characters; schema `{sentiment, likes[{theme, quote}], dislikes, dealbreakers[string], summary}`. It stores `model: CLAUDE_HAIKU` as a constant even when routing served another model.
- `property_vision` — `packages/auctions/src/lot-screener.ts:~120-200`: `callClaudeWithMeta` with base64 images, Sonnet, maxTokens 600, temperature 0.2, 60 s attempt timeout, `MAX_PHOTOS 10`, 5 MB cap; JSON pulled with `extractJson` + Zod `safeParse`, not `generateObject`. Called from `apps/api/app/cron/lead-appraise/route.ts:~311`.
- `overnight_analyst` — `apps/api/app/cron/overnight-research/route.ts:155-165` (220 lines, `30 5 * * *`): `callClaudeWithMeta`, Sonnet, maxTokens 3,000, temperature 0.3, `webSearch: {maxResults: 8}`, 120 s timeout, `MAX_AREAS 5`. Output is a free-text markdown brief in one FounderAction (`overnight-brief:<day>`, 24 h expiry). It creates no leads and returns no structured data.
- Related features outside the scout core: `auction_lot_extract` (`packages/auctions/src/llm-lot-extract.ts:38`), `deep_appraisal` (`packages/valuation/src/deep-appraisal.ts:211`), `probate_pdf_extract` (`packages/document-pipeline/src/probate-extract.ts:362`, still a direct Anthropic Files + Citations call and dark while that account is unfunded per `docs/LLM-ROUTING.md`).

**Steps that look like LLM steps but are not**
- `weekly-patterns` (`apps/api/app/cron/weekly-patterns/route.ts`, 349 lines) makes no LLM call. It is SQL aggregation plus a FounderAction.
- The lead score itself is entirely rule-based: "Lead scoring is 100% rule-based (`packages/scouting/src/scorer.ts`)" — `docs/LLM-LEVERAGE-REVIEW.md:73`.
- All address and entity extraction from Gazette notices and Companies House charge particulars is regex (`gazette.ts:572-638`; `companies-house-charges.ts:391-438`; `receiverships.ts:281-293`; `ch-stream.ts:148-160`).

**Evals and tests**
- `packages/scouting/src/__tests__/motivation-llm.test.ts` (221 lines) mocks `@repo/ai/claude` with `vi.mock`. It tests batching, ref validation and caps, not output quality.
- `scripts/llm-bakeoff.mts` (444 lines) covers four tasks: vendor-reply triage, WhatsApp parse, comp rationale, morning briefing. No scout prompt is in it. `docs/llm-bakeoff/` does not exist, so no bake-off results are saved in the repo.
- `docs/LLM-ROUTING.md` (verified 2026-10-03) recommends `deepseek/deepseek-v4-flash` as primary for bulk reads including `listing_motivation_read` and `dealbreaker_screen`, with `qwen/qwen3.8-27b` as shadow. The code default for both is still Haiku.
- The prior report states "AI quality is barely measured" and lists "test sets per AI feature" as its first Now item (N1) — `reports/Frontier AI and agents for Bellwood.md` (B1 and Now list).

### Inferences
- The scout's LLM use is narrow: one classifier over PropertyData listing blurbs and one rule check. The sources with the richest unstructured text (Gazette probate notices, charge particulars, receiver appointment notices, brownfield `notes`) are parsed by regex only, which is where the address and entity errors in section 6 come from.
- With no labelled set and shadow outputs discarded, the team cannot tell whether a cheaper or newer model reads listings better or worse. It can only tell whether JSON came back, how long it took and how many tokens it used. A small golden set per scout feature is the precondition for any model swap.
- Object calls get no prompt caching, and the motivation prompt repeats a fixed vocabulary on up to 30 batches per run. That is a small, measurable cost item rather than a large one, because the models are cheap; the sources, not token cost, are the stated constraint ("Cost is no longer the lever; the sources are" — `docs/LLM-ROUTING.md`).
- Sending `temperature` on every call matters for upgrades: the prior report's housekeeping list says the newest Claude models reject `temperature` and forced tool calls (`reports/Frontier AI and agents for Bellwood.md`, Housekeeping item 2). That claim is the report's, not verified here.

### Gaps
- The live model per scout feature is unknown. It sits in the `model_routing` Setting row. The repo shows Haiku as default and a doc recommending DeepSeek V4 Flash; which is live cannot be read.
- No `LlmCallLog` data was read, so real token counts, failure rates and latency for `listing_motivation_read` and `dealbreaker_screen` are unknown.
- The accuracy of the motivation read and the false-positive rate of the dealbreaker screen have never been measured in anything the repo records.
- The exact prompt wording of the motivation and dealbreaker system prompts was read but is not reproduced here; see `motivation-llm.ts:81-166` and `dealbreakers.ts:60-118` (approximate ranges).

## 3. How the scorer is calibrated, and whether the feedback loop is closed

### Takeaway
The score is an additive, hand-weighted rule engine whose weights are versioned in `EvalConfig`; the only learning signals are the founder's 1–5 star ratings (turned into ±25% nudges a human must click) and free-text notes (mined by an LLM into dealbreaker rules that are applied automatically). Nothing ties the score to outcomes: no conversion, contact, viewing, offer or later-sale data flows back, and there is no frozen score snapshot to backtest.

### Cited Findings

**Default weights** (`packages/scouting/src/scorer-config.ts:182-282`)
- Dimension caps: acquisition 45, ROI 40, market trend 10, risk −10 to +10.
- Lead-type points: probate 20, probate_admin 20, receivership 19, repossession 18, distressed_sale 18, mortgage_default 16, divorce 14, lease_expiry 14, empty_property 12, lapsing_consent 12, chain_break 11, downsizing 9, relocation 8, unknown 4.
- Days-on-market bands: 180+ → 12, 90+ → 8, 60+ → 4. Condition: derelict 10, unmodernised 10, poor-epc 6, reduced 5, quick-sale 5, slow-to-sell 4. `velocityMax 6`, `distressBonus 5`, `solicitorBonus 4`, `lettersOfAdminBonus 3`, `commercialPenalty −12`, marriage value base 10 plus urgency up to 8, motivation strong 8 / some 3.
- BMV bands: ≥20% → 25, 15 → 20, 10 → 14, 5 → 8, 0 → 3. ROI bands: ≥25% → 15, 20 → 12, 15 → 8, 10 → 4. ROI confidence multiplier high 1 / medium 0.6 / low 0.3. Market trend: rising 10, stable 6, declining 3, unknown 5.
- Verdict thresholds 70 / 50 / 30; `sourcingThreshold` 50.
- Risk (`scorer.ts:619-706`): flood high −6 / medium −3 / low +1; EPC F/G −4, E −2, A–C +2 (postcode-dominant EPC); lease <60 years −6, <80 −3, >125 +1; freehold +2; three or more planning refusals −2.
- Modernisation (`modernisation.ts`): EPC F/G 6, E 3, certificate ≥10 years old 3, dated heating 4, last sale >25 years 5, >15 years 3, unmodernised badge 6, refurb text 4; cap 8, "ripe" at 5.
- `combineScore` (`scorer.ts:877`) folds real ROI in at appraisal. `mergeScorerConfig` is a defensive deep merge (`scorer-config.ts:332-418`).

**Config versioning**
- `EvalConfig` model: `evalType, version, config Json, activatedAt` (`schema.prisma:841-853`). The cron loads the highest active `lead_scoring` version and stamps `evalConfigVersion` on each lead (`route.ts:219-239`).

**Loop A: stars → weight suggestions (human-applied)**
- `FounderFeedback`: rating 1–5, `overrides` Json holding a `_context` snapshot of `scoreFactors` and `_insights`, notes, template flag (`schema.prisma:825-839`); created in `apps/app/app/actions/feedback/submit.ts:46`.
- Calibration page (`leads/calibration/page.tsx`): last 90 days of `scout_lead` feedback; rating mapped as `((rating−1)/4)×100` and compared with the score; "agree" if the gap is under 15; per-factor average rating; over-weighted if average ≤2.5, under-weighted if ≥4; noise floor of 3 appearances (`page.tsx:~134`).
- `calibration-suggestions.ts` (203 lines) maps a factor label to a knob (scalars `distressBonus`, `solicitorBonus`, `lettersOfAdminBonus`, `marriageValueBase`, `velocityMax`; lead type; condition; DOM band) and proposes ±25%, minimum 1 point (`calibration-suggestions.ts:134-138`). "Nothing here auto-applies" (`:1-15`). One click writes a new `EvalConfig` version (`suggestion-cards.tsx`).
- There is no mapping for motivation-read factors, modernisation, equity proxy, risk or market-trend factors, so those weights cannot be nudged from feedback.

**Loop B: notes → dealbreaker rules (automatic)**
- Notes (often voice transcripts) are mined by `feedback_insight_extraction` into `_insights.dealbreakers` (`apps/app/lib/feedback/insights.ts:73-94`) and enforced on new STRONG/VIABLE leads by the cron (`route.ts:300-357`).

**Other monitors**
- `source-health.ts` (274 lines): per-source status `ok / error / skipped / not_configured`, with a `core` flag (hmcts, gazette, chDistress, propertydata are core). Health is stored per run in the `AgentEvent` payload.
- `weekly-patterns` (Sunday 18:00) reports counts and two regime signals (median days-on-market and price-drop share of this week's `ScoutLead` rows vs last week's, raw SQL at `weekly-patterns/route.ts:140-148`), plus AVM interval width from `avm_uncertainty` events. It writes a "Weekly review" FounderAction. It does not change the scorer.
- Bug: its "New scouted leads" count filters `AgentEvent.eventType in ['scouting_complete','lead_created']` (`weekly-patterns/route.ts:81`), but the scout writes `'leads_created'` (`scouting/route.ts:482`; `ch-stream/route.ts:499`; `apps/app/lib/scout-runs.ts:17`). The count will read zero.

**What is not measured**
- `ScoutLead.convertedDealId` and `status` exist (`schema.prisma:290-342`) but nothing reads them back into scoring or calibration.
- There is no frozen score snapshot table comparable to `AvmSnapshot`; the AVM has one and a monthly backtest (`CLAUDE.md`, AVM rules; `docs/AVM-BACKTEST.md`).
- The external review says the same: "Stop tuning weights from stars alone"; instrument `raw leads → qualified → contacted → response → viewing → offer → accepted → completion → realised profit` and source cost per stage — `docs/research/scout-appraisal-review-2026-09.md`.
- The prior report's X5 proposes backtesting the lead score with a free HMLR "sold within N months" label, rated evidence "Weak", with the case against that "sold to anyone" is not "would sell to Kept" — `reports/Frontier AI and agents for Bellwood.md` (Next list, X5).

### Inferences
- The loop is closed for taste (what the founder likes to see) and open for truth (which leads turn into contact, viewings or deals). Star ratings are the founder's prior, so tuning on them makes the scorer agree with the founder more, not find better deals.
- With ratings needing three appearances per factor inside 90 days, and a founder who had "24 founder actions pending, 0 resolved in 7 days" (`docs/LEARNINGS.md`, standing hazards), feedback volume is likely too thin to tune dozens of weights. This is an inference; the counts are in the database.
- The motivation read adds up to 8 points and can upgrade lead type (worth up to 16 more: unknown 4 → probate 20), yet it is the one factor with neither a test set nor a calibration knob.

### Gaps
- Number of `EvalConfig` versions, which version is live, and whether live weights differ from `DEFAULT_SCORER_CONFIG` are database facts.
- Number of rated leads, notes and active dealbreaker rules is unknown.
- Conversion counts (leads → deals) are unknown; without them it cannot be said whether an outcome-based backtest is even feasible yet.
- `scorer.ts` equity-proxy and score-assembly internals (roughly lines 380-618 and 707-876) were not read in full.

## 4. What the repo's own docs say should improve: done, open, rejected

### Takeaway
The repo's docs agree with each other on three points: the binding constraint is sources and follow-up, not model cost; LLMs belong in reading and extraction, not in the price or the score weights; and quality is unmeasured. The September 2026 external review's ranking and gate recommendations and the November 2026 report's housekeeping items remain open in code.

### Cited Findings

**Done**
- Motivation read over listing text; founder desk; two of four routable calls; LLM extraction for Savills and Clive Emson auction lots ("Money and postcodes are parsed and validated by code, never by the model"); deep-appraisal AVM cross-check — `docs/LLM-LEVERAGE-REVIEW.md` (verified 2026-09-12), items A–D.
- OpenRouter-only routing, fallback chains, per-feature dashboard routing, shadow runs, PII-safe pinning — `docs/LLM-ROUTING.md` (verified 2026-10-03).
- Receiverships channel, Allsop auctions, back-on-market list, stalled consents via the brownfield register — `docs/architecture/sourcing-channels.md:13-37`, `:64-93`, `:120-139`.
- AVM: frozen `AvmSnapshot`, monthly backtest, floor area from the property's own EPC by UPRN, size-led blend measured on a 209-sale hold-out (15.6% → 12.3% median error) — `CLAUDE.md` AVM rules.
- Prime track and its audit scripts — `docs/PRIME-SCOUT.md` (verified 2026-08-29), which also says "The list is a reasoned hypothesis, not a measured finding".

**Open (recommended in a doc, not found in code)**
- Shadow-eval the Sonnet routes (`comp_rationale`, `offer_narrative`, `scoring_rationale`, `agent_outreach_draft`) and use the AVM cross-check as a dataset — `docs/LLM-LEVERAGE-REVIEW.md`, items E and F.
- Verify Sonnet 5 / Opus 5 slugs and flip the code constants — `docs/LLM-ROUTING.md` sequence; constants still unflipped at `routing.ts:143-171`.
- From `docs/research/scout-appraisal-review-2026-09.md` (external Perplexity research; the file says to verify any claim):
  - Replace additive scoring with hard eligibility gates, then rank by expected value per founder minute: `priority = P(contact) × P(view|contact) × P(acceptable offer|view) × expected cash profit ÷ founder minutes`. Code still additive.
  - Replace the fixed threshold with top-K per queue (volume priced, prime priced, no-price event, block) with 10–20% exploration. Code still uses `sourcingThreshold` 50 (`scorer-config.ts:182-282`; `index.ts:1941-1950`).
  - Treat no-price leads as an enrichment queue. Pairwise ranking labels. Record negative operational outcomes (wrong property, no contact route, no response, duplicate).
  - Remove or demote: generic seller-type points, postcode-dominant EPC, "unknown market trend = 5 points", "solicitor identified = 4 points", correlated days-on-market + slow + reduced, unmeasured equity assumptions. All still present (`scorer-config.ts:182-282`; `scorer.ts:619-706`).
  - "Do not push unlinked registered offices through the residential lead scorer." Still done (`companies-house-charges.ts:391-470`).
  - "Stop carrying dark source adapters in the operational health denominator."
  - Source ranking: licensed portal feed; HMLR PPD + EPC + UPRN property graph; national auction aggregator (EIG); commercial probate feed pilot; title/charge enrichment; EPC mining; council empties; receiver/charge only when resolved to the subject address; planning/HMO/dissolved; demographics last.
- EIG auction feed: proposed at £30/month in May 2026 for unsold-lot data (`docs/proposals/eig-subscription.md:1-25`); `docs/SOURCING-PLAYBOOK.md` gives "~£525/yr directional". The two figures disagree. No EIG adapter exists in `packages/auctions` or `packages/scouting`.
- Receiver / mortgagee flag parsing on auction lots; multi-touch direct-to-vendor letters; council empties — `docs/SOURCING-PLAYBOOK.md` roadmap items 2–4 and gaps table.
- Per-borough `planning-application` scan as a later sharpening — `docs/architecture/sourcing-channels.md:137-139`. Ground-rent portfolios and probate solicitor partnerships as relationship channels — `:145-152`.
- From `reports/Frontier AI and agents for Bellwood.md` (25 Nov 2026):
  - Now list: N1 test sets per AI feature, N2 automatic checks on drafts, N3 draft replies, N4 fewer richer cards, N5 probate PDF via OpenRouter, N6 bigger valuation test set, N7 voice kit, N8 night shift, N9 AI visibility.
  - Next list: X1 upgrade AI SDK 4 → 7 and the OpenRouter provider 0.4 → 3.x (needs Node ≥22, ESM; returns real cost); X2 Vercel Workflows pause-for-approval; X3 read-only tool-using appraisal agent; X4 calibrated ranges and a refuse rule; X5 lead-score backtest; X6 memory page per deal; X7 learn from edits; X9 legal-pack reader; X11 letters.
  - Housekeeping: (1) `anthropic/claude-sonnet-4.5` reported to retire 30 Nov 2026 on Anthropic platforms and Haiku 4.5 deprecable at any time; (2) newest Claude models reject `temperature` and forced tool calls; (3) `packages/ai/brand-voice.ts:24` says "Same-day response" and lines 60 and 96 ban "24-hour", against the live 24-hour promise; (4) AI library three majors behind.
  - Checked on 2 Dec 2026: `brand-voice.ts` still carries the same-day line and the 24-hour ban; `routing.ts` still defaults to Sonnet 4.5 and Haiku 4.5; library versions unchanged (section 7). Items 1–4 are still open in code.
- Few-label lead-scoring methods (LLM rubric scoring, embeddings plus small models, learning-to-rank, uplift, active learning, bandits) "could not be searched before the budget ran out" — `research_notes/Frontier AI and agents for Bellwood/valuation_and_lead_scoring_ml.md:261-286`. That file also notes HMLR now publishes UPRN lookups with each month's Price Paid Data from 28 Aug 2026 (`:187-190`).

**Rejected or parked, with the reason**
- Portal scraping: "legally sensitive — scraping breaks portal ToS + UK GDPR"; roadmap item 5 "Hold off on portal scraping" — `docs/SOURCING-PLAYBOOK.md`. Browser agents on Rightmove/Zoopla are on the rejected list — `reports/Frontier AI and agents for Bellwood.md` B3.
- Commercial probate APIs at £400–£800/month: "Don't pay until Phase 1 deal volume justifies it" — `docs/scouting-roadmap.md` (8 May 2026).
- LLM as valuer, LLM-set score weights ("Every point must be traceable by a person"), LLM sending to vendors — `docs/LLM-LEVERAGE-REVIEW.md` § "Where NOT to put an LLM".
- Other B3 rejections: voice agents, auto-sent emails, on-screen offers, agent-owned inbox, WhatsApp bot, a model guessing email → deal, lab-tied agent platforms, the top Claude model on seller data without ZDR, AI-staged photos, "AI-powered" marketing — `reports/Frontier AI and agents for Bellwood.md` B3.
- Dropped channels: bridging defaults (no public data), divorce and HNW networks (not automatable), Land Registry corporate-owner mining ("heavy lift, unproven yield") — `docs/architecture/sourcing-channels.md:154-157`.
- Short-lease scout: listed as shipped in `docs/SOURCING-PLAYBOOK.md` but since found to have no data source: "The short-lease screen still has no source"; "a per-property chain costs 3+ credits and needs a founder call" — `docs/LEARNINGS.md`, 2026-10-03.
- Synthetic lead fallback: purged; "Do not re-enable a synthetic fallback" — `docs/scouting-roadmap.md:26`.

**Standing lessons that shape any change**
- "Heartbeat-green is not lead-green"; fixture-based tests from real responses; one external call change per commit — `docs/LEARNINGS.md`, 2026-07-17.
- Eleven PropertyData schemas "never returned a value" and were rewritten from real responses — `docs/LEARNINGS.md`, 2026-09-12 and 2026-09-17.
- "The response loop, not the pipeline, is where leads die" — `docs/LLM-LEVERAGE-REVIEW.md`. "Don't optimise the scout at the expense of agent prospecting" — `docs/scouting-roadmap.md`.
- PropertyData: 60-day cache licence ceiling; `/uprns` → `/uprn-title` → `/title` gives tenure class and corporate ownership but not lease length — `docs/LEARNINGS.md`, 2026-10-03.

### Inferences
- The clearest "already asked for, never built" items that LLM tooling could serve are: labelled test sets per scout feature (N1), LLM extraction for Gazette / charge / receivership text (the pattern already proven on auction lots), resolving receiver and charge leads to the subject address before scoring, and an outcome-labelled backtest (X5).
- The docs are partly stale against each other (playbook says short-lease shipped; LEARNINGS says no source; roadmap dated May). A later report should cite code first, docs second.

### Gaps
- Not read: `docs/research/prime-sourcing-deep-research-2026-08.md`, `docs/research/executor-duty-keyhole-pivot-2026-08.md`, `docs/proposals/keyhole-probate-shelf-tree.md`, `docs/proposals/prime-2m-plus-keyhole-flip.md`, `docs/proposals/AVM-COMP-FILTER-FIX.md`, `docs/proposals/PROPERTYDATA-SCHEMA-FIX.md`, `docs/DECISION-STACK.md`, `CONTEXT-HANDOVER.md`. Only headings and grep hits were read from the seven notes files under `research_notes/Frontier AI and agents for Bellwood/`.
- Whether the EIG subscription was ever approved or bought is not recorded in anything read.
- The Sonnet 4.5 retirement date and the "newest models reject temperature" claim come from the prior report; they were not re-verified (no web research in this task).

## 5. Hard constraints any improvement must respect

### Takeaway
The constraints are explicit and mostly founder-dated: one LLM route (OpenRouter through `@repo/ai/claude`), no scraping of portals, no auto-sending, no fabricated identifiers, a frozen AVM method, a founder-triggered scout, and a traceable score. Anything strategy-shaped must be challenged first and shipped dark.

### Cited Findings
- **OpenRouter only** through `@repo/ai/claude` on the Vercel AI SDK; "no raw Anthropic fetches, no `@anthropic-ai/sdk`, no `if (!ANTHROPIC_API_KEY)` gates (use `hasLlmProvider()`)" — `CLAUDE.md` § Tech stack; `docs/LLM-ROUTING.md`. Model ids must be verified against the live list — `docs/LEARNINGS.md`, 2026-09-12.
- **Scouting has no schedule**; founder-triggered to control PropertyData spend (founder decision, 27 Aug 2026) — `CLAUDE.md` § automation backbone.
- **Vendor emails are never auto-sent**; always held (`OutreachHold`). Gmail is drafts only for anything vendor-facing — `CLAUDE.md` § Conventions.
- **"Steps vs Thoughts"**: automate scraping, enrichment, scoring, drafts; protect calls, negotiation, final judgment — `CLAUDE.md` § What this is.
- **Never fabricate identifiers**; resolve them or fail loudly at input (SW3 incident). When adding a domain, trace the whole path: classifier, resolver, probe, cron — `CLAUDE.md` § Conventions.
- **The AVM never values without a sale** (`InsufficientEvidenceError`), every `runAVM` call must `saveAvmSnapshot`, and the method is frozen until the backtest reads, save for measure-first overrides judged on the 209-sale hold-out — `CLAUDE.md` § Conventions.
- **No LLM in the price or the score weights**: "Every point must be traceable by a person" — `docs/LLM-LEVERAGE-REVIEW.md`.
- **No portal scraping, no browser agents on Rightmove/Zoopla, no unofficial WhatsApp client** — `docs/SOURCING-PLAYBOOK.md`; `reports/Frontier AI and agents for Bellwood.md` B2/B3; `CLAUDE.md` § Services.
- **Email-log matching must not be widened**; never fetch bodies of non-deal mail — `CLAUDE.md` § Conventions.
- **No indicative offers and no figure on screen**; public promise is 24-hour response, never faster SLAs; public copy never says "AI" — `CLAUDE.md` § Conventions; `reports/Frontier AI and agents for Bellwood.md` B2.
- **Challenge before building** for any new product, audience or channel, and ship dark (noindex, no outreach) until one real user validates it — `CLAUDE.md` § Working in this repo; `docs/LEARNINGS.md`, 2026-08-29.
- **No new `/agents/*` routes** for external runtimes without founder sign-off — `CLAUDE.md` § Paperclip (retired).
- **Database**: never a bare `prisma db push`; `pnpm migrate` refuses deletes; all branches share one live Neon database — `CLAUDE.md` § Database.
- **Data licence and privacy**: PropertyData 60-day cache ceiling (`docs/LEARNINGS.md`, 2026-10-03); GDPR sanitise step for probate leads (`index.ts:1561-1569`); PII-safe routing flags `zdr` / `denyDataCollection` / `providerOnly` per feature (`routing.ts:30-43`); compliance list of redress scheme, HMRC AML, ICO, TPS/CTPS, PECR (`docs/SOURCING-PLAYBOOK.md`).
- **Platform**: Next 15.5.29 pinned with a root override; pre-push hook runs a full build of api, app and web; platform-specific Prisma codegen must never be cached — `CLAUDE.md` § Tech stack, § Testing & CI, § Database.
- **Testing discipline**: external response shapes must be locked by fixtures from real responses; one external call change per commit — `docs/LEARNINGS.md`, 2026-07-17.
- **Spend posture**: commercial probate feeds deferred until deal volume justifies them (`docs/scouting-roadmap.md`); roadmap target under 2,000 PropertyData credits a month (`docs/scouting-roadmap.md`, 90-day targets).

### Inferences
- These rules leave a wide lane for LLMs as readers and extractors with code-side validation (the auction-lot pattern), as judges in offline evals, and as research assistants on public sources. They close the lanes of autonomous outreach, portal browsing, and learned black-box scoring.
- A learned or LLM-based ranker would have to run as a shadow or advisory signal with visible reasons, or as an offline backtest, to stay inside the "traceable by a person" rule.
- The `packages/ai` dependency on `@anthropic-ai/sdk` 0.32.1 and the direct-Anthropic probate PDF path are existing exceptions to the OpenRouter-only rule, not precedents.

### Gaps
- No written monthly budget for LLM spend or for new data subscriptions was found; only the PropertyData credit target and the EIG ask.
- The exact lawful-basis position for contacting sourced owners (legitimate-interest assessment, letter rules) was not read; `docs/SOURCING-PLAYBOOK.md` lists the regimes but the detail was not checked.

## 6. Concrete weak points visible in the code

### Takeaway
The weakest parts are upstream of scoring: dead or dark sources, regex extraction of addresses from legal prose, street-only leads, and dedupe that never merges or refreshes. Downstream, the LLM steps are unmeasured, part of the enrichment spend is unused, and the feedback loop has no outcome data.

### Cited Findings

**Sources that are dark, dead or thin**
- HMCTS probate returns `[]` in production against an endpoint that "does not exist publicly", yet is flagged a `core` source in health (`probate-data.ts:135-137`, `:215-243`; `docs/scouting-roadmap.md:24`; `source-health.ts` DISCOVERY_SOURCES).
- Short-lease: `getTenureByPostcodeResult` always returns `{outcome:'failed', error: TENURE_UNAVAILABLE_REASON}` because PropertyData `/freeholds` "carries no per-address tenure or lease length (verified against a real response, 2026-09-13)" (`packages/property-data/src/propertydata.ts:~1838-1868`). The scan is still on by default (`route.ts:247`) and the per-postcode tenure call in enrichment fails every time (`index.ts:1644`). The scorer's lease-risk and marriage-value factors therefore cannot fire from this path.
- Planning applications, HMO register and dissolved-company sources are skipped in production (`route.ts:281`).
- Contact enrichment tier 3 is a log line, not a queue (`enrichment.ts:196-206`).
- `sources.staleListings: 0` is hard-coded (`index.ts:2018`).
- The overnight web-search brief produces prose, not leads (`overnight-research/route.ts:155-165`).

**Extraction by regex from unstructured legal text**
- Gazette probate (`gazette.ts:473-638`): takes the first postcode only (`:572-581`); finds the address by walking back to the last `\b(lately of|of)\s+` (`:629`), which will cut an address containing a place name with "of"; falls back to the last 80 characters; stores the deceased's name in `executorName` (`:546`); `estateValuePence: null` (`:548`); `grantType: 'probate'` always; a missing notice id becomes a random ref `gazette-${Date.now()}-${random}` (`:540-542`). Date of death, claim deadline and executor or solicitor contact text in the notice are not extracted. Solicitor firm is best-effort (`:526-533`).
- Companies House charges (`companies-house-charges.ts:391-438`): if the particulars contain a postcode, the "address" is the whole particulars text cut to 160 characters and only the first postcode is used; otherwise the lead falls back to the company's registered office. Insolvency leads always use the registered office (`:444-470`).
- Receiverships (`receiverships.ts:272-331`): every charge is mined regardless of satisfied status or date; address is the text before the postcode after the last `;` or `.`, last 120 characters, else the company name (`:281-293`); dedupe is postcode plus the first 40 characters (`:409-417`).
- Brownfield `notes` free text is carried but unread (`planning-consents.ts`).
- Track detection for blocks, refurbs and flats is regex on text (`track.ts:226-254`); the commercial flag is a keyword regex on the address (`index.ts:971-976`).

**Address matching**
- 109 of 196 leads were street-only in October 2026 (`apps/api/app/cron/_lib/uprn.ts`, header comment).
- House-number parsing handles only leading digits plus one letter (`address-normalise.ts:~92`): "Flat 5, 22 X Road", named houses and ranges are not handled. A lead with no house number scores at most 0.65, which classifies as "fuzzy", against any sale on the same street and postcode.
- UPRN resolution is capped at 25 per run with 25 paid listing lookups at 10 credits each (`uprn.ts`).
- HMLR sale matching runs only for `leadType === 'probate'` (`index.ts:1811-1825`).

**Dedupe and freshness**
- First source wins; no cross-source signal merge (`index.ts:1289-1310`).
- Cross-run duplicates are skipped, never updated, so a later price cut or relisting on a known lead is lost (`route.ts:367-386`).
- Exact-string uniqueness in the database versus normalised key in the run (`schema.prisma:290-342`; `index.ts:1289-1310`).

**Scoring inputs that are wrong, unused or never filled**
- `assessModernisation` is given `text: lead.address`, not the listing summary, so its refurb-text signal cannot match description text (`index.ts:1731-1738`).
- `percentOver65` / `percentOver75` are fetched per postcode (paid demographics call) and declared in `LeadSignals` (`scorer.ts:110-111`) but used nowhere in scoring.
- `planningRefusalCount` is scored (`scorer.ts:685-693`) but never populated by the pipeline.
- Risk uses the postcode's most common EPC rating, not the property's (`index.ts:1625-1690`; `scorer.ts:619-706`).
- `marketTrend.unknown` earns 5 of 10 points and `solicitorBonus` 4 (`scorer-config.ts:182-282`), both criticised in `docs/research/scout-appraisal-review-2026-09.md`.

**LLM steps**
- No labelled set, no saved bake-off, mocked tests only (section 2).
- Motivation read covers PropertyData listings only (`index.ts:1399-1420`).
- Dealbreaker batches are sequential (`dealbreakers.ts`), inside the time budget.
- Shadow runs discard outputs (`claude.ts:446-465`).
- No cost column, no cached-token field (`schema.prisma:1300-1314`).
- Stale references to direct Anthropic: `rationale-llm.ts:17`; `claude.ts:702-708`; a "@anthropic-ai/sdk (0.32.1) only accepts base64" comment in `lot-screener.ts`; `scout-debug/route.ts:31-38` snapshots `ANTHROPIC_API_KEY` but not `OPENROUTER_API_KEY`.

**Operations**
- The whole scout shares one 620 s budget with deadline phases for planning, HMO, short-lease, motivation read, postcode enrichment, comparables, rationale and probate match (`index.ts`, `pastDeadline` calls; `route.ts:51`).
- The per-lead scoring fan-out is an unbounded `Promise.all` (`index.ts:1698`).
- The brownfield walk can page 90 times at a 15 s timeout inside the run (`planning-consents.ts`).
- `dispatch_campaign` FounderActions are created, not upserted (`route.ts:658-678`).
- `weekly-patterns` counts the wrong event type (`weekly-patterns/route.ts:81` vs `scouting/route.ts:482`).
- `CLAUDE.md` says long routes use 300 s; the scout and at least ten other crons use 800 (`scouting/route.ts:27`; `lead-appraise/route.ts`).
- `lead-appraise` handles 8 leads per run, serially (`lead-appraise/route.ts`); `docs/LEARNINGS.md` standing hazards recorded 504s on it since about 13 July 2026.

### Inferences
- Ranked by likely effect on lead quality: (1) address and entity resolution for Gazette, charge and receivership text; (2) street-only listings; (3) dead sources counted as live; (4) no refresh or merge on duplicates; (5) unmeasured LLM reads; (6) no outcome loop. Items 1 and 2 are the ones where better extraction models or open-source address tooling map most directly onto a code gap.
- Three of the defects are small code fixes rather than tooling questions: passing the summary to `assessModernisation`, the `leads_created` event-type mismatch, and switching off the short-lease scan and tenure call.
- Receivership and charge leads carry the second-highest lead-type scores (19 and 16) while resting on the least reliable addresses, so the scorer rewards the leads it knows least about.

### Gaps
- None of these weaknesses were confirmed against live data. For example, the Gazette "of" truncation is read from the regex, not observed on stored leads.
- The share of stored leads per source, and how many carry a registered office instead of a property address, would need a database query.
- Whether `lead-appraise` still times out is unknown; the hazard note predates the move to `maxDuration 800`.
- PropertyData credit spend per scout run is not logged anywhere that was read.

## 7. Installed versions (AI SDK, OpenRouter provider, zod, Next and neighbours)

### Takeaway
The LLM plumbing is on Vercel AI SDK 4.1 with the OpenRouter provider 0.4, zod 3, on Next 15.5.29. The prior report says this is three major versions behind, and nothing has moved since.

### Cited Findings
- `ai` `^4.1.52`, locked 4.1.53 — `packages/ai/package.json`; `pnpm-lock.yaml`. `packages/valuation` also depends on `ai` `^4.1.52` and `@ai-sdk/anthropic` — `packages/valuation/package.json`.
- `@openrouter/ai-sdk-provider` `^0.4.0`, locked 0.4.6 — `packages/ai/package.json`; `pnpm-lock.yaml`.
- `@ai-sdk/anthropic` `^1.2.0`, locked 1.2.12; `@ai-sdk/openai` 1.2.1 — `pnpm-lock.yaml`.
- `@ai-sdk/provider` pinned to 1.1.3 and `zod-to-json-schema` to 3.24.1 by root overrides — `package.json:52-57`.
- `@anthropic-ai/sdk` 0.32.1 is still a dependency of `packages/ai`, `packages/document-pipeline` and `packages/knowledge-base` — their `package.json` files; `pnpm-lock.yaml`.
- `zod` `^3.24.2` (locked 3.24.2) everywhere except `apps/plugin`, which uses `^4.6.7`; the lockfile also holds 3.25.76 and 4.1.11 — `pnpm-lock.yaml`.
- `next` 15.5.29 via root override; React 19; TypeScript 5.8.2; Prisma 6.4.1; Vitest 3.0.7; Turbo 2.4.4; pnpm 10.5.2 — `package.json`; `pnpm-lock.yaml`; `CLAUDE.md` § Tech stack.
- MCP: `@modelcontextprotocol/server` 2.4.0 in `apps/plugin`; `@modelcontextprotocol/sdk` 1.6.1 in `packages/mcp-server` — their `package.json` files.
- Node: `>= 18` declared, CI on Node 20 (`CLAUDE.md` § Tech stack); the audit sandbox ran Node v22.23.5 (`node -v`).
- The prior report states `ai` was at 7.0.181 and the OpenRouter provider at 3.1.0 on 25 Nov 2026, and that the upgrade needs Node ≥22 and ESM and returns real cost — `reports/Frontier AI and agents for Bellwood.md` (Housekeeping item 4; Next X1).
- A past upgrade hazard: the marketer was silent for three weeks after an AI SDK 4.1 message-shape change (`CoreSystemMessage`) and host pinning returned 404 — `docs/LEARNINGS.md`, 2026-10-03.

### Inferences
- Anything that needs newer SDK features (provider-reported cost, newer structured-output or tool-loop APIs, newer provider options) depends on the X1 upgrade first. The root pin on `@ai-sdk/provider` 1.1.3 and the zod 3 / zod 4 split are the two places that upgrade will bite.
- Zod 4 is already proven in the isolated `apps/plugin`, which lowers the risk of a repo-wide move but does not remove it.

### Gaps
- Latest published versions as of 2 Dec 2026 were not checked (no web research in this task); the 7.0.181 and 3.1.0 figures are the prior report's.
- The Node version on the Vercel projects is a project setting, not in the repo.
- Which AI SDK major first supports the features a scout upgrade would want was not researched here.
