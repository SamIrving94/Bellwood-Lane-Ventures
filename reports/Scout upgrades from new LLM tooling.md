# Teach the scout to read, then measure

_Research report for the founder. Written 2 Dec 2026._
_Built from the five note files in `research_notes/Scout upgrades from new LLM tooling/`, plus the 25 Nov report "Frontier AI and agents for Bellwood"._
_This is research, not legal advice. Nothing was run against the live database, a paid API or the scout._

---

## The short version

**The one-line answer**

- The new models and tools are best at **reading messy text** and **checking their own reading**. They are not a new way to find sellers.
- The scout's weakest parts are **before the score**: dead sources, addresses pulled from legal prose by pattern-matching, street-only leads, and duplicates that never refresh.
- So the plan is: **fix three small bugs, build a test set, let a cheap model read the notices with a quote for every field, match addresses properly, then freeze the score and measure it.**

**Why now**

- Small models fell to about **$0.10 in / $0.50 out** per million tokens. Reading one notice costs about **$0.0006**. Cost is no longer a reason to use pattern-matching.
- The scout's own model read can move a lead by **up to 24 points** against a pass mark of **50**. It has **never been measured**.
- The scout has had **no visible code change since 11 Oct 2026**. In that time several well-known tools in this field were archived or sold.

**The ranked list, in one line each**

| Rank | Do this | Size |
|:--|:--|:--|
| **0** | Three free fixes: a wrong input, a wrong counter, a dead scan | Hours |
| **1** | A test set for each scout read, with code checks | Days, plus your labelling time |
| **2** | A cheap model reads Gazette, charge and receiver notices. Every field needs a quote. | 1 to 2 weeks |
| **3** | Match addresses in three bands. Refresh a lead when it is seen again. | 1 to 2 weeks |
| **4** | Freeze every score. Record what happened next. | Days to start |
| **5** | Move the scout's reads to a current small model, proven on the test set | Days |
| **6** | Take the slow steps out of the one 620-second run | 1 to 3 weeks |
| **7** | See cost per run without sending lead text to anyone | Days |

**What not to adopt**

- **Stealth scrapers and browser agents** (Scrapling, Browser Use, Skyvern). They are built to get past a site's wish not to be automated.
- **Deep-research agents per lead.** Audits put their citation accuracy at 40% to 80%.
- **A model that sets the score.** Your rule says every point must be traceable by a person.
- **Python and graphics-card tools** (the top document readers, LangExtract, TabPFN). They need a second system to run.
- The full list, with reasons, is in the section "What not to adopt".

**The strongest case against all of it**

- Your own docs say leads die in the **response loop**, not the pipeline.
- Better leads do not help if the action queue is not being worked.
- That case is set out before the ranked list. Read it first.

**How far to trust this**

- **The code audit is first-hand.** Five of its claims were re-checked in the repo today.
- **GitHub pages were opened.** Star counts and licences are first-hand.
- **Every UK data and legal fact is from search extracts.** gov.uk, ico.org.uk, thegazette.co.uk and icaew.com were blocked.
- **Every OpenRouter fact is from search extracts.** openrouter.ai was blocked. No model id was checked against the live list.
- Each claim carries a tag. The last section lists what to verify before acting.

---

## How to read the tags

| Tag | What it means |
|:--|:--|
| **[Code]** | Read in this repo on 2 Dec 2026. Not checked against the live database. |
| **[Page]** | The source page itself was opened. GitHub pages on 2 Dec. Anthropic and npm pages on 25 Nov. |
| **[Extract]** | Seen only as a search-result extract. The page could not be opened. **Verify before acting.** |
| **[Ours]** | Our reasoning, estimate or arithmetic. Not a sourced fact. |

**Words used here**

| Word | Plain meaning |
|:--|:--|
| **Scout** | The lead-finding and lead-scoring pipeline in `packages/scouting`. |
| **Regex** | A fixed text pattern. It finds "of" or a postcode. It does not understand the sentence. |
| **Test set / golden set** | A fixed list of real cases with the right answer written down. |
| **Shadow** | A second method run beside the live one. Logged, compared, not used. |
| **UPRN** | The official ID number for one address. |
| **Quote check** | The model must copy the exact words it relied on. Code checks those words are in the source. |
| **Zero retention (ZDR)** | The model host keeps no copy of what you send. |
| **Upsert** | Update the row if it exists. Insert it if not. |

---

## Five numbers to pull before building anything

None of these can be read from the repo. All sit in the live database. Each one changes the ranking below.

- **Leads per source, last 90 days.** If Gazette and Companies House are a small share, rank 2 matters less.
- **How many stored leads have no house number.** It was 109 of 196 in October (`apps/api/app/cron/_lib/uprn.ts:17`). **[Code]**
- **How many charge and receiver leads sit on a company's registered office**, not the property.
- **How many leads you have rated, and how many became deals.** Under about 100 outcomes, rank 4 can only start collecting.
- **Which model the two scout reads use today.** The code default is Claude Haiku 4.5. A doc recommends DeepSeek. The live setting is in the `model_routing` row.

---

## The scout's weak points sit before the score

_From `current_scout_audit.md`. A read-only study of the code. Line numbers are from the repo._

**How the scout works in one breath**

- You press "Run scout now". One function, 2,033 lines long, pulls about ten sources.
- It removes duplicates, runs **one cheap model read** over listing blurbs, and shortlists 30.
- It enriches by postcode, scores with **hand-set points**, and saves what clears **50**.
- A **second model read** then screens the good leads against your dealbreaker rules.
- Those two reads are the only live model calls in the scout. A third, the score rationale, is switched off.
- The whole run shares **one 620-second budget** (`apps/api/app/cron/scouting/route.ts:51`). **[Code]**

**The eight weak points**

| # | Weak point | Proof in the code |
|:--|:--|:--|
| **W1** | **Sources that are dead but counted as live.** The court probate source calls an address that "does not exist publicly" and returns nothing. The short-lease scan has no data and fails every time. Both still run. | `packages/scouting/src/probate-data.ts:126-137`; `docs/scouting-roadmap.md:24`; `route.ts:247` |
| **W2** | **Legal text read by pattern.** The Gazette address is found by walking back to the last "of". Only the first postcode is used. The deceased's name is stored in the executor field. Charge leads often fall back to the company's office. | `gazette.ts:546`, `:572-581`, `:629`; `companies-house-charges.ts:391-470`; `receiverships.ts:281-293` |
| **W3** | **Street-only leads.** 109 of 196 had no house number. The address parser only handles a leading number. "Flat 5, 22 X Road" breaks it. | `uprn.ts:17`; `address-normalise.ts` (about line 92) |
| **W4** | **Duplicates never merge or refresh.** First source wins. A known lead seen again is skipped, so a later price cut is lost. The run and the database use different match rules. | `index.ts:1289-1310`; `route.ts:383`; `schema.prisma:290-342` |
| **W5** | **Score inputs that are wrong or never filled.** The refurb check is given the address, not the listing text. Planning refusals are scored but never loaded. Age data is paid for and unused. | `index.ts:1737`; `scorer.ts:685-693`; `scorer.ts:110-111` |
| **W6** | **Model reads that nobody measures.** Tests use a fake model. No labelled set exists. Shadow outputs are thrown away. The read covers PropertyData listings only. | `__tests__/motivation-llm.test.ts`; `packages/ai/claude.ts:446-465`; `index.ts:1399-1420` |
| **W7** | **No outcome loop.** The score learns from your stars. Nothing ties it to contact, viewing, offer or sale. There is no frozen score to test later. | `leads/calibration/page.tsx`; `schema.prisma:290-342` |
| **W8** | **One long run.** Every new step fights PropertyData calls for the same 620 seconds. Per-lead work runs all at once with no limit. | `route.ts:51`; `index.ts:1698` |

**Why this matters**

- **The score rewards the leads it knows least about.** Receiver leads get 19 points and default leads 16. Those are the leads with the least reliable addresses. **[Code / Ours]**
- **The one model read is powerful and unchecked.** A "strong" read adds 8 points. It can also lift an unknown lead to probate, worth 16 more (`scorer-config.ts:182-282`, `motivation-signals.ts:90-102`). **[Code]**
- **The richest text gets no model at all.** Gazette notices, charge details, receiver notices and brownfield notes are all pattern-matched or unread. **[Code]**

---

## The rules every idea must pass

| Rule | How this report respects it |
|:--|:--|
| **OpenRouter only**, through `@repo/ai/claude` | Every model call below uses the existing client. No tool that brings its own model bill is proposed for scout data. |
| **The scout stays founder-triggered** | Nothing here adds a schedule. New steps start from the same button, or run on leads already saved. |
| **No auto-sent vendor mail** | Nothing here writes or sends to anyone. |
| **Never fabricate identifiers** | A field with no matching quote is dropped. "No match" is a stored answer. No UPRN, postcode or house number is ever guessed. |
| **The AVM method is frozen** | Nothing here touches `runAVM`. Better addresses change what goes in, so rank 3 lists that as a risk to watch. |
| **No portal scraping** | No browser agent or stealth tool is proposed. Listing events come from PropertyData, which its licence is reported to allow. **[Extract]** |
| **Every score point traceable by a person** | The model reads and extracts. It never sets a weight. Any learned score is advice beside the rule score. |
| **Challenge before building** | Each item has a case against and a "kills it if". New sources are held back as founder decisions. |
| **Database safety** | New tables go in with `pnpm migrate:add-only`. Nothing is deleted. |

---

## The strongest case against doing any of this

- **Your own docs say the pipeline is not where leads die.** "The response loop, not the pipeline, is where leads die" (`docs/LLM-LEVERAGE-REVIEW.md`). "Don't optimise the scout at the expense of agent prospecting" (`docs/scouting-roadmap.md`). **[Code]**
- **The assumption that kills it:** that lead quality is the limit. If the queue is the limit, sharper leads change nothing.
- **Who hates it:** your own calendar. Rank 1 and rank 4 both need your labelling time. The repo once recorded "24 founder actions pending, 0 resolved in 7 days" (`docs/LEARNINGS.md`). That figure is undated.
- **What survives the challenge:** rank 0 costs hours. Ranks 1 and 4 are measurement. They would tell you whether the scout is worth more work at all.
- **So:** treat ranks 2, 3, 5, 6 and 7 as needing a second yes after the five numbers above are in.

---

## The ranked list

**How it is ranked:** what unblocks the rest comes first. Then the size of the weak point. Then how strong the evidence is. Then risk.

**Sizes are our estimates. [Ours]** S = up to 3 days. M = 1 to 2 weeks. L = 3 weeks or more.

| Rank | Improvement | Fixes | Evidence | Size | Risk |
|:--|:--|:--|:--|:--|:--|
| 0 | Three free fixes | W1, W5 | Code | S | Very low |
| 1 | Test sets and code checks | W6 | Strong for method | S + labelling | Low |
| 2 | Quote-checked reading of notices | W2 | Medium | M | Medium |
| 3 | Three-band address match, refresh on re-see | W3, W4 | Medium | M | Medium |
| 4 | Freeze the score, record outcomes | W7 | Medium for method. None for property sellers. | S, then M | Low |
| 5 | Current small model on scout reads | W6 | Medium | S | Low to medium |
| 6 | Slow steps out of the one run | W8 | Medium | M to L | Medium |
| 7 | Cost per run, no text leaves | W6 | Weak to medium | S | Low |

---

### Rank 0. Three free fixes that need no new tooling

**What**

- **Give the refurb check the listing text.** It is passed `lead.address` today, so its "needs work" wording can never match (`packages/scouting/src/index.ts:1737`). **[Code, re-checked today]**
- **Fix the weekly counter.** The weekly review counts events named `scouting_complete` and `lead_created`. The scout writes `leads_created`. The count reads zero (`weekly-patterns/route.ts:81` against `scouting/route.ts:482`). **[Code, re-checked today]**
- **Switch off what cannot work.** The short-lease scan is on by default with no data source (`route.ts:247`). The court probate source returns nothing but is flagged "core" in source health. The age-data fields are fetched and never scored.

**Evidence:** all three are read straight from the code. **[Code]**

**Size:** S. Hours each.

**Risk:** very low. One caution: check what else the paid demographics call returns before dropping it. That was not traced.

**Measure**

- Share of leads flagged "ripe for modernisation", before and after.
- The weekly review shows a real lead count.
- PropertyData calls per run fall.

**Rules:** "One external call change per commit" (`docs/LEARNINGS.md`, 2026-07-17).

---

### Rank 1. About 100 labelled listings unlock every later change

**What**

- **Three small test files.**
  - About 100 real listing blurbs, each with your label: strong, some or none.
  - About 50 good leads checked against your live dealbreaker rules: breaks a rule, or does not.
  - About 100 real notices with the right address, postcode, names and dates written down. This one serves rank 2.
- **A script replays them against the real model.** Not a fake one. Run it by hand when a prompt or model changes. Keep it out of the pre-push build.
- **Code checks on every read.** The evidence quote must appear word for word in the blurb. The label must be in the fixed list.

**Why this weak point (W6)**

- Today's test "mocks" the model. It checks batching, not answers (`__tests__/motivation-llm.test.ts`). **[Code]**
- `scripts/llm-bakeoff.mts` covers four tasks. None is a scout prompt. No results are saved. **[Code]**

**Evidence**

- **The method is settled.** Start from about 100 varied real cases. Label at least the first 30 yourself. Use yes/no answers. Report hits and misses separately, because a checker "can look 95% accurate while missing most of the rare failures". **[Extract]** ([Hamel Husain FAQ](https://hamel.dev/blog/posts/evals-faq/how-many-examples-do-i-need-for-an-eval.html)), ([Arize write-up](https://arize.com/blog/ai-evals-are-a-data-science-problem-what-most-teams-get-wrong.md))
- Anthropic's own guide says start with 20 to 50 real failures and use code checks first. **[Page, 25 Nov]** ([Evals guide](https://www.anthropic.com/research/demystifying-evals-for-ai-agents))
- **The tool choice got simpler, because the tools got shakier.**
  - **Evalite**, the neatest fit for this stack, was archived on **9 Nov 2026**. **[Page]** ([Evalite](https://github.com/mattpocock/evalite))
  - **promptfoo** "is now part of OpenAI". **[Page]** ([promptfoo](https://github.com/promptfoo/promptfoo))
  - **vitest-evals** from Sentry is small (368 stars) and needs no server or account. **[Page]** ([vitest-evals](https://github.com/getsentry/vitest-evals))
  - **PostHog**, already installed, made offline test runs generally available on 26 Nov 2026. **[Extract]** ([PostHog changelog](https://posthog.com/docs/ai-observability/changelog))
- **A valid shape is not a right answer.** Benchmarks now report "valid JSON" and "correct values" as two separate scores. **[Extract]** ([LLMStructBench](https://arxiv.org/html/2602.14743v1))

**Our pick:** plain Vitest plus a short helper. Results in a JSON file in the repo. Add PostHog later if you want charts. **[Ours]**

**Size:** S for the code. Your labelling is the real cost: a few hours.

**Risk**

- Low. Notices hold names of the dead and their executors. Decide where test files live. A live Gazette fixture is already in the repo (`fixtures/gazette-list-live-2026-07-30.json`). **[Code]**

**Case against:** labelling costs your hours. The repo itself says a labelled sheet is hours of work. **Kills it if:** nobody labels.

**Measure**

- **Motivation read:** of the blurbs it called "strong", how many you agree with. Of the ones you call strong, how many it found.
- **Dealbreaker screen:** how many good leads it wrongly set to "passed". These are invisible today.
- **Quote check pass rate.**

---

### Rank 2. Let a cheap model read the notices, with a quote for every field

**What**

- A new read for **Gazette probate notices, Companies House charge details and receiver notices**.
- The model returns typed fields: property address, postcode, deceased name, date of death, claim deadline, executor or solicitor. Each field comes with the **exact words** it was read from.
- **Code then checks three things.** The quote is in the notice. The postcode is a real format and appears in the quote. The house number appears in the quote.
- **A field that fails is dropped, not guessed.** A lead with no property address goes to a "needs address" queue. It does not go through the house scorer on a company's office address.
- **Run it as a shadow first.** Pattern-matching stays live. Both outputs are compared on the rank 1 test set.
- **Later:** the same read over brownfield `notes`, which are carried but never read.

**Why this weak point (W2)**

- The Gazette pattern cuts any address that contains "of" in a place name. It stores the deceased under `executorName`. It ignores date of death and the claim deadline (`gazette.ts:546`, `:629`). **[Code, re-checked today]**
- A missing notice ID becomes a made-up reference built from the clock and a random string (`gazette.ts:542`). **[Code]** That sits badly with "never fabricate identifiers".
- Your September outside review already said: "Do not push unlinked registered offices through the residential lead scorer." **[Code: `docs/research/scout-appraisal-review-2026-09.md`]**

**Evidence**

- **This pattern already works in the repo.** Auction lots are read by a model, and "money and postcodes are parsed and validated by code, never by the model" (`docs/LLM-LEVERAGE-REVIEW.md`). **[Code]**
- **Quote-and-locate is the idea behind LangExtract**, Google's library with 39.4k stars. It "maps every extraction to its exact location in the source text" and can drop any it cannot find. **[Page]** ([LangExtract](https://github.com/google/langextract))
- **LangExtract itself is not the answer.** It is Python. The TypeScript port opened has **1 star and 1 commit**. **[Page]** ([langextract-ts](https://github.com/Divinci-AI/langextract-ts)) Copy the idea in about a day of code. **[Ours]**
- **A plain word-for-word check stops invented quotes.** Practitioner write-ups agree on this. **[Extract]** ([DEV Community](https://dev.to/olivier-coreprose/when-nonfiction-lies-engineering-lessons-from-ai-fabricated-quotes-in-the-future-of-truth-28h7)), ([KDnuggets](https://kdnuggets.com/7-ways-to-reduce-hallucinations-in-production-llms))
- **Government does the same job at scale.** Its "Extract" tool reads planning papers into structured data for every English council. **[Extract]** ([MHCLG Digital blog](https://mhclgdigital.blog.gov.uk/2026/06/17/extract-is-here-ai-powered-planning-data-for-every-council-in-england/))
- **Cost is a rounding error.** A 3,000-token notice with 500 tokens back costs about $0.0006 at $0.10 / $0.50. **[Ours, from a Page price]** ([Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **Small models invent less on "stick to the document" tests.** On one independent test the best small models invented details 3% to 6% of the time. A flagship model did so 9.9% of the time. **[Extract]** ([Vectara leaderboard](https://github.com/vectara/hallucination-leaderboard))
- **OpenRouter has two safety settings worth using.** One sends the call only to hosts that honour the answer shape. One repairs broken brackets. The repair fixes shape, not facts. **[Extract for the first, Page for the second]** ([Structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs)), ([OpenRouter provider](https://github.com/OpenRouterTeam/ai-sdk-provider))

**Size:** M. One to two weeks, shadow included.

**Risk**

- **Medium. This read carries personal data.** Notices name the dead and living executors. Today's scout reads only carry estate-agent blurbs.
- So this feature needs its own route settings: **zero retention on, data collection denied, hosts named**. The routing table already supports all three (`packages/ai/routing.ts:30-43`). **[Code]**
- **Do not let it fall back to the cheap open-model hosts.** OpenRouter said on 22 Nov that some hosts "did not uphold their data policies". **[Extract]** ([OpenRouter announcements](https://openrouter.ai/blog/announcements/))
- **Time.** Do not put it inside the 620-second run. Run it as its own route on saved leads, as `ch-stream` and `lead-appraise` already do. **[Ours]**

**Case against**

- The Gazette's data comes as structured JSON as well as prose. **[Extract]** ([Gazette data](https://www.thegazette.co.uk/data)) Some fields may already be there and simply unread. **Check that first.** It would be cheaper than any model.
- The pattern errors were read from the code, not seen on stored leads. They may be rarer than they look.
- **Kills it if:** on the test set, the model is no better than the patterns.

**Measure**

- **Field accuracy on the 100 notices:** address, postcode, deceased against executor, claim date.
- **Share of leads with a house number**, before and after.
- **Share of charge and receiver leads resting on a registered office.**
- **UPRN match rate downstream.**
- **Quote check failures per 100 reads.** A rising number means the model is drifting.

---

### Rank 3. Match addresses in three bands, and refresh a lead when it is seen again

**What**

- **Band 1: exact.** Same UPRN, or same postcode plus house number. Accept.
- **Band 2: close.** A text-similarity score above a high bar, done inside Postgres. Accept.
- **Band 3: unsure.** Show a small model the lead and a short list of candidate addresses. It must **pick one or say "none"**, with a quote. "None" is stored.
- **Below that:** no match. Nothing is attached.
- **Fix the parser** so "Flat 5, 22 X Road", named houses and ranges are understood.
- **Use one match rule everywhere.** Today the run uses a cleaned-up key and the database uses an exact string.
- **Refresh, do not skip.** When a known lead is seen again, update its price, days on market and signals. Keep both sources' signals.

**Why these weak points (W3, W4)**

- A lead with no house number scores at most 0.65 and counts as a "fuzzy" match to any sale on the street (`address-normalise.ts`). **[Code]**
- Re-seen leads are dropped by `skipDuplicates` (`route.ts:383`). A later price cut is lost. **[Code, re-checked today]**
- The repo has been burned here before. Flat 5 at No. 38 was sized off Flat 5 at No. 22 (`CLAUDE.md`, AVM rules). **[Code]**

**Evidence**

- **Asking a model to choose from a list beats asking yes/no on pairs.** One paper reports gains of 13% to 18%. **[Extract]** ([arXiv 2405.16884](https://arxiv.org/pdf/2405.16884))
- **Your database can do the cheap bands.** Neon lists text-similarity and vector add-ons as supported. **[Extract]** ([Neon extensions](https://neon.com/docs/extensions/pg-extensions.md))
- **Land Registry now publishes a UPRN with each new sale** (from 28 Aug 2026, not back-filled). Exact matching to new sales is free. **[Extract]** ([gov.uk](https://www.gov.uk/government/news/hm-land-registry-to-provide-property-identifiers-for-price-paid-data-from-28-august))
- **PropertyData's licence allows the refresh.** Users may build "price reduced", "returned to market" and "no longer listed" events by comparing calls, within its 60-day rule. **[Extract]** ([PropertyData licensing](https://propertydata.co.uk/api/documentation/licensing))
- **A UK-made address matcher exists, but not for now.** `uk_address_matcher` is from the Ministry of Justice and peer-reviewed. It is Python, has 87 stars and 95 open issues, and needs a master address list. **[Page]** ([uk_address_matcher](https://github.com/moj-analytical-services/uk_address_matcher))
- **Do not use "embeddings" for addresses.** They place "22" and "38" on the same street almost on top of each other. That is the exact mix-up above. **[Ours]**

**Size:** M.

**Risk**

- **Medium. A wrong match is worse than no match.** It attaches the wrong home's energy certificate, sale history and size.
- **It changes what the AVM is fed.** The method stays frozen, but floor area and comps follow the address. Watch the valuation backtest for a shift after this ships.
- A database change. Use `pnpm migrate:add-only`.

**Case against**

- **No model can find a house number that is not in the text.** For most street-only leads the fix is a paid listing lookup (10 credits each, capped at 25 a run), not a model. **[Code: `uprn.ts`]**
- A model *might* read the number from the listing blurb when the agent wrote it there. **That is a guess. Count it on stored leads first.** **[Ours]**
- **Kills it if:** few street-only blurbs contain a number, and the unsure band is nearly empty.

**Measure**

- A hand-checked set of **100 lead-to-property pairs**, hard flats included. Report how many matches are right.
- **Street-only share.** It was 109 of 196.
- **Duplicates per 100 stored leads.**
- **Refresh events per run:** price cuts and relistings caught on known leads.

---

### Rank 4. Freeze every score, then record what happened next

**What**

- **Step 1, now.** A new table that freezes each lead's score, its inputs, the config version and the code version at the moment of scoring. The AVM already has this (`AvmSnapshot`). The scout does not.
- **Step 2, now.** One click for **why** on a thumbs-down: wrong property, no way to contact, duplicate, not motivated, other. Record the funnel stage each lead reached.
- **Step 3, now.** Review a small **random sample of leads that did not make the shortlist**.
- **Step 4, when about 100 to 200 outcomes exist.** Fit a simple, readable model on those outcomes. Show it **beside** the rule score. Never in place of it.
- **Step 5, monthly.** Join frozen leads to later Land Registry sales by UPRN: "share sold within 12 months", by lead type and source.

**Why this weak point (W7)**

- Stars are your prior. Tuning on them makes the scorer agree with you more. It does not find better deals. **[Ours, from Code]**
- `ScoutLead.convertedDealId` exists. Nothing reads it back. **[Code]**
- Your September review said: "Stop tuning weights from stars alone." **[Code]**

**Evidence**

- **The best-supported design keeps your rules.** A model turns text into a few readable features. A simple model does the scoring. **[Extract]** ([FeatLLM](https://arxiv.org/pdf/2404.09491))
- **Do not trust a model's own "confidence: 0.8".** Studies find it over-confident. Agreement across several runs is better, but "not a reliable standalone" signal. **[Extract]** ([arXiv 2306.13063](https://arxiv.org/pdf/2306.13063v1)), ([arXiv 2607.08065](https://arxiv.org/pdf/2607.08065))
- **Adding examples to the prompt can hurt.** A 2026 benchmark found few-shot examples can "conflict with LLM prior knowledge". **[Extract]** ([LLMTabBench](https://arxiv.org/pdf/2605.24417.pdf))
- **Thumbs alone are thin.** A pipeline that also captured the typed reason got two to three times more usable signal. **[Extract]** ([Arize write-up](https://arize.com/blog/how-openai-turns-user-feedback-into-product-improvements/))
- **The headline small-data model is off limits.** TabPFN's current weights are "released under non-commercial licenses". **[Page]** ([TabPFN](https://github.com/PriorLabs/TabPFN))
- **Nobody publishes this for property.** No study was found on which probate or distressed homes sell, or how fast. A US vendor says its own AI "can't predict the future". **[Extract]** ([PropStream blog](https://www.propstream.com/real-estate-agent-blog/how-does-real-estate-ai-help-agents-spot-motivated-seller-leads-early))

**Size:** S to start (steps 1 to 3). M for steps 4 and 5.

**Risk**

- Low for collecting. Lead scoring is **profiling** under data law. A written assessment is the right companion. **[Extract]** ([ICO draft guidance](https://ico.org.uk/about-the-ico/ico-and-stakeholder-consultations/2026/03/ico-consultation-on-the-draft-guidance-about-automated-decision-making-including-profiling/))
- Small numbers give wide error bars. Do not read a verdict into 30 cases.

**Case against**

- **"Sold to anyone" is not "would sell to Kept".** The free label is a proxy.
- You only ever rate the shortlist. A model fitted on that learns what today's scorer already liked. Step 3 exists to counter that.
- **Kills it if:** too few leads age long enough to show an outcome.

**Measure**

- **Of your top 10 and top 30 each run, how many you thumbs-up.**
- **Conversion at each stage, per source:** found, contacted, replied, viewed, offered.
- **Share sold within 12 months**, by lead type.
- **Cost per stage, per source.**

---

### Rank 5. Move the scout's reads to a current small model, proven on the test set

**What**

- Run the rank 1 test set on two or three current small models. Pick on accuracy.
- Put the winner in Settings → AI models for `listing_motivation_read` and `dealbreaker_screen`.
- Require hosts that honour the answer shape.

**Why this weak point (W6)**

- The code default for both reads is **Claude Haiku 4.5** (`packages/ai/routing.ts:164`, `:198`). **[Code, re-checked today]**
- Anthropic lists Haiku 4.5 as past its earliest retirement date. It "can be deprecated at any time", with 60 days' notice. **[Page, 25 Nov]** ([Deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))
- Haiku 5.5 is listed at **$0.10 / $0.50**, against $1 / $5 for 4.5. **[Page, 25 Nov]** ([Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Evidence**

- **Three candidates at about the same price.** Claude Haiku 5.5, OpenAI GPT-6 Luna, Meta Muse Ember. **[Extract for the OpenRouter ids and for Luna and Ember prices]** ([Haiku 5.5](https://openrouter.ai/anthropic/claude-haiku-5.5)), ([GPT-6 Luna](https://openrouter.ai/openai/gpt-6-luna)), ([Muse Ember](https://openrouter.ai/models/meta/muse-ember-20261109))
- **No outside test ranks them on this kind of job.** The choice needs your own test set. **[Extract]**
- **The cheapest host often lacks the answer-shape feature.** One survey found this for 14 models. **[Extract]** ([TeamDay](https://www.teamday.ai/blog/cheapest-openrouter-models-2026))
- **The newest Claude models reject the `temperature` setting**, and error when code forces a tool call. The scout sends temperature on every call. **[Page, 25 Nov. Not tested through OpenRouter.]** ([What's new in Fable 5.2](https://platform.claude.com/docs/en/models/fable-5-2/whats-new-fable-5-2))

**Size:** S, once rank 1 exists.

**Risk**

- Low to medium. A quiet drop in quality is the danger. The test set is the guard.
- **The swap may simply fail on the old library.** If it does, that is the signal to upgrade the AI plumbing. If it works, the upgrade can wait.

**Case against:** the saving is pennies a month. The reason to do it is to get off a model that can vanish, and to free headroom for a second checking pass. **Kills it if:** the current model wins on the test set.

**Measure**

- Test-set accuracy per model.
- Broken-answer rate per 100 calls.
- Cost per scout run.

---

### Rank 6. Take the slow steps out of the one 620-second run

**What**

- **First, the cheap way.** Follow the pattern the repo already uses. New per-lead reads run in their own route, on saved leads. Put a limit on how many leads are worked at once.
- **Later, if needed.** Run `lead-appraise` or the new notice reader as a **durable workflow**: each lead is a step that saves its progress and retries by itself.
- The scout button stays the only way a scout run starts.

**Why this weak point (W8)**

- `lead-appraise` handles 8 leads a run, one after another. The repo recorded timeouts on it from July 2026 (`docs/LEARNINGS.md`). Whether they continue is unknown. **[Code]**
- The per-lead fan-out has no limit (`index.ts:1698`). **[Code]**

**Evidence**

- **Vercel Workflows is generally available**, and its code is open (Apache-2.0, with a Postgres option as an exit). **[Page]** ([Workflow SDK](https://github.com/vercel/workflow))
- Vercel reports over 100 million runs for 1,500 customers. **[Extract]** ([Vercel blog](https://vercel.com/blog/a-new-programming-model-for-durable-execution))
- **Price would be pennies.** 50,000 events a month included, then $0.02 per 1,000. About 2,000 leads at ten steps each comes to roughly $0.20 a month. **[Extract for the rates. Ours for the sum.]** ([Vercel Workflow pricing](https://vercel.com/docs/workflows/pricing))
- Two alternatives exist: Inngest (runs on Vercel) and Trigger.dev (runs elsewhere, no time limit). **[Page]** ([Inngest](https://github.com/inngest/inngest)), ([Trigger.dev](https://github.com/triggerdotdev/trigger.dev))

**Size:** M for the cheap way. L for a workflow.

**Risk**

- Medium. A new moving part, generally available for under eight months.
- **Not checked:** whether the Workflow SDK works on this repo's pinned Next.js 15.5.29.

**Case against:** `FounderAction` cards plus dedupe keys plus heartbeats are a hand-built version of the same thing, and they work. **Kills it if:** logs show the scout rarely hits its deadline phases.

**Measure**

- How often a run hits a deadline phase.
- Leads appraised per run.
- Failed and retried steps.

---

### Rank 7. See cost per run without sending lead text to anyone

**What**

- Log **PropertyData credits used per scout run**. Nothing records this today. Spend is the reason the scout is founder-triggered.
- Add **cost** and **cached-token** fields to `LlmCallLog`.
- Keep `LlmCallLog` free of prompt text, as it is now.

**Why this weak point (W6)**

- `LlmCallLog` has no cost column. The spend page uses a hand-typed price list and prices unknown models as Sonnet (`schema.prisma:1300-1314`; `docs/LLM-ROUTING.md`). **[Code]**

**Evidence**

- **OpenRouter can stream every call to PostHog** from a dashboard setting, with no code. **[Extract]** ([OpenRouter Broadcast](https://openrouter.ai/docs/guides/features/broadcast.md))
- **The catch.** Any trace export sends prompt text to a third party. Whether Broadcast can send numbers only was **not confirmed**. **[Ours]**
- The newer OpenRouter connector returns the real cost of each call. It needs the library upgrade. **[Page, 25 Nov]** ([OpenRouter connector](https://github.com/OpenRouterTeam/ai-sdk-provider))
- **Helicone**, a tool often named for this, is in maintenance mode after being bought. **[Extract]** ([Mintlify](https://mintlify.com/blog/mintlify-acquires-helicone))

**Size:** S.

**Risk:** low, if no text leaves. **Do not switch Broadcast on for routes that see notices** until the numbers-only question is answered.

**Case against:** model cost is tiny. The useful number is PropertyData credits, and that needs no tool at all.

**Measure**

- Credits per run and per saved lead.
- Model cost per run, per feature.

---

## Good ideas that should wait

| Idea | Why wait | What would unlock it |
|:--|:--|:--|
| **Automatic prompt tuning** (GEPA, DSPy, Ax) | It needs labels. Late-2026 audits say simpler methods often match it. The only TypeScript version is small (3.0k stars) and does not name OpenRouter. **[Page / Extract]** ([GEPA](https://github.com/gepa-ai/gepa)), ([Ax](https://github.com/ax-llm/ax)), ([audit paper](https://arxiv.org/pdf/2611.22605)) | 50 or more labelled cases from rank 1 |
| **A learned ranking beside the rule score** | Too few outcomes | 100 to 200 outcomes from rank 4 |
| **Showing the model similar past leads** | Examples can fight the model's own knowledge | A test on the rank 1 set |
| **Matching names across sources** (executor names, company names) | No UK tool or benchmark was found. OpenRouter does sell the building blocks cheaply. **[Extract]** ([OpenRouter embeddings](https://openrouter.ai/collections/embedding-models)) | Rank 3 done first |
| **Reading scanned probate papers** | Few arrive. A copy now costs **£16**, up from £1.50. Every reader is weakest on old scans: the hosted one OpenRouter offers scored 29.3 on that column, in a rival's own table. **[Extract for the fee. Page for the score.]** ([The Gazette](https://www.thegazette.co.uk/all-notices/content/104416)), ([Chandra benchmark table](https://github.com/datalab-to/chandra)) | A real flow of documents, then a 20-document test |
| **Upgrading the AI library** (version 4 to 7) | Ranks 0 to 4 do not need it. It is three major versions, Node 22 and a new module format. | Rank 5 failing on the old library, or wanting real cost per call |
| **Self-healing auction scrapers** (Stagehand, `llm-scraper`) | Three stable sites. The trick is to let a model write the scraper once and re-run it only when it breaks. OpenRouter support is unproven. **[Page / Extract]** ([Stagehand](https://github.com/browserbase/stagehand)), ([llm-scraper](https://github.com/mishushakov/llm-scraper)) | An auction scraper breaking often enough to hurt |
| **Page-change alerts** (Firecrawl monitor, changedetection.io) | The scout's main sources have official feeds. A hash of each row in Postgres does the same job. **[Page]** ([Firecrawl monitor docs](https://raw.githubusercontent.com/firecrawl/firecrawl-docs/main/features/monitoring.mdx)), ([changedetection.io](https://github.com/dgtlmoon/changedetection.io)) | A source with no feed that you decide to watch |
| **Half-price overnight batches, stored prompts** | They save pennies at this volume. Batches take up to 24 hours. **[Extract]** ([OpenRouter batch docs](https://openrouter.ai/docs/guides/features/batch-api)) | Ten times the volume |

---

## What not to adopt, and why

| Do not adopt | Why | Tag |
|:--|:--|:--|
| **Scrapling** (107.6k stars, the year's breakout) | Python. Built for stealth. Its page says it "can easily bypass all types of Cloudflare's Turnstile". That is the opposite of your no-scraping rule. Its stars came from being bundled into a personal-agent tool, not from being a better scraper for you. ([Scrapling](https://github.com/D4Vinci/Scrapling)) | Page |
| **Browser Use and Skyvern clouds** | Python. Sold "with stealth, CAPTCHA solving, and residential proxies". Their clouds choose the model, which breaks OpenRouter-only. ([Browser Use](https://github.com/browser-use/browser-use)), ([Skyvern](https://github.com/Skyvern-AI/skyvern)) | Page |
| **Browser agents on any portal or council site** | Your rule. Also slower, dearer and prone to quiet wrong answers. One small test put an agent at about 7.5 times the cost of a scraper. The Planning Portal's terms have a section headed "No text or data mining, or web scraping". ([cost test](https://dev.to/kenxuho/scrapling-vs-agent-browser-a-quantitative-comparison-for-web-scraping-in-2026-3h2d)), ([Planning Portal terms](https://www.planningportal.co.uk/terms)) | Extract |
| **A crawler for the scout's core sources** (Firecrawl, Crawl4AI, Jina Reader) | The Gazette, Companies House, Land Registry, the energy register and the planning data platform all have feeds. A crawler adds nothing there. Firecrawl's own field extraction also appears to run its own models on its own bill (not confirmed). ([Firecrawl](https://github.com/firecrawl/firecrawl)) | Page / Ours |
| **Deep-research agents per lead** (GPT Researcher, DeerFlow, `open_deep_research`) | An audit of nine systems found citation accuracy of only 40% to 80%. Another found deeper search **lowers** accuracy. The LangChain project was archived on 21 Aug 2026. Open-web searches on named, bereaved people add privacy risk for noise. ([DeepTRACE](https://arxiv.org/abs/2509.04499v1)), ([arXiv 2605.06635](https://arxiv.org/html/2605.06635)), ([open_deep_research](https://github.com/langchain-ai/open_deep_research)) | Extract / Page |
| **Turning the overnight web brief into leads** | Same reason. It is prose today and should stay advice. | Ours |
| **A model as the scorer, or setting the weights** | Your rule: every point traceable by a person. Models also overstate their own certainty. | Code / Extract |
| **Embeddings to match addresses** | Neighbouring house numbers look almost identical to them. | Ours |
| **The top document readers** (Sangfor-OCR, PaddleOCR-VL, MinerU, Docling, olmOCR, Chandra) | They lead the main leaderboard at 94 to 97. Almost all mean running a graphics-card model in Python. The few with a hosted service would be a second vendor and a second bill. ([OmniDocBench](https://github.com/opendatalab/OmniDocBench)) | Page / Ours |
| **LangExtract, Instructor, BAML, Outlines** | The library you already use, with Zod, covers the same ground. Copy the quote idea, not the code. ([LangExtract](https://github.com/google/langextract)) | Page / Ours |
| **Evalite, or any one test platform as the home** | Evalite was archived on 9 Nov 2026. promptfoo, Langfuse and Helicone all changed owner this year. Plain test files and Postgres tables survive that. ([Evalite](https://github.com/mattpocock/evalite)), ([Langfuse](https://github.com/langfuse/langfuse)) | Page |
| **TabPFN 2.5 and later** | Non-commercial licence. ([TabPFN](https://github.com/PriorLabs/TabPFN)) | Page |
| **Memory services** (Mem0, Letta, Graphiti) | Built for chat assistants. Postgres already holds leads, feedback and outcomes. ([Mem0](https://github.com/mem0ai/mem0)) | Page / Ours |
| **Agent frameworks** (Mastra, LangGraph.js, OpenAI Agents SDK, Claude Agent SDK) | The scout is a fixed pipeline. The two lab SDKs also cut against OpenRouter-only. | Page / Ours |
| **The top Claude model (Fable 5.2) on lead data** | It requires 30-day data retention everywhere. ([Anthropic data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) | Page, 25 Nov |
| **Free or cheapest-host model routes on lead data** | They can drop the answer-shape feature. Their data terms vary host by host. | Extract |
| **Vercel's own model gateway, or "bring your own key"** | Both break OpenRouter-only. | Ours |
| **OpenRouter's alpha "Extractions" service** | Its own docs warn the shape is not stable. ([OpenRouter Extractions](https://openrouter.ai/blog/announcements/extractions-api/)) | Extract |
| **Personal insolvency or court-judgment registers as lead lists** | They flag people in financial distress. The Insolvency Service "does not endorse" any outside use. Company insolvency, where the other side is a practitioner, is the safer channel you already use. ([register entry](https://e-justice.europa.eu/topics/registers-business-insolvency-land/bankruptcy-and-insolvency-registers/ew_en)) | Extract |
| **The unclaimed-estates list as a lead list** | No known heirs means no seller. The list was pulled for six months after a forged-wills scandal and may be withdrawn "without notice". ([gov.uk](https://www.gov.uk/government/news/unclaimed-estates-list-reinstated-following-review)) | Extract |
| **Asking councils for empty-home addresses** | Still refused, citing a 2013 tribunal ruling and personal data. ([Rushcliffe 2026](https://www.rushcliffe.gov.uk/about-us/about-the-council/freedom-of-information/foi-responses-council-tax/foi-responses-council-tax-2026/3906200/)) | Extract |
| **A scheduled scout** | Your rule, to control PropertyData spend. | Code |

**The pattern behind the list [Ours]**

- **A tool that sells stealth is telling you what it is for.** A tool that names itself and stops when blocked is the safe default.
- **Stars measure the agent craze, not fit.** GitHub shows some coding-agent repos created in 2026 above 100k stars already. Those counts were not cross-checked. **[Page]** ([GitHub search](https://github.com/search?q=created%3A%3E2026-01-01+%22durable%22+OR+%22workflow%22+OR+%22observability%22+agent+language%3ATypeScript+stars%3A%3E1500&type=repositories&s=stars&o=desc)) Licence, hosting and a TypeScript path matter more.
- **The ICO's test favours official feeds.** If the purpose can be met without scraping personal data, scraping fails its "necessity" test. **[Extract]** ([ICO](https://ico.org.uk/about-the-ico/what-we-do/our-work-on-artificial-intelligence/response-to-the-consultation-series-on-generative-ai/the-lawful-basis-for-web-scraping-to-train-generative-ai-models/))

---

## UK data changed under the scout since its last commit

_Every fact in this section is **[Extract]**. Not one government, regulator or Gazette page could be opened. Verify each before acting._

**Check now**

- **The energy-certificate open-data service has been replaced.** The new one is "Get energy performance of buildings data". The scout and the AVM read this register. Confirm the existing calls still work. ([new service](https://get-energy-performance-data.communities.gov.uk/)), ([MHCLG blog](https://mhclgdigital.blog.gov.uk/2026/07/09/shaping-the-future-of-open-data-the-new-open-data-communities-service/))
- **Energy certificates change method in 2027.** Any feature built on rating bands or floor area needs a check at switchover. ([work programme](https://www.gov.uk/government/publications/energy-performance-of-buildings-certificates-in-england-and-wales-statistical-work-programme/epc-statistics-work-programme))

**Changes that shape the plan**

- **Probate copies cost £16 each since 17 Nov 2025**, up from £1.50. Buying the grant for every notice is ten times dearer. Rank first, then buy only for the top few. ([The Gazette](https://www.thegazette.co.uk/all-notices/content/104416))
- **A bulk probate service was last confirmed at £1.50 a copy in Dec 2025.** Its 2026 price and who qualifies are unknown. ([ICAEW](https://www.icaew.com/regulation/regulatory-news/regulatory-news-2025-12/hmcts-update-for-probate-firms-december-2025))
- **Land Registry is consulting until 22 Dec 2026** on free ownership data, "excluding most ordinary homeowners". Do not plan on free owner names for homes. ([gov.uk consultation](https://www.gov.uk/government/consultations/future-of-access-to-hm-land-registry-information))
- **The national planning-application dataset is still "incomplete and not yet ready for use".** ([planning.data.gov.uk](https://www.planning.data.gov.uk/dataset/planning-application))
- **Marriage value is still payable on short leases.** The reform is passed but not switched on. Short-lease sellers remain a live group. ([gov.uk explainer](https://www.gov.uk/government/consultations/leasehold-enfranchisement-valuation-rates/plain-english-explainer-extending-your-lease-or-buying-your-freehold-its-getting-cheaper-and-easier))

**New sources: founder decisions, not engineering tasks**

Each of these is a new source. Under your rule each needs the case against and a second yes.

| Possible source | What it could give | Case against |
|:--|:--|:--|
| **Land Registry "Registered Leases" dataset** ([tech spec](https://use-land-property-data.service.gov.uk/datasets/leases/tech-spec)) | The missing short-lease source. The lease term is free text. A model can turn it into years left. | The fee depends on licence and was not found. Lease owners are individuals. |
| **Council HMO and selective-licence registers** ([example: Camden](https://www.data.gov.uk/dataset/hmo-licensing-register)) | Landlords who may exit. Public by law. Mixed formats a model can tidy into one table. | One format per council. The HMO source is already switched off in production for being slow. |
| **Auction "unsold" status** | About one lot in three goes unsold each month. Those sellers already accepted a below-market route. ([EIG, May 2026](https://www.eigpropertyauctions.co.uk/news/newsletter/2026/may)) | **Three prices disagree.** Your docs say £30 a month and about £525 a year. A public contract shows £18,900 a year for database access. No API is documented. ([Contracts Finder](https://www.contractsfinder.service.gov.uk/Notice/Attachment/065b4bb7-f919-4184-970e-ddcd12e6f910)) |
| **The new landlord database** (opens 15 Dec 2026) ([Mishcon](https://www.mishcon.com/news/renters-rights-act-register-your-rental-property-service-to-launch-in-december-2026)) | Unknown | What the public can see is not defined. Assume nothing in 2026. |

**Rules that touch scoring itself**

- **Scoring people from joined-up public records is profiling.** It needs a written assessment and a balancing test per segment. ([ICO legitimate interests](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/a-guide-to-lawful-basis/legitimate-interests/))
- **Your review must be real and logged.** The ICO's draft says a decision is automated if there is "no meaningful human involvement". A rubber stamp would not count. ([ICO draft guidance](https://ico.org.uk/about-the-ico/ico-and-stakeholder-consultations/2026/03/ico-consultation-on-the-draft-guidance-about-automated-decision-making-including-profiling/))
- **Gazette data is open, but "the licence does not cover the re-use of personal data".** ([The Gazette](https://www.thegazette.co.uk/data))
- **Sold-price address text sits under Royal Mail and Ordnance Survey terms.** Storing and re-using it commercially is a grey area. ([gov.uk Price Paid Data](https://www.gov.uk/government/statistical-data-sets/price-paid-data-downloads))
- **Both of the last two are solicitor questions.** They apply to what the scout stores today, not only to new work.

---

## How this updates the 25 Nov report

**What that report said that still stands**

- Keep the pipeline a **fixed workflow**. Do not turn it into chatting agents.
- **Test sets first** (its item N1). Still the gate for everything.
- Its rejected list (table B3). Nothing here reopens it.

**What this report narrows**

| 25 Nov item | Then | Now, for the scout |
|:--|:--|:--|
| **N1. Test sets per AI feature** | 20 to 50 cases per feature, 26 features | **Three sets.** Motivation read, dealbreaker screen, notice reading. Method and tool choice now sourced. |
| **X5. Backtest the lead score** | Evidence "Weak". The searches on small-data methods never ran. | **They ran.** The method is clearer: rules, plus model-read features, plus a simple fitted model once 100 to 200 outcomes exist. There is still **no study** on which distressed homes sell. Start by freezing scores. |
| **X1. Upgrade the AI library** | Rank 5 of 6 | **Not needed for scout ranks 0 to 4.** The rank 5 model test will show whether the old library can reach the new models. |
| **X2. One job as a durable workflow** | Candidates: `quote-ops` or `lead-appraise` | For the scout: `lead-appraise` or the new notice reader. Try the cheap split first. Pricing now found, as an extract. |
| **N5. Bring probate PDF reading back** | A "Now" item | **Lower for the scout.** Copies cost £16. The court feed is a placeholder. Old scans are every reader's weakest case. |
| **A7. Browser agents** | "This topic is thin" | **Filled in.** Products, costs and failure modes are covered. The rejection is firmer. |

**What has changed in the week since**

- **The 30 Nov date has passed.** That report flagged Claude Sonnet 4.5 as retiring on Anthropic's own platforms that day. On 2 Dec the code still defaults to Sonnet 4.5 and Haiku 4.5 (`packages/ai/routing.ts:164-165`). **[Code, re-checked today]**
- **For the scout this is less sharp.** Both live scout reads use Haiku, not Sonnet. Only the switched-off rationale helper uses Sonnet.
- **Still not confirmed:** whether OpenRouter keeps serving Sonnet 4.5. Look for rows ending `_via_fallback` on `/admin/llm-usage`.
- **Its other housekeeping items are still open in code**, including the brand-voice prompt that bans "24-hour". **[Code]**
- **PostHog shipped offline test runs on 26 Nov**, the day after that report. **[Extract]**

**Where the two disagree**

- **DeepSeek's cheap model price.** The earlier report listed $0.09 / $0.18. `routing.ts` lists $0.05 / $0.16, dated 12 Sep. The new notes found a newer version at $0.30 / $1.20, with some hosts near $0.05 in. **[Extract]** ([benchlm table](https://benchlm.ai/hosts/openrouter)), ([TeamDay](https://www.teamday.ai/blog/top-ai-models-openrouter-2026)) All three are unverified. Check the live page before routing anything to it.

---

## Verify before acting

**Why so much is unverified**

- The research session's network blocked most sites. `openrouter.ai`, `vercel.com`, `gov.uk`, `ico.org.uk`, `thegazette.co.uk`, `icaew.com`, `posthog.com`, `arxiv.org`, `firecrawl.dev` and `mistral.ai` could not be opened.
- GitHub repo pages **could** be opened. The GitHub data service could not, so **repo creation dates and release versions are unverified**.
- The clone is shallow (50 commits). "No scout change since 11 Oct" is true only within that history.

| # | Check this | Why it matters | Where |
|:--|:--|:--|:--|
| 1 | **OpenRouter model ids and prices** for Haiku 5.5, GPT-6 Luna, Muse Ember | Rank 5. Luna was seen at both $0.05 / $0.25 and $0.10 / $0.50. No id was checked against the live list. | OpenRouter model pages, or its models list |
| 2 | **Whether the old library can call the newest Claude models** | Rank 5. They are reported to reject `temperature` and forced tool calls. Not tested through OpenRouter. | One test call on a shadow route |
| 3 | **Zero-retention and host-naming settings** | Rank 2. The 22 Nov notice about hosts breaking data promises could not be read. | OpenRouter docs and blog |
| 4 | **No UK data region on OpenRouter** | Rank 2. EU routing is reported as business-plan only. No UK option was found. | OpenRouter docs |
| 5 | **Whether the Gazette's JSON already carries address and claim date as fields** | Rank 2. It could remove the need for a model on that source. | One real notice, by hand |
| 6 | **Gazette terms on personal data, and the paid feed's price** | The scout's main probate source. | The Gazette data team |
| 7 | **The energy-certificate service change** | Scout and AVM both read it. The shutdown date of the old service was not found. | The new service's developer page |
| 8 | **Probate copy fee (£16) and bulk-access terms** | Any "buy the grant" step. | HMCTS |
| 9 | **PropertyData's licence wording on event diffs and the 60-day rule** | Rank 3 refresh. | PropertyData licensing page |
| 10 | **Neon add-ons for text similarity** | Rank 3. Listed as supported. Not confirmed first-hand. | One command on a dev branch |
| 11 | **Vercel Workflows price, and support for Next.js 15.5.29** | Rank 6. Whether the free allowance is per team or per project is unknown. | Vercel docs |
| 12 | **Whether OpenRouter Broadcast can send numbers only** | Rank 7. Otherwise lead text leaves. | OpenRouter dashboard |
| 13 | **The Hamel Husain test-set guidance** | Rank 1. Read as extracts. Low risk: it matches Anthropic's guide, which was opened. | hamel.dev |
| 14 | **All academic paper figures** (choose-from-list matching, confidence, few-shot) | Ranks 3 and 4. arxiv.org was blocked. | The papers |
| 15 | **EIG's real price and whether a feed exists** | Three figures disagree: £30 a month, about £525 a year, £18,900 a year. | EIG |
| 16 | **Registered Leases dataset fee and licence** | The possible short-lease source. | Land Registry |
| 17 | **Whether the ICO's final guidance on automated decisions is out** | Scoring is profiling. Only the draft was seen. | ICO |
| 18 | **Vendor prices in general** (Firecrawl, Browserbase, Mistral OCR, Langfuse, Inngest) | Several conflict between sources. None is proposed for adoption now. | Vendor pages |

**What the repo cannot tell us**

- Which model each scout read uses in production.
- Leads per run, per source. Run length. How often the deadline trips.
- How many leads are rated, and how many converted.
- Whether the live score weights differ from the code defaults.
- PropertyData credits spent per run.
- Whether `lead-appraise` still times out.

**What was checked in the repo today (2 Dec, at commit `ceae93b`)**

- The refurb check is passed the address (`index.ts:1737`). Confirmed.
- The weekly counter and the scout disagree on the event name. Confirmed.
- Code defaults are still Haiku 4.5 and Sonnet 4.5. Confirmed.
- Short-lease scan defaults to on; slow sources are skipped; budget is 620 seconds. Confirmed.
- The Gazette "of" pattern, the random reference and the name in the executor field. Confirmed.
- The court probate source is a placeholder. Confirmed.
- Re-seen leads are skipped, not updated. Confirmed.

---

## Conclusion: what this changes

- **The gain from 2026's models is in reading, not ranking.** A ten-cent model can read a legal notice better than a text pattern, and can prove where each fact came from. Nothing in this year's releases gives a better way to *score* a home seller on a few dozen labels. The honest order is: read well, match well, then earn the right to rank.

- **"Never fabricate identifiers" is now cheap to enforce.** The quote check turns your rule into a line of code. A field with no source words is dropped. That is the same idea the most-starred extraction library of the year is built on, and it needs none of that library.

- **The scout is missing the one thing the AVM has.** The AVM freezes every estimate and is judged against later sales. The scout freezes nothing, so it can never be judged. A frozen score table is days of work and starts the clock on every later question.

- **Be wary of the star counts.** The loudest 2026 projects are stealth scrapers and agent harnesses. The ones that fit this business are quieter: a test file, a Postgres table, a model that copies out its evidence. Five tools met in this research were archived or sold this year: Evalite, promptfoo, Langfuse, Helicone and `open_deep_research`. Plain parts outlast platforms.

- **Three answers would re-order this list.** The share of leads per source. The true street-only count. And how many outcomes you already hold. All three are one database query away.
