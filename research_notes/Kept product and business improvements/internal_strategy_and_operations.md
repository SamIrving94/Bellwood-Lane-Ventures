# Internal strategy, operating model and recorded lessons (Kept / Bellwood Lane Ventures), as of 8 Dec 2026

**Method and limits (read first).**

- Sources: repo docs, code constants, `apps/app/lib/whats-new.ts`, and the GitHub PR list (REST, read-only). Nothing was written except this file. No database was queried. No seller or lead personal data was read.
- Citations are repo paths with line numbers (`path:lines`), relative to `/home/user/Bellwood-Lane-Ventures`. PRs are cited as `PR #n` (repo `samirving94/bellwood-lane-ventures`).
- **The local git clone is shallow: 50 commits, the oldest dated 18 Oct 2026.** `git log --since=2026-09-01` therefore only shows 18 Oct to 5 Dec. September was reconstructed from the PR list (#103 to #202, 7 Sep to 5 Dec).
- "Docs state" = Cited Findings. My own reading = Inferences. Several docs are themselves secondary (external deep-research output, vendor figures marked "directional"); that is flagged where it applies.
- No doc records live business totals (enquiries, viewings, offers, completions, profit). The only live counts found are the scout reading of 3 Dec 2026 quoted in PR #198.

---

## 1. What is the stated business model (buy-and-resell, assign, refurbish, hold)? What margin, discount, deal size and volume targets are written down? How are purchases funded?

### Takeaway
The docs describe three models at once and never rank them: (a) buy below market, refurbish, resell; (b) pass deals to investors for a fee (now "back-to-back" fixed-price investor packs); (c) a London "prime" refurb-arbitrage book backed deal-by-deal by cornerstone investors. Margin rules exist in code (15–25% below the AVM by seller type, 20% target cash ROI) but external research filed in the repo says those margins are not evidenced, the two written per-deal profit figures disagree by about 5×, volume targets are loose, the OKR numbers are still bracketed placeholders, and the funding line (bridging, SDLT structure) was still an open task at the last written check.

### Cited Findings
**Model and audiences**
- One-line model: "Source → appraise → offer → complete. Self + investor syndicate." — `CONTEXT-HANDOVER.md:14`
- Three audiences: vendors who need a fast certain sale; introducers (agents and solicitors with a collapsed sale); capital ("investor syndicate who fund the deals we choose not to buy ourselves, for a sourcing fee"). — `docs/DECISION-STACK.md:18-34`
- Four bets: own the fall-through moment via agents; a valuation engine that is trusted; founder-in-the-loop automation ("One operator should run a deal flow that normally needs a team"); capital-light growth via the syndicate ("We don't need to buy every deal"). — `docs/DECISION-STACK.md:67-84`
- Deliberately not doing: Meta/Instagram ads, LinkedIn automation, buying every deal, chasing top price, a call centre. — `docs/DECISION-STACK.md:150-158`
- Buy-refurbish-resell is the implied core exit: the content plan's "Houses we've sold" arc is "bought from chain break … → refurbished → resold via [agent name]". — `docs/marketing/PLAN.md:199-204`
- The prime book is "a London refurb-arbitrage play: buy a period house below what its own street sells for, refurbish, sell into a deep owner-occupier market"; "the discount is the refurb budget plus our margin". — `docs/PRIME-SCOUT.md:14-16`, `docs/PRIME-SCOUT.md:36-38`
- Investors, since 10 Oct 2026 (founder decision): once a price is agreed with a seller, an "investment pack" goes to the investor list and investors register interest at a fixed price = agreed seller price + Kept's fee, for two weeks, no bidding ("back-to-back"). It ships dark: nothing goes out until the founder clicks Send. — PR #130 body; `apps/app/lib/whats-new.ts:613-616`
- A "capital partner pack" (investors commit capital up front; Kept buys inside agreed guardrails) is an open draft PR. Track record, fees, vehicle and returns are placeholders; mandate model, capital ledger, buy-box matcher and investor dashboard do not exist; "pooled capital may be a collective investment scheme, and the pack may be a financial promotion". — PR #175 body (open, draft, created 28 Nov 2026)
- The agent pitch "when we resell the property, you list it" had "no operational workflow" in April 2026. — `docs/HANDOVER.md:162-167`. It sits under "Later" in the roadmap. — `docs/DECISION-STACK.md:143`
- No hold / buy-to-let model is written down. Whether Kept buys tenanted homes is recorded as an unanswered founder question. — `docs/mcp/01b-strategy-check.md:39`

**Margins, discount and offer rules (code is the only precise statement)**
- Base acquisition margin below AVM by seller type: probate 20%, chain break 20%, short lease 15%, repossession 25%, relocation 20%, standard 22%. Grade nudges −3% to +5%. Minimum effective margin 10%. Offer floor 60% of AVM (below it, CEO escalation), ceiling 88%, total discount cap 40%. — `packages/valuation/src/offer-config.ts:54-75`
- Deal model defaults: finance 10% a year, 1% arrangement fee, 12-month hold, target cash ROI 20%, refurb contingency 0% ("founder works refurb as 'circa' all-in"). — `packages/valuation/src/deal-model.ts:146-159`
- The methodology page published the margin table (20% chain-break, 25% repossession, floor/ceiling); the UX review warned "it prices our negotiations for anyone who reads it". The page is now hidden. — `docs/UX-REVIEW-2026-08.md:144-146`; `apps/web/lib/public-sections.ts:1-17`
- Two written profit-per-deal figures that disagree: "Average Bellwood acquisition margin ~25% × ~£200k = £50k per deal" — `docs/proposals/eig-subscription.md:56`; versus "our target economics of ~£8.5–12K margin per deal" — `docs/proposals/eig-subscription-pitch.md:39`.
- The auction rule on the roadmap: "guide ≈10% below reserve → target 30% below market for auction lots". — `docs/DECISION-STACK.md:135-136`
- External review filed in the repo (Perplexity deep research, Sep 2026; the doc itself says "verify any claim against its source"): seller-type margins have no causal UK evidence; "Probate at 20% and standard at 22% implies standard sellers are cheaper than probate sellers, which is neither intuitive nor evidence-based"; use one residual max-offer model (GDV − works − costs − finance − risk − profit); a 10% apparent discount is inside AVM error; London refurb bands (£300–£1,300/m²) are light; 0% contingency is "unacceptable"; house-buying companies' published 73–85% of market value are interested-party claims. — `docs/research/scout-appraisal-review-2026-09.md:1-8`, `:29-30`, `:177-209`
- Probate "is the only quantified discount (10–25%)" in the prime research. — `docs/research/README.md:27`; `docs/proposals/prime-2m-plus-keyhole-flip.md:155-157`

**Deal size and volume**
- Volume track assumed at about £200k a property. — `docs/proposals/eig-subscription.md:56`
- Prime track: £700k+ classification floor; "there is deliberately NO upper bound"; "cornerstone investors back the prime book deal-by-deal"; £1.5M–£10M named "the cornerstone tier". — `docs/PRIME-SCOUT.md:46`; `docs/proposals/prime-2m-plus-keyhole-flip.md:13-16`; `docs/OCTOBER-LAUNCH.md:50-52`
- Blocks/portfolios are a third track (6+ dwellings SDLT treatment noted). — `docs/architecture/sourcing-channels.md:5-9`, `:48-62`
- Long-term volume potential: agents about 200 deals a year, vendors direct 50–80 a year. — `docs/marketing/PLAN.md:41`
- PropertyData plan upgrade trigger: "when we hit 60 deals/mo". — `docs/HANDOVER.md:192`; `docs/setup/propertydata.md:206`
- Funnel targets: cost per form submission under £250 (kill over £600); form → accepted offer 30%+; accepted → completed 80%+; cost per completed deal under £1,500 (Phase 1), under £800 (Phase 2). Agent side: 15% reply on LinkedIn DM, 20% reply → submission, 50% submission → completion, under £500 per completed deal. — `docs/marketing/PLAN.md:180-181`, `:386-400`
- OKRs still carry bracketed placeholders: median AVM error ≤ [8%] over [20] deals; [3] agents live; [10] fall-through submissions; [1] completion from the channel; [1] investor partner; [1] deal passed with fee tracked. — `docs/DECISION-STACK.md:90-120`

**Funding**
- "Money plumbing before the first cornerstone buy": SDLT structure with the accountant ("developer/trader relief vs flat 15% — up to ~£300k on a £2M deal") and "a sub-60% LTV bridging line". Listed as Ant's open jobs on 30 Aug 2026. — `docs/OCTOBER-LAUNCH.md:65-67`; `apps/app/lib/launch-checklist.ts:247-268`
- Bridging benchmark used: 0.55–0.75% a month under 60% LTV versus 0.95–1.5% above, over a 9-month hold. — `docs/proposals/prime-2m-plus-keyhole-flip.md:87-88`
- The PPC freelancer brief tells the market "two founders, real cash". — `docs/marketing/freelancer-brief-ppc.md:10-12`
- Open founder question on a deal note "probate → no SDLT": the deal model charges SDLT normally. — `docs/SOURCING-PLAYBOOK.md:98-103`
- A researched idea to lend estates money in return for first-look purchase rights was vetoed (conflict; FCA lending perimeter). — `apps/app/lib/launch-checklist.ts:219-228`

### Inferences
- The three models need different capital, risk and skills. Back-to-back packs (Oct) and the capital partner pack (Nov) suggest the founders are moving toward **not** holding property on their own balance sheet, but no doc says so, and the public promise ("binding upon Kept for a week", completion in as little as two weeks) assumes Kept can always complete itself. If an investor does not take the pack inside two weeks, who completes is not written down.
- At the stated funnel targets, £250 × (1/0.30) × (1/0.80) ≈ £1,040 per completed deal, so the <£1,500 target is internally consistent. But the 30% form → accepted-offer target looks very high for a below-market cash offer and has no evidence behind it in the repo.
- The offer engine still discounts by seller category from an AVM whose best measured hold-out error is 12.3% (see Q5). A 20% margin on a value that is typically 12% out leaves a thin and uncertain real margin once refurb (0% contingency), 10% finance and SDLT are counted. The Sep review said exactly this; the offer config was not changed in the PR titles I saw.
- "£50k per deal" versus "£8.5–12k per deal" is a 4–6× gap. The first reads as gross discount, the second as net profit, but neither doc says so. Any plan built on the larger figure is overstated.

### Gaps
- No doc states cash available, lender terms agreed, number of investors on the list, the fee charged on a pack, or any completed purchase, resale or realised profit.
- Whether the SDLT advice and the bridging line were obtained is not recorded in the repo (the tick state of `/launch` lives in the database, which was not read).
- No written rule for choosing between buy-and-resell, back-to-back and capital-partner on a given deal.
- No hold period or resale-price outcome data in docs.

---

## 2. Which customer segments and channels are priority, which were parked or killed, and why?

### Takeaway
By December 2026 the live business is **inbound vendors only** (site forms and Meta instant forms, paid ads behind them). The original top bet, the estate-agent channel, has been hidden since 11 Oct 2026. The scout still exists but runs only when the founder presses a button, and its first measured reading was poor. A long list of side products (Keyhole, the Pro plugin, Paperclip agents, WhatsApp bridge, several data sources) has been parked or removed, mostly for sound reasons that are written down.

### Cited Findings
**Priority (as written)**
- Vendor segments in priority order: probate executors (highest; no numbers or IHT clock in copy), chain-break vendors, mortgage-refused / down-valued, distressed (divorce, repossession, debt: no paid traffic until Counsel has read every word), problem property (niche, highest margin). — `docs/marketing/PLAN.md:74-130`
- Vendor channel mix by spend: Google Search 50%, Performance Max 15%, Meta retargeting 10%, local press and direct mail 10%, solicitor partnerships 10%, TikTok 5%; Phase 1 budget £1,000 a month. — `docs/marketing/PLAN.md:145-181`
- Guides: one evergreen guide a week, published by hand; "Six to eighteen months of weekly guides … before search traffic is material". — `docs/marketing/PLAN.md:229-268`
- Meta instant-form leads now land in the dashboard (27 Nov 2026) and a new Meta lead emails the founder at once (5 Dec). — `docs/META-LEADS.md:1-8`; `apps/app/lib/whats-new.ts:64-67`
- AI-assistant channel: six read-only public tools, link-only hand-off to Kept's own form (founder, 28 Nov). — `CLAUDE.md` (apps table, `apps/plugin` row); `docs/mcp/10-funnel.md:6-13`

**Parked, hidden or killed, with the stated reason**
- **Agent side hidden** (founder decision, 11 Oct 2026): `/agents`, `/agents/score`, `/save-the-sale`, `/partners/signup`, the partner brief and the methodology page return 404; "Every channel below that lands on them is paused until they come back". Reason given: "until we're ready to show them". — `docs/marketing/PLAN.md:6-11`; `apps/web/lib/public-sections.ts:1-17`
- **Paperclip external agents retired** (verified against production events 16 Jul 2026); jobs run as internal crons; five `/agents/*` routes remain. — `CLAUDE.md` § "Paperclip (retired)"
- **Scout unscheduled** (founder decision, 27 Aug 2026): founder-triggered "to control PropertyData spend". It is absent from the cron list. — `CLAUDE.md` § automation backbone; `apps/api/vercel.json` (no `/cron/scouting` entry)
- **Keyhole** (free property-intelligence report for probate solicitors and other professionals): designed, approved and built in one day (29 Aug), then reframed the same day because executors carry personal liability for under-selling, so a tool that nudges toward a cash buyer is what that audience must reject. Shipped dark (noindex, no outreach). Pilot gate: "1 referred lead + 1 completed deal within 12 weeks, or we stop". Referral fees are hard-gated on an SRA/RICS compliance opinion. — `docs/LEARNINGS.md:262-305`; `docs/research/executor-duty-keyhole-pivot-2026-08.md:11-34`; `docs/proposals/prime-2m-plus-keyhole-flip.md:153-169`
- **Plugin "Pro" (agents and investors)**: parked 28 Nov because the agent side was hidden and investors moved to packs. "About half the code … serves agents and investors." — `docs/mcp/08-review-2026-11.md:12`, `:27-30`, `:152-155`
- **Public plugin**: merged 1 Oct but "It is not live" on 28 Nov (no Vercel project). "without OpenAI's review, almost nobody will find the plugin"; about 15,000 plugins listed; "Rightmove gets under 0.5% of its traffic from ChatGPT". — `docs/mcp/08-review-2026-11.md:8-15`, `:63`, `:142-146`; `docs/mcp/06-go-live.md:6`
- **WhatsApp bridge removed** (23 Nov 2026): unofficial client, risk of the number being banned; intake is paste-only. — `CLAUDE.md` § Services
- **Anthropic direct retired** (3 Oct 2026): OpenRouter only. — `CLAUDE.md` § Tech stack; `CONTEXT-HANDOVER.md:70-71`
- **OS Places retired** (Oct 2026, trial lapsed). — `CONTEXT-HANDOVER.md:150`
- **HMCTS probate source**: placeholder that "can never go live" (no public API). **Short-lease scan**: off, "it has no data source". — `docs/scouting-roadmap.md:24-28`; PR #198 body; `docs/LEARNINGS.md:136-139`
- **Commercial probate feeds** (£400–£800 a month): "Don't pay until Phase 1 deal volume justifies it". — `docs/scouting-roadmap.md:95`
- **EIG auction feed** (£30 a month, unsold lots): proposal "open since May", still a decision task on 30 Aug. — `docs/OCTOBER-LAUNCH.md:68-69`; `apps/app/lib/launch-checklist.ts:269-280`
- **Portal scraping**: held off for ToS and UK GDPR exposure. — `docs/SOURCING-PLAYBOOK.md:36`, `:95-96`
- **Researched and dropped**: bridging defaults, divorce/HNW networks, Land Registry corporate-owner mining. — `docs/architecture/sourcing-channels.md:154-157`
- **Consumer buyer's-side AI agent**: research PR closed unmerged. — PR #108
- **Not in the marketing plan**: X, billboards, TV/radio, influencers, affiliates, white-label lead gen. — `docs/marketing/PLAN.md:446-460`

**Channels added for the prime / block tracks (Aug 2026)**
- Receiverships (Gazette insolvency → Companies House charges), Allsop auctions, back-on-market listings, brownfield stalled consents, a 30-minute Companies House stream. — `docs/architecture/sourcing-channels.md:13-139`; `docs/PRIME-SCOUT.md:5-12`
- Super-prime fringe trial (W11, NW3) is "optionality, not conviction"; the research supported excluding super-prime (prime London down 7.5–9% in Q2 2026). — `docs/proposals/prime-2m-plus-keyhole-flip.md:36-41`

**What the scout actually produced (first live reading, 3 Dec 2026, run by the founder)**
- "262 leads, all from PropertyData listing lists. 82% show no house number. 24 ratings, 21 of them 1-2 stars. 2 deals." — PR #198 body
- On 100 founder-labelled listings, 30 of 33 "strong" blurbs only repeated the list they came from. — PR #198 body
- Earlier: "for weeks the scout looked healthy (200 OK, ~30 leads a day) while four of six sources were dark. The leads were real listings carrying none of the distress signal the thesis rests on." — `docs/LLM-LEVERAGE-REVIEW.md:143-146`

### Inferences
- The Decision Stack's Bet 1 ("Own the fall-through moment (agent channel)") and the scouting roadmap's "most reliable lead source is agents pushing fall-throughs" (`docs/scouting-roadmap.md:101-105`) are both switched off in practice. The business has changed its primary channel from agents to paid inbound without updating its strategy document.
- "Meta / Instagram ads — distressed sellers aren't there" (`docs/DECISION-STACK.md:154`; also `CONTEXT-HANDOVER.md:174`) is contradicted by the Meta instant-form integration shipped on 27 Nov and the lead alert on 5 Dec. The reversal may be right, but its reasoning and result are not recorded anywhere.
- The scout's notice-based sources (Gazette probate, receiverships, Companies House), which carry the thesis ("detect these before the property hits the open market", `docs/SOURCING-PLAYBOOK.md:20-22`), contributed no stored leads at the 3 Dec reading. What the scout delivers today is already-listed property from one paid vendor, most of it without an identifiable house, rated 1–2 stars by the founder 21 times out of 24. As a deal source it is unproven.
- The parked list is long relative to two founders: Keyhole, Pro plugin, prime fringe, blocks, investor packs, capital pack, guides, AI-assistant listing. Each was cheap to build with AI help; each still needs founder time to test with real people, which is the scarce thing (see Q4).

### Gaps
- No doc gives the reason the agent side was hidden beyond "until we're ready".
- Whether the Keyhole pilot ever started, and its result against the kill-gate, is not recorded.
- Whether a PPC freelancer was hired, what is being spent on Google and Meta, and which launch option (A loud / B soft, `docs/OCTOBER-LAUNCH.md:17-31`) was chosen are not recorded.
- The research session that wrote these notes lists a connected "Kept" MCP server with the six public tools. That suggests the plugin went live after 29 Nov, but no repo doc confirms it and it was not called.

---

## 3. What do LEARNINGS, DECISION-STACK, CONTEXT-HANDOVER, HANDOVER and marketing/PLAN say are the biggest open problems and next priorities? Which are stale or contradict each other or the code?

### Takeaway
The freshest and most honest document is `docs/LEARNINGS.md`; its recurring theme is that things fail silently and nobody notices for weeks. The strategy and handover documents are 6–8 months stale and contradict the code and each other on the primary channel, the promise, the cron schedule and migration safety. The stated "next priorities" in the old docs are mostly either done or overtaken.

### Cited Findings
**LEARNINGS (incidents; updated to 28 Nov 2026)**
- Public pages returned 404 for a month (24 Oct to 26 Nov) with no error anywhere. — `docs/LEARNINGS.md:9-40`
- "The marketer ran every day for three weeks and produced nothing" (12 Sep to 3 Oct); crons logged healthy "0 drafts". Rule: "'0 drafted' every day is a failure signal, not a quiet week." — `docs/LEARNINGS.md:44-80`
- An empty Anthropic balance took four features down for days from about 9 Sep; nobody noticed. — `docs/LEARNINGS.md:202-234`
- PropertyData: eleven endpoints "never returned a value" because schemas were written from memory; credits were still spent; caching breached the 60-day licence limit; credit estimates were 2–3× too high. — `docs/LEARNINGS.md:82-113`, `:236-260`
- Scout produced 0 leads on 17 Jul (self-inflicted); "Heartbeat-green is not lead-green". — `docs/LEARNINGS.md:307-359`
- Standing hazards "not yet fixed" at time of writing: `lead-appraise` timing out since about 13 Jul; synthetic HPI feeding the AVM; `/valuation-sale` floor-area unit unconfirmed (10.76× gap; carries 15–20% of the estimate); London Gazette 500s so "the probate source (a primary target segment) is silently skipped"; "The watchdog works; the response loop does not. 24 founder actions pending, 0 resolved in 7 days". — `docs/LEARNINGS.md:363-403`
- Meta-rule: "graceful degradation … keeps the cron alive but hides rot." — `docs/LEARNINGS.md:405-408`
- Process lesson: "Challenge before building"; strategy builds ship dark until one real user. — `docs/LEARNINGS.md:293-305`
- "Generation is not the bottleneck. Decision throughput is." and "The response loop, not the pipeline, is where leads die." — `docs/LLM-LEVERAGE-REVIEW.md:84-86`, `:177`

**DECISION-STACK ("Last updated: 2026-06-21", changelog to 12 Sep)**
- Now: batch upload v2, AVM backfill, confirm the PropertyData key. Next: auction rule, price-reduction signal, AVM back-test, 3 friendly agents and 10 submissions. Later: resale workflow, CRM link, investor feed depth, real domain and business WhatsApp number. — `docs/DECISION-STACK.md:14`, `:124-146`
- Founder decision: the AVM's method stays as it is until the backtest has a reading. — `docs/DECISION-STACK.md:164-170`

**CONTEXT-HANDOVER (dated 2026-04-23, partly patched since)**
- Next priorities listed: register Resend, pick a Calendly URL, add co-founder to Clerk, brief Paperclip agents, replace synthetic auction data, "Test Google Ads". — `CONTEXT-HANDOVER.md:207-222`

**HANDOVER (April 2026; self-labelled historical)**
- Not done: Resend env, a real domain, a business WhatsApp number, Paperclip brief, test with 3 friendly agents, resale workflow, CRM link, mobile check. Open decisions: first 10 agents, PropertyData budget, first investor partner. — `docs/HANDOVER.md:6-10`, `:116-194`

**marketing/PLAN (status "May 2026 (v1)"; a banner and §4.2/§5a patched later)**
- Trust artefacts to build: won't-buy page, founder bios and three founder videos, a quarterly `/live` completion-rate page, press kit. — `docs/marketing/PLAN.md:300-319`
- "Phase 1 budget: £1,000/month … If a segment is <£250 CPA, scale. If >£600 CPA, kill." — `docs/marketing/PLAN.md:180-181`

**OCTOBER-LAUNCH / `/launch` board (30 Aug 2026)**
- The one decision that shapes the month: go loud on vendor paid ads, or professional-first with a £250–£500 test. "a young brand with no public reviews or case studies buys expensive clicks; the trust artefacts … are what make paid traffic convert, and most are not built yet." — `docs/OCTOBER-LAUNCH.md:17-31`
- Open founder tasks: compliance opinion, SDLT structure, bridging line, EIG decision, Keyhole pilot list, first-look buying-agent list, hire a PPC executor. — `docs/OCTOBER-LAUNCH.md:33-69`; `apps/app/lib/launch-checklist.ts:39-321`
- "Nothing on the branch is blocked on code — every open item above is a decision, an env var, or a relationship." — `docs/OCTOBER-LAUNCH.md:117-118`

**Stale or contradictory (doc versus doc, or doc versus code)**
- Bet 1 still describes "60s quote → 4h signed offer" (`docs/DECISION-STACK.md:69`), which the same doc's changelog retires (`:178-179`) and CLAUDE.md forbids advertising.
- Decision Stack Bet 1 (agent channel) versus the agent side hidden since 11 Oct (`apps/web/lib/public-sections.ts:16`). The stack was not updated.
- "Not doing Meta / Instagram ads" (`docs/DECISION-STACK.md:154`) versus `docs/META-LEADS.md:1-8`.
- CONTEXT-HANDOVER cron table lists `/cron/scouting` daily at 7:00 (`CONTEXT-HANDOVER.md:113`); scouting has had no schedule since 27 Aug (CLAUDE.md).
- CONTEXT-HANDOVER tells the reader to run `cd packages/database && pnpm exec prisma db push` (`CONTEXT-HANDOVER.md:38`); CLAUDE.md says "Never run a bare `prisma db push` at the live database" after three near-misses on 26–28 Nov.
- CONTEXT-HANDOVER still presents 7 Paperclip agents as current (`:86-105`); CLAUDE.md says Paperclip is retired. `docs/research/README.md:3-16` still addresses Paperclip agents.
- CONTEXT-HANDOVER lists Resend as "Not yet set" (`:80-82`); email with replies and an inbox shipped in PR #160 (1 Dec).
- The AI marketer's promise constant still says "Same-day response" (`packages/ai/brand-voice.ts:23-24`); the public promise has been 24 hours since 18 Oct (CLAUDE.md). PR #185's body flags it: "every AI ad-copy draft currently uses the old promise."
- Offer lock: site promise "binding upon Kept for a week" and backend `lockedUntil` 7 days (`packages/instant-offer/src/index.ts:388`), but the signed offer letter holds 14 days ("founder decision") and the alignment PR is still an open draft, "Not reviewed by a lawyer". — PR #153 body
- PLAN §3.2 and §8 send chain-break vendors to `/save-the-sale` (`docs/marketing/PLAN.md:95`, `:341`), which is hidden; a `/chain-break` page exists (`apps/web/app/chain-break`).
- PLAN §5 Stream 4 says "~30 posts in 90 days … 2 SEO posts/week" (`:220-223`); §5a says "one guide a week, not two" (`:231-233`).
- PLAN §6 assigns work to Marketer, Liaison and Counsel (`:272-296`); those were Paperclip roles and are now crons or nobody (see Q7).
- AVM target "≤ [8%]" (`docs/DECISION-STACK.md:95`) versus the only measurements: hold-out 15.6% → 12.3% (`docs/AVM-BACKTEST.md:99-101`) and a research estimate of 10–14% (`docs/research/scout-appraisal-review-2026-09.md:28`).
- Scouting roadmap (8 May) targets "50+ real leads / week" and "10–20 score ≥ 70 / week" from Gazette + PropertyData (`docs/scouting-roadmap.md:111-116`); the Dec reading found all stored leads came from PropertyData listings (PR #198).
- Running-cost table (~£68 a month, `docs/HANDOVER.md:197-208`) predates OpenRouter, OpenAI transcription, Google Workspace, paid media and a possible freelancer.
- LEARNINGS itself has entries overtaken by later ones (e.g. "`packages/property-data` has zero tests", "`ANTHROPIC_API_KEY` is not set"); the LLM review notes "That entry is stale". — `docs/LEARNINGS.md:330`, `:394-396`; `docs/LLM-LEVERAGE-REVIEW.md:151-152`

### Inferences
- The pattern across seven incidents is the same: an automated step fails quietly, a "healthy" signal masks it, and the founder finds out weeks later by accident. For a two-person firm this is a business risk, not only a software one: a month of ad traffic hitting 404 stand-in pages, three weeks of no marketing drafts, an unknown number of days with the main lead source dark.
- There is no single current statement of strategy. CLAUDE.md is the most current operating document but it is written for AI coding sessions, not for the founders or an outside party (lender, investor, freelancer). The repo's own rule "never brief anyone from a doc alone" exists because of this.
- Many of the "next priorities" in the April docs that remain undone are relationship or decision tasks (3 friendly agents, first investor, resale workflow, compliance opinion, funding line). Code tasks got done; founder-side tasks are where things stick.

### Gaps
- No doc states the founders' current top three priorities for Q1 2027.
- The standing hazards in LEARNINGS (`:363-403`) are not marked fixed or open; some were fixed by later PRs (e.g. #145 "fix two PropertyData calls that always failed"), but the list was not reconciled.

---

## 4. What does the last three months of git history show effort going into, and is it aligned with the business bottleneck?

### Takeaway
About 90 feature PRs merged between 7 Sep and 5 Dec 2026, nearly all written by Claude Code sessions. September and October went mostly on valuation accuracy, data plumbing and LLM routing; October and November added a ChatGPT/Claude plugin, ad tracking and site copy; only from late November did effort move to handling real enquiries (email, booking, Meta leads, one pipeline). The repo's own diagnosis is that the bottleneck is founder decision and response time, and the only outcome numbers show very few deals, so most of the period's effort was upstream of the constraint.

### Cited Findings
- Commit counts in the local (shallow) clone: 11 in the second half of October, 33 in November, 6 in early December; latest `d53a512` on 5 Dec. — `git log` (50 commits, oldest 18 Oct 2026)
- PR themes, 7 Sep to 5 Dec (my grouping of the PR list; counts approximate, dependabot excluded):
  - **Valuation / AVM / data identity (~13):** #113 size pillar, #114 AVM backtest, #121 evidence gate, #135–#139 UPRNs, #142 own-EPC floor area, #144, #146, #148 second-check flag, #151 size-led blend.
  - **Enquiry handling, comms and pipeline (~14, almost all after 22 Nov):** #134 one mailbox, #145 instant form reply, #149, #155 Google Workspace, #159 deal email log, #160 inbox and replies, #166, #167 Meta leads, #169, #187 call booking, #200 one pipeline, #201, #202 (open draft).
  - **Site copy, guides, SEO (~16):** #105, #106, #110, #117, #119, #128, #129, #143, #156–#158, #164, #172, #173, #182.
  - **Plugin / AI-assistant channel (~9):** #122, #123, #174, #176, #177, #178, #181, #183, #199.
  - **Ad tracking, consent, analytics, lead source (~8):** #124, #127, #147, #150, #168, #170, #186 (open draft), #185 (research, open draft).
  - **Scout (~7):** #103, #104, #116, #140, #152, #163, #198.
  - **LLM routing and reliability (~6):** #111, #112, #115, #125, #131, #184 (open draft).
  - **PropertyData / provider plumbing (~5):** #118, #126, #137, #165.
  - **Investors / capital (2):** #130 investor packs, #175 capital pack (open draft).
  - **Compliance and legal copy (4):** #132 hide agent side, #153 (open draft), #179, #180.
  - **Research reports (4):** #108 (closed), #162, #185, part of #198.
  — source: `gh api repos/samirving94/bellwood-lane-ventures/pulls?state=all&per_page=100`
- Stated bottleneck: "Generation is not the bottleneck. Decision throughput is." / "The response loop, not the pipeline, is where leads die." — `docs/LLM-LEVERAGE-REVIEW.md:84-86`, `:177`
- "24 founder actions pending, 0 resolved in 7 days". — `docs/LEARNINGS.md:400-403`
- A "Clear all (keep blogs)" button was added to Today on 22 Nov. — PR #154; `apps/app/lib/whats-new.ts:367-370`
- Scout outcome at 3 Dec: 262 leads, 24 rated, 2 deals. — PR #198 body
- The plugin review's own verdict: four public tools, four Pro tools and a sign-in server were built "before one real person used any of it"; "Check the roadmap before building for a segment." — `docs/mcp/08-review-2026-11.md:24-30`
- Open draft PRs that touch live business risk and are not merged: #153 offer letter wording (17 Nov), #186 stop own visits counting (29 Nov), #185 ad-spend research (29 Nov), #175 capital pack (28 Nov), #202 pipeline numbers (5 Dec). Ten dependabot PRs opened 1 Dec are also open. — PR list

### Inferences
- **Alignment is partial and late.** If the constraint is (a) enough real seller enquiries and (b) fast, good founder response to them, then the well-aligned work is the Nov–Dec block (Meta leads, lead source, instant reply, booking, email log, one pipeline, timers). The Sep–Oct block (AVM refinements, UPRNs, LLM bake-offs, plugin Pro) improved things the business could not yet test against outcomes.
- AVM work is defensible (a wrong number on a binding offer is the largest single-deal risk, per the SW16 incident in CLAUDE.md), but the engine has been changed twice during a declared freeze while the backtest has no reading yet. Accuracy effort is running ahead of the evidence that accuracy is what is losing deals. The lost-reason list (`apps/app/lib/pipeline-stages.ts:41-51`: "Wants more money", "No reply", "Went with an agent"…) will be the first data on that.
- Build is cheap and fast (one founder request can produce a multi-feature PR in a day, e.g. PR #202 "build all six items"); the founder's time to test, migrate, configure and use each feature is not. Several features wait on a founder step (run `pnpm migrate:add-only`, create a Vercel project, label 100 listings, press the internal-traffic button). The queue of founder steps is itself a bottleneck the repo creates.
- Clearing the action queue with one button suggests the Action Centre was generating more cards than the founders could read, which fits the "alerts that pile up unread are the same as no alerts" note (`docs/LEARNINGS.md:402`).

### Gaps
- Commit history before 18 Oct is not in the local clone; September is known only from PR titles and bodies.
- No time-tracking or founder-hours data exists, so "founder time" as the constraint rests on the docs' own statements, not measurement.

---

## 5. What is measured today about business outcomes, and what key numbers have no measurement?

### Takeaway
Measurement of the machines is now decent (AVM backtest, scout score freeze, LLM usage, provider health). Measurement of the business is new and thin: enquiry source has been stored only since late November, the funnel "Numbers" tab is an unmerged draft, the team's own test visits pollute the analytics, and ad spend is not in the system at all, so cost per lead and cost per deal cannot be computed. No doc records an outcome number for viewings, offers, acceptances, completions or profit.

### Cited Findings
**Measured or instrumented**
- AVM backtest: every appraisal frozen; monthly match to the first later Land Registry sale; reports median error, bias, PE10/PE20, range coverage by segment. Honesty thresholds: under 30 matched sales no verdict; under 200 directional; about 100 per segment. "The first matches land a few months after the first snapshots." — `docs/AVM-BACKTEST.md:10-74`
- AVM hold-out: 209 real May–Jul 2026 sales, median error 15.6% → 12.3% with the size-led blend. It "does not call production" (no PropertyData comps, no bedroom filter). — `docs/AVM-BACKTEST.md:95-116`
- Floor-area fix evidence: of 65 leads with a UPRN, 3 were sized from a neighbour's certificate and 17 not at all; correcting moved 7 of 19 valuations by over 5%. — `CLAUDE.md` (AVM override, 18 Oct 2026)
- Scout: one frozen score row per lead per run; quote-verification counter (measured, not acted on); a founder-labelled test set; `scripts/scout-numbers.mts` prints leads per source, leads without a house number, company leads on a registered office, rated and converted leads, model in use. — PR #198 body; `scripts/scout-numbers.mts:1-45`; `packages/scouting/evals/README.md:7-8`
- Scout readings: 109 of 196 leads had no house number in October; 82% of 262 on 3 Dec; 24 ratings (21 at 1–2 stars); 2 deals. — `reports/Scout upgrades from new LLM tooling.md:89`; PR #198 body
- Enquiry source: every form saves which advert, search or site brought the person, with or without cookie consent; "Quotes → 'Where enquiries came from' shows enquiries, accepted offers and deals per source." — `docs/marketing/PLAN.md:168-172`
- Ad-platform conversions are consent-gated, so they under-count: "judge CPA on enquiries in the dashboard, not ad-platform numbers alone." — `docs/marketing/PLAN.md:157-162`
- Pipeline: speed-to-lead timer per card (green first hour, amber to 24 hours, red after), next-step dates, one-tap lost reasons. — `apps/app/lib/pipeline-stages.ts:17-24`, `:41-51`, `:59-68`
- PostHog on the public site: cookieless, no IP, offer-form funnel events. — PR #127 title; PR #186 body
- LLM cost and latency per feature (`LlmCallLog`, usage page); PropertyData credit log; cron heartbeats and watchdog; provider-key health check. — `docs/LLM-LEVERAGE-REVIEW.md:28-29`; `docs/setup/propertydata.md:126-127`; PR #137 title
- Plugin: tool name, outcome and time only; "No analytics for plugin owners yet" from OpenAI. — `docs/mcp/08-review-2026-11.md:45`, `:76`
- Investor packs: sent, views and interest count per pack. — PR #130 body

**Known to be broken, polluted or pending**
- The weekly review "filtered on event names nothing writes, so it read zero every week" until 4 Dec. — PR #198 body
- Own visits count as customers: "One desktop opened `/sell` 48 times in two weeks. Most 'form sent' events came from the same few desktops." The fix is an open draft. — PR #186 body
- The funnel "Numbers" tab (new sellers by source, reached within 24 hours, time to first contact, calls, viewings, offers, lost reasons) is in an open draft PR. — PR #202 body
- Recommended but not built: "spend data, cost per lead, alerts, and qualified-lead feedback to Google and Meta". — PR #185 body
- "No outcome loop. The score learns from your stars. Nothing ties it to contact, viewing, offer or sale." — `reports/Scout upgrades from new LLM tooling.md:119`
- "Tracking verified end to end (UTM → form → deal)" was a pre-launch step; naming the advert still "needs UTM tags on the ad's link". — `docs/OCTOBER-LAUNCH.md:107-108`; `docs/marketing/PLAN.md:171-172`
- The plan's eight funnel numbers and the "2-minute Sunday read" depend on a Marketer digest. — `docs/marketing/PLAN.md:384-403`
- The quarterly public completion-rate page (`/live`, "published per our promise") is on the to-build list. — `docs/marketing/PLAN.md:310`, `:376`
- AVM confidence ranges are fixed policy bands "mislabelled" as 80% intervals until coverage is measured. — `docs/research/scout-appraisal-review-2026-09.md:157`

### Inferences
- **Numbers with no measurement that I could find:** ad spend and cost per enquiry by channel; cost per completed deal; enquiry → call → viewing → offer → acceptance → completion rates; share of enquiries answered inside the promised 24 hours; viewing-to-offer time against the "two working days" promise; offer price as a share of AVM and of eventual resale; realised profit, refurb cost versus band, holding time and finance cost per deal; founder hours per lead or per deal; seller satisfaction or reviews; guide traffic and guide-assisted enquiries; Keyhole pilot results; PropertyData credits per useful lead.
- The business makes two time-bound public promises (24-hour response; written offer within two working days of viewing) and, on the docs, measures neither yet. PR #202 would start measuring the first.
- The AVM backtest judges homes Kept did **not** buy against open-market sales. It says nothing about whether Kept's offers are accepted or profitable. The resale-based test (`scripts/avm-backtest.mts`, `docs/AVM-BACKTEST.md:28-31`) needs completed deals, which appear to be very few.
- With about 2 deals from the scout and no stated count from enquiries, every conversion figure in the plan (30%, 80%, 50%) is a hope, not a baseline.

### Gaps
- No backtest reading (matched-sale count or median error) is recorded in any doc. The cron has run on the 28th of each month since September at the earliest; results live in the database.
- Totals of enquiries, calls booked, viewings, offers, acceptances and completions were not available without querying the database, which was out of scope.

---

## 6. What running costs and vendor dependencies exist, and which are a concentration risk?

### Takeaway
Written fixed costs are tiny (about £68 a month in April 2026) but that table is stale and leaves out paid media, the LLM bill, Google Workspace and any freelancer. The real exposures are concentration, not spend: one paid data vendor (PropertyData) supplies every stored scout lead and much of the valuation input; one LLM gateway; one live database shared by every code branch; one mailbox and one founder's calendar.

### Cited Findings
- April 2026 cost table: Vercel Pro about £20, Neon free tier, Resend free tier, PropertyData £48 (5k credits), Clerk free tier; total about £68 a month; "Negligible until we have volume." — `docs/HANDOVER.md:197-208`
- PropertyData budget: 5,000 credits a month; estimate table shows about 3,650 headroom; move to 15k (£96) "only when deal volume exceeds 60/month". — `docs/setup/propertydata.md:194-206`
- Credit estimates were overstated by about double; most endpoints cost 1 credit; `/george` is 10. — `docs/LEARNINGS.md:101-106`
- Licence: responses may be held as current for 60 days only; six endpoints had cached for 90 (a breach, fixed). External display of PropertyData output "likely" not covered by the licence. — `docs/LEARNINGS.md:90-98`; `docs/proposals/prime-2m-plus-keyhole-flip.md:119`
- Rate limit 4 calls per 10 seconds on the entry plan. — `docs/setup/propertydata.md:128-130`
- Scouting was unscheduled to control PropertyData spend; prime seeds cost about 40% more credits per seed; a paid listing lookup for street-only leads costs 10 credits each, capped at 25 a run. — CLAUDE.md; `docs/proposals/prime-2m-plus-keyhole-flip.md:29-31`; `reports/Scout upgrades from new LLM tooling.md:334`
- "PropertyData is the only source of listing distress … It is also the spend." All 262 stored leads on 3 Dec came from PropertyData listing lists. — `docs/LLM-LEVERAGE-REVIEW.md:147-149`; PR #198 body
- Tenure and lease length have no data source (a per-property title chain costs 3+ credits and returned no lease lengths). — `docs/LEARNINGS.md:132-139`
- LLM: OpenRouter is the only route since 3 Oct 2026 ("One bill, any model"). "At V4 Flash prices the full daily listing read costs pennies … Fifty deep appraisals a day on GLM 5.2 costs under a pound a day. Cost is no longer the lever; the sources are." — CLAUDE.md § Tech stack; `docs/LLM-ROUTING.md:131-134`
- LLM single-point failures already seen: empty Anthropic balance (four features down for days); a malformed prompt shape (three weeks of no marketer output). — `docs/LEARNINGS.md:44-80`, `:202-234`
- `OPENAI_API_KEY` is needed on the dashboard for voice-note transcription. — `CONTEXT-HANDOVER.md:74-78`
- Paid media plan £1,000 a month; "a good freelancer's fee will rival the spend". — `docs/marketing/PLAN.md:180`; `docs/OCTOBER-LAUNCH.md:102-104`
- Optional or deferred spend: EIG £30 a month (about £360 a year; elsewhere "~£525/yr (directional)"); commercial probate APIs £400–£800 a month. — `docs/proposals/eig-subscription.md:54-56`; `docs/SOURCING-PLAYBOOK.md:34`; `docs/scouting-roadmap.md:95`
- Database: "Every branch pushes to the same live Neon database"; a schema push from one branch can drop another branch's tables; three near-misses on 26–28 Nov. — CLAUDE.md § Database
- Hosting: Vercel, four projects named in docs (app, api, web, and `kept-plugin` not yet created on 28 Nov). "Next.js 15 is near the end of its support"; 30 advisories (3 critical) were patched on 28 Nov. A Windows-built Prisma client replayed from the shared cache took all three production deploys down on 22 Aug. — `docs/mcp/08-review-2026-11.md:8`, `:89-93`; CLAUDE.md § Database gotcha
- Other dependencies named in docs: Clerk (auth), Resend (email), Google Workspace (Gmail drafts, Calendar, Drive, email log), Meta (instant forms, Pixel), Google Ads / GTM / GA, PostHog, Companies House (API and stream), The Gazette, HM Land Registry, EPC register, postcodes.io, Reddit API (guide research), Calendly (optional). — CLAUDE.md packages table; `apps/web/app/legal/privacy/page.tsx:259-307`; `CONTEXT-HANDOVER.md:69`
- People: one live mailbox, `sam@wearekept.co.uk`; seller call bookings land in Ant's Google calendar. — `docs/brand/KEPT.md:158-160`; `apps/app/lib/whats-new.ts:139-141`

### Inferences
- **PropertyData is the main concentration risk.** It is the scout's only productive source, a comps source for the AVM's radius path, the UPRN source since OS Places was retired, and the listing lookup. A price change, licence change, schema change or outage hits sourcing and valuation together. The AVM has free Land Registry fallbacks; the scout has no fallback that produces leads.
- **OpenRouter** is a single gateway for every AI feature (appraisal cross-check, listing read, guides, drafts, email digest). The fallback chain is between models inside OpenRouter, not between providers, now that Anthropic direct is unfunded.
- **Platform risk on paid inbound:** enquiries now depend on Meta and Google ad accounts. Distress and property categories carry ad-policy sensitivity; an account restriction would stop the one live channel. This is my inference; no doc discusses it.
- **Key-person risk:** one mailbox, one calendar, and several operational steps (migrations, env vars, scout runs) that only Sam performs from a terminal. Engineering itself depends on AI coding sessions with documented sandbox limits ("gov.uk and OpenAI's docs are blocked from this sandbox", `docs/mcp/08-review-2026-11.md:37-39`), which is how wrong facts reached the plugin.
- True monthly cash cost is probably dominated by paid media (£1,000 plan) and any freelancer, not software. Software is likely under £150 a month. Neither is recorded.

### Gaps
- No current cost table. Actual OpenRouter spend, PropertyData credits used per month, Google Workspace cost, Vercel plan and overages, and actual ad spend are not in the repo.
- Whether Neon, Clerk and Resend are still on free tiers (and their limits at volume) is not recorded.

---

## 7. What compliance and legal obligations are noted, and which are done versus open?

### Takeaway
The docs name the right obligations (redress scheme, HMRC AML supervision, ICO, consumer-protection rules on claims, PECR/TPS for outreach) and the code enforces good rails (nothing vendor-facing auto-sends; cookie consent; no figure on screen). But several items are open or unverified: Kept is not registered with the ICO; no lawyer has reviewed the offer letter; the compliance opinion commissioned in August has no recorded outcome; "Counsel" is not a person; and the site still asserts PRS membership and HMRC AML registration with no evidence in the repo, one month after an identical-style ICO claim was found to be untrue.

### Cited Findings
**Obligations the docs name**
- "sourcers count as estate agents (Estate Agents Act 1979); must join TPO or PRS. Criminal offence to skip." HMRC AML registration, ICO registration, CDD on buyers. Outreach: screen calls against TPS/CTPS; skip-tracing needs a documented legitimate-interest basis; PECR penalties rising (DUAA 2025). — `docs/SOURCING-PLAYBOOK.md:51-62`
- Vendor-side marketing guardrails: CPR 2008, NTSELAT material information, ICO/UK GDPR, ASA/CAP substantiation, no false urgency, distress ads must signpost StepChange and Citizens Advice; agent side: PECR opt-out; anonymisation rules; 30-day delay on identifiable posts. — `docs/marketing/PLAN.md:407-442`
- Agents must disclose referral fees in writing (TPO/NTSELAT); DMCC Act lets the CMA fine directly. — `docs/research/agent-evidence-reality-check-2026-04.md:38-42`
- Executors' personal liability for under-selling; RICS referral fees must be disclosed in writing. — `docs/research/executor-duty-keyhole-pivot-2026-08.md:11-22`
- Receivership purchases: the receiver's appointment must be validated; tax levers "NOT advice — confirm per deal with the accountant". — `docs/architecture/sourcing-channels.md:39-62`

**Done (per docs and code)**
- Vendor emails always held for founder review; "it is a compliance rail, not just a safety one". — `docs/SOURCING-PLAYBOOK.md:61-62`; CLAUDE.md safety rails
- Privacy notice exists (v1.8, 29 Nov 2026), names processors (Vercel, Neon, Resend, Clerk, Google, Meta, OpenRouter), seven-year retention for AML and tax, ICO complaint route, 72-hour breach line. It was missing until Aug 2026 while the site claimed ICO registration. — `apps/web/app/legal/privacy/page.tsx:16-29`, `:259-307`, `:340-367`, `:461-487`; `docs/UX-REVIEW-2026-08.md:61-67`
- Cookie consent gates GA, GTM, Google Ads and Meta; PostHog runs cookieless with no IP. — `docs/marketing/PLAN.md:157-167`; `apps/web/app/legal/privacy/page.tsx:43-46`
- FCA status page: "We are not authorised or regulated by the FCA"; copy rule never to say "advice". — `apps/web/app/legal/fca-disclosure/page.tsx:40-50`; `docs/brand/KEPT.md:150`
- Email log stores only deal mail and never guesses a deal ("a seller's email on the wrong deal is a privacy problem"). — CLAUDE.md conventions
- Scout score snapshots hold no names, contact details or listing text. — CLAUDE.md; PR #198 body
- PropertyData 60-day caching breach fixed; API key moved out of URLs. — `docs/LEARNINGS.md:90-113`
- Unofficial WhatsApp client removed. — CLAUDE.md § Services
- No indicative offers; no generated figure on screen. — CLAUDE.md conventions
- Statute citation removed from the offer PDF footer in the draft alignment PR. — PR #153 body (not merged)

**Claimed on the live site (evidence not in repo)**
- "We are members of the Property Redress Scheme (PRS) … voluntarily follow The Property Ombudsman code … HMRC-registered for AML supervision"; "Every transaction includes Customer Due Diligence on the seller"; a written CDD "compliance receipt" for referring agents. — `apps/web/app/legal/fca-disclosure/page.tsx:76-83`, `:94-109`; `apps/web/lib/situation-content.ts:62`

**Open**
- **ICO:** "Kept is not registered with the ICO (founder, 29 Nov). … Paying the ICO's data protection fee is a separate legal duty for most UK businesses that hold personal data." Every "ICO registered" claim was removed from site and emails on 29 Nov. — `docs/mcp/06-go-live.md:197`; `docs/brand/KEPT.md:151-153`; PR #180 title
- **Compliance opinion** (SRA/RICS referral rules, executor-duty claims, FCA perimeter): "Blocks Phase 2 referral fees and any legal claim in copy"; assigned to Ant on 30 Aug; "No compliance opinion yet" on 29 Nov. — `docs/OCTOBER-LAUNCH.md:61-64`; `apps/app/lib/launch-checklist.ts:236-246`; `docs/mcp/06-go-live.md:198`
- **Offer letter:** "Not reviewed by a lawyer"; 14-day hold in the letter versus "a week" on the site; draft since 17 Nov. — PR #153 body
- **Capital partner pack:** needs legal review (collective investment scheme, financial promotion). — PR #175 body
- **Distress copy:** "don't run paid here until Counsel has reviewed every word"; the quarterly distress-page compliance audit is "manual (no cron yet)". — `docs/marketing/PLAN.md:117-118`, `:286`
- **Statute references inconsistent** ("DMCC Act 2025" versus 2024); "One for Counsel to confirm". — `docs/UX-REVIEW-2026-08.md:140-143`
- **Ownership data:** PropertyData `/title` exposes owner name and company number, "personal data, we are the controller"; not wired, "needs a founder call". — `docs/LEARNINGS.md:132-139`
- **Plugin Pro sign-in server:** "no outside security review". — `docs/mcp/06-go-live.md:200`
- **SDLT structure** in writing from the accountant before the first large purchase. — `apps/app/lib/launch-checklist.ts:247-257`

### Inferences
- **The PRS and HMRC AML statements should be verified now.** The ICO line sat on the site for months and was false. The PRS and HMRC lines are the same kind of unreferenced trust claim (no membership or registration number in the repo). If either is not in place, it is both a misleading commercial practice and, for redress and AML, a possible offence on the docs' own reading (`docs/SOURCING-PLAYBOOK.md:53-56`). This is an inference from absence of evidence, not a finding that the claims are false.
- **"Counsel reviews every piece" is a control with no owner.** Counsel was a Paperclip agent role; Paperclip is retired; guides are now checked by an automated "compliance audit" step and published by a founder (`docs/marketing/PLAN.md:252-258`). No solicitor or compliance adviser is named anywhere.
- **Scout data and privacy:** the privacy notice reads as written for people who enquire (and agents). A text search found no section telling people whose details Kept collects from public notices (probate notices naming the deceased and executors' solicitors; company charge and insolvency data; listing data) what is done with it, and no legitimate-interests assessment or DPIA document in `docs/`. Any direct approach to an executor or owner sourced this way would need that groundwork (UK GDPR Art. 14 notice; PECR/TPS for calls). Checked by grep only; a full read of the notice may show more.
- **Consumer-protection framing is dated.** The plan cites the 2008 unfair trading regulations; the UX review already notes the DMCC Act 2024 superseded them in 2025. The promise-heavy offer (binding for a week, three renegotiation exceptions, "no fees") is exactly the kind of claim that regime polices, so the unmerged offer-letter alignment is a live exposure, not housekeeping.
- No doc mentions the National Association of Property Buyers or a quick-sale code of practice (search for "NAPB" returned nothing). Membership is voluntary, but competitors use it as a trust mark; its absence from the docs suggests it has not been considered.

### Gaps
- No registration numbers, certificates, policy documents (AML policy, CDD procedure, complaints procedure, data-retention schedule, LIA/DPIA) are in the repo. They may exist elsewhere.
- Whether the compliance opinion was instructed or received is not recorded.
- Whether professional indemnity or other insurance is held is not mentioned anywhere.

---

## 8. What does `apps/app/lib/whats-new.ts` show as recently shipped, and what does it imply the founders use daily?

### Takeaway
The in-app release notes show the product's centre of gravity moving from the scout and the valuation engine (July to October) to handling real seller enquiries (late November to December): one pipeline board, call/WhatsApp/email buttons, booking into Ant's calendar, Meta lead alerts, and an email log. The daily tools are now the Pipeline, Today/Actions, the Enquiry log and Gmail; the scout is an occasional, founder-triggered tool.

### Cited Findings
- Newest entries (date, title):
  - 5 Dec: "One pipeline for every seller". Every enquiry lands at New; Leads renamed Scout; source on every card; speed-to-lead timer; Call, WhatsApp, Email buttons ("Nothing sends until you press Send"); next step and date; a new Meta lead emails the founder; Quotes becomes the Enquiry log. — `apps/app/lib/whats-new.ts:28-74`
  - 3 Dec: "The scout got a tune-up" (modernisation check now reads the listing; weekly review was reading zero; 3 core sources not 4; quote check; test set; score freeze; no double-paying; five numbers). — `:75-117`
  - 1 Dec: "Sellers can book a call themselves" (Google appointment schedule; bookings land in Ant's calendar). — `:118-144`
  - 27–28 Nov: more Kept mailboxes feed the email log; "See which advert brought each enquiry"; "Facebook and Instagram leads land in Quotes". — `:145-211`
  - 22–23 Nov: deal email log; Google Workspace connection; inbox with replies; guide editor; "Clear the decks in one click". — `:239-370`
  - 15 Nov: AVM second-check flag; size-led AVM; leads newest first. — `:390-445`
  - Oct: ad tracking across the journey; AVM accuracy by size source; provider health check; own-certificate floor area; pin the home on street-only leads; investor packs; site analytics; guides pipeline; AVM evidence gate; "Kept now lives inside ChatGPT (dark launch)". — `:456-777`
  - Sep: batch-row signals, marketer voice, AVM backtest, scout reads listings, founder desk, OpenRouter-first, £/sqft, two new `/sell` doors. — `:801-1140`
  - Aug: October launch board; £2M+ trial and Keyhole; scout on demand; Companies House stream; prime thesis; receiverships and Allsop; two-track prime and blocks; field network, legal and works; seller page "shows its maths". — `:1181-1503`
  - Jul: Kept rebrand live (30 Jul); scout picks the best; voice notes. — `:1542-1649`
- Pipeline stages in plain names: New, Talking, Viewing, Offer sent, Agreed, Exchanged; closed: Completed, Lost, Withdrawn. Lost reasons: No reply, Wants more money, Went with an agent, Sold elsewhere, Not our area, Not suitable, Changed mind, Spam or test, Duplicate. — `apps/app/lib/pipeline-stages.ts:17-51`
- Before 5 Dec, "Quotes and Pipeline were two lists of the same people", and an enquiry only reached the pipeline after "Seller said yes". — `apps/app/lib/whats-new.ts:33-39`; CLAUDE.md ("One pipeline")
- Dashboard sections that exist: actions, admin, appraisals, auctions, batch, book, contacts, deals, documents, guide, inbox, intake, investors, launch, leads, marketing, network, outreach, partners, pipeline, quotes, research, settings, strategy. — `ls apps/app/app/(authenticated)`
- The batch spreadsheet tool is called "the founder's cockpit" for a bi-weekly pipeline sheet. — `docs/DECISION-STACK.md:110-115`
- The sourcing playbook describes deals "the founder (and Anthony) source by hand". — `docs/SOURCING-PLAYBOOK.md:3-4`

### Inferences
- **Daily use, as implied:** Pipeline board and Today ("Do now"), the Enquiry log, Gmail (drafts and the email log), Ant's Google Calendar for seller calls, WhatsApp on the founder's own phone, and the Meta lead alert email. **Weekly or occasional:** Scout ("Run scout now"), Marketing → Guides approval, the batch upload, AVM accuracy page. **Probably rarely used:** auctions, network, partners, investors, strategy, research, launch (many sections for two people).
- **Division of labour, as implied:** Ant takes seller calls (bookings go to his calendar) and holds the open business decisions (compliance, SDLT, bridging); Sam runs the product, the scout, migrations and ads. If so, Ant's capacity for calls and viewings is the hard limit on deals in progress, and nothing in the docs measures it.
- Until 5 Dec the tooling treated an enquiry as a "quote" outside the pipeline until the seller said yes. That means the front of the funnel (new enquiry → first contact → call → viewing), where the repo says leads die, had no stage tracking for the first two months of paid traffic. Any drop-off there before December is unrecoverable as data.
- The WhatsApp button, speed timer and Meta alert all point to **speed of first human contact** as the lever the founders now care about. That fits the public 24-hour promise, and it is the first place I would look for lost deals. The lost-reason "Wants more money" will show how much of the loss is price rather than speed.
- The dashboard has grown to 20+ sections, each announced with a celebratory popup. For a dyslexic founder with limited time, breadth of tooling is itself a cost. The "one pipeline" merge is the first consolidation I can see; more would likely help.

### Gaps
- The file shows what shipped, not what is used. No usage analytics for the dashboard are referenced anywhere.
- Whether the founders completed the manual steps several entries require (e.g. `pnpm migrate:add-only`, booking link set-up, labelling 100 listings) is not recorded.
