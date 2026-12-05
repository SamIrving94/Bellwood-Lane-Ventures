# What Kept has already built that an AI ad-management setup could use

_Read from `origin/master` at commit 420b786 (2026-11-29). All sources are repo paths on `origin/master`. Nothing was changed. "Source" links are repo paths, not URLs._

## 1. Tracking: consent-gated tags, `generate_lead`, hashed matching

### Takeaway
The site already sends a clean conversion (`generate_lead`, plus Meta's standard `Lead`) with hashed contact details to Google (enhanced conversions) and Meta (advanced matching). It fires only after the visitor accepts **advertising** cookies, so platform counts under-count by design. The Google Ads conversion tags and the Meta Pixel live **inside the GTM container**, not in code.

### Cited Findings
- Two consent categories (analytics, advertising), asked separately for UK PECR. Nothing loads before consent: scripts are injected only once a category is granted, not loaded-then-disabled and not Consent Mode "advanced" cookieless pings. Consent key is `kept-cookie-consent-v3` (v2 added advertising, v3 added hashed matching) — [apps/web/components/cookie-consent.tsx](apps/web/components/cookie-consent.tsx)
- GTM is treated as an **advertising** tag (it carries the Meta Pixel), so it loads only on advertising consent. Once loaded, GTM's Meta tag calls `fbq('consent','grant')` itself and undoes a revoke (tested 22 Oct 2026), so GTM pages are reloaded around private paths — [apps/web/components/cookie-consent.tsx](apps/web/components/cookie-consent.tsx)
- Live setup (checked 26 Nov 2026): GA and the GTM container ID are set in code (`apps/web/lib/consent-tags.ts`); Google Ads conversion tags and Meta Pixel run inside GTM; `NEXT_PUBLIC_GOOGLE_ADS_ID` and `NEXT_PUBLIC_META_PIXEL_ID` are deliberately **unset** to avoid double counting — [docs/marketing/PLAN.md §4.2](docs/marketing/PLAN.md); [docs/marketing/TRACKING-EVENTS.md](docs/marketing/TRACKING-EVENTS.md)
- Funnel events: `sell_form_started/step/submitted/failed`, `situation_form_started/step/submitted/failed`, `instant_offer_*`, and **`generate_lead`** ("Any form sent successfully. This is the conversion.", param `form`). Each goes to GTM dataLayer, GA gtag, and Meta `fbq('trackCustom', …)`. On `generate_lead` Meta also gets standard `Lead` — [docs/marketing/TRACKING-EVENTS.md](docs/marketing/TRACKING-EVENTS.md)
- Event params never include name, email, phone or street; `outward_code` is district only (e.g. SW16) — [docs/marketing/TRACKING-EVENTS.md](docs/marketing/TRACKING-EVENTS.md)
- Matching: Google gets `gtag('set','user_data',…)` with SHA-256 hashed email, phone, name, plus postcode and country in clear; same object on the `generate_lead` dataLayer event as `user_data`. Meta pixel re-initialised with hashed `em, ph, fn, ln, country` before `Lead`; also on dataLayer as `meta_user_data`. Hashing happens in the browser (`crypto.subtle.digest`) — [docs/marketing/TRACKING-EVENTS.md](docs/marketing/TRACKING-EVENTS.md); [apps/web/components/cookie-consent.tsx](apps/web/components/cookie-consent.tsx) (`sha256`, `sha256_email_address`)
- Account settings the doc asks to switch on: Google Ads Enhanced conversions; Meta Automatic advanced matching (allowed by privacy notice v1.5) — [docs/marketing/TRACKING-EVENTS.md](docs/marketing/TRACKING-EVENTS.md)
- Private pages (offer letter, deal timeline, viewing booking, save-the-sale) never send their own URL; tags see stand-ins `/journey/offer-letter`, `/journey/deal-timeline`, `/journey/viewing-booking`, `/journey/save-the-sale`, usable in audience rules. The stand-ins 404'd on the live site from 24 Oct to 27 Nov 2026 due to a client/server import bug, now fixed — [apps/web/lib/journey-stand-ins.ts](apps/web/lib/journey-stand-ins.ts)
- Rule: any new kind of tool in GTM must be added to the privacy notice (`apps/web/app/legal/privacy/page.tsx`) before it goes live — [docs/marketing/TRACKING-EVENTS.md](docs/marketing/TRACKING-EVENTS.md)

### Inferences
- The `/journey/offer-letter` and `/journey/deal-timeline` stand-ins are already "down-funnel" page signals; an AI agent could build audiences or secondary conversions from them without new code.
- Because the conversion only fires with advertising consent, any AI bidding agent that reads platform conversion numbers will see a partial picture. The repo's own docs already say to judge CPA on the dashboard, not the platforms.

### Gaps
- Could not see the GTM container contents (which conversion actions exist, values set) — it is configured outside the repo.
- No consent-rate figure in the repo, so the size of the under-count is unknown.

## 2. Lead-source record, click IDs, and any ad-platform API code

### Takeaway
Every site enquiry stores a `QuoteRequestSource` row (channel, UTMs, click-ID **kind**, Google campaign id, landing path, referrer host) without cookies or consent. **The gclid/fbclid value is deliberately NOT stored**, so Google/Meta offline conversion upload by click ID is impossible today. There is **no Google Ads API and no Meta Conversions API code**. The only ad-platform API code is a Meta Graph **lead-retrieval** integration for instant forms (27 Nov 2026).

### Cited Findings
- `packages/analytics/lead-source.ts` was built in Nov 2026 because "the Google and Meta ads went live and the dashboard could not say which platform, let alone which advert, produced an enquiry" — [packages/analytics/lead-source.ts](packages/analytics/lead-source.ts)
- Click markers read: `gclid, gbraid, wbraid, msclkid, ttclid, fbclid`. Stored as `clickIdKind` only: "Never kept: the click id's value (it identifies one person's click to the ad platform; we keep only which kind was there)" — [packages/analytics/lead-source.ts](packages/analytics/lead-source.ts)
- Schema `QuoteRequestSource`: `channel, utmSource, utmMedium, utmCampaign, utmContent, utmTerm, clickIdKind ("never its value"), adCampaignId (Google gad_campaignid), landingPath, referrerHost`, one-to-one with `QuoteRequest` — [packages/database/prisma/schema.prisma](packages/database/prisma/schema.prisma)
- 14 channels: `google_ads, meta_ads, meta, microsoft_ads, tiktok_ads, paid_other, organic_search, ai_assistant, social, email, tagged_link, referral, direct, unknown`. `fbclid` alone is classed `meta` ("Facebook / Instagram"), not an advert, because Meta adds it to organic post clicks too — [packages/analytics/lead-source.ts](packages/analytics/lead-source.ts)
- Captured once on the first page, held **in memory only** (no cookie, no sessionStorage), so outside the cookie banner; a full reload loses it and the enquiry is saved as "Not known" — [apps/web/lib/lead-source.ts](apps/web/lib/lead-source.ts); [apps/web/components/lead-source-capture.tsx](apps/web/components/lead-source-capture.tsx)
- UTM templates for the ad manager: Meta `utm_source=meta&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_term={{adset.name}}&utm_content={{ad.name}}`; Google Final URL suffix `utm_source=google&utm_medium=cpc&utm_campaign=NAME-OF-CAMPAIGN&utm_term={keyword}` — [docs/marketing/TRACKING-EVENTS.md](docs/marketing/TRACKING-EVENTS.md)
- Dashboard "Where enquiries came from" (Quotes page, last 90 days): per channel and per advert (campaign + `utm_content`), three numbers: enquiries, accepted offers (`accepted` or `converted_to_deal`), deals (`converted_to_deal`). Plus "not recorded" count. No spend, no CPL — [apps/app/lib/lead-sources.ts](apps/app/lib/lead-sources.ts); [apps/app/lib/lead-source-queries.ts](apps/app/lib/lead-source-queries.ts); [apps/app/app/(authenticated)/quotes/page.tsx](apps/app/app/(authenticated)/quotes/page.tsx) (`SOURCE_WINDOW_DAYS = 90`)
- Meta instant-form leads: webhook `/webhooks/meta-leads` (HMAC `X-Hub-Signature-256` verified) plus `/cron/meta-leads-sync` every 30 min (7-day lookback), both idempotent on the Meta lead id. Each lead → `QuoteRequest` (`source: 'meta_instant_form'`, `status: 'draft'`), a `QuoteRequestSource` (`meta_ads`, or `meta` if `is_organic`; campaign and ad names from Meta), and a high-priority `FounderAction` with 24 h expiry. It sends nothing to the seller and does not price. Graph API `v23.0` default; it can self-register the app webhook and Page subscription in production — [apps/api/app/cron/_lib/meta-leads.ts](apps/api/app/cron/_lib/meta-leads.ts); [apps/api/app/cron/meta-leads-sync/route.ts](apps/api/app/cron/meta-leads-sync/route.ts); [docs/META-LEADS.md](docs/META-LEADS.md)
- The Meta lead id is kept in the quote notes ("Meta lead id: …") and in the FounderAction metadata (`metaLeadId`) — [apps/api/app/cron/_lib/meta-leads.ts](apps/api/app/cron/_lib/meta-leads.ts)
- Env for Meta (api app): `META_APP_ID`, `META_APP_SECRET`, `META_PAGE_ACCESS_TOKEN`, optional `META_PAGE_ID`, `META_WEBHOOK_VERIFY_TOKEN`, `META_GRAPH_VERSION`. No Google Ads env keys (developer token, customer id, OAuth) exist — [apps/api/env.ts](apps/api/env.ts)
- Repo-wide search found no `uploadClickConversions`, Google Ads API, Meta CAPI `/events`, offline conversion, or ad-spend fields (`adSpend`, `spendPence`, etc.) — git grep over origin/master (no hits)
- The Kept Facebook Page id `1435461352980315` was "read from the Meta Ads connection on 27 Nov 2026" — [apps/api/app/cron/_lib/meta-leads.ts](apps/api/app/cron/_lib/meta-leads.ts)
- Stale doc: TRACKING-EVENTS.md still says Meta Instant Form leads are "in Meta's Leads Centre, not in the dashboard", but the meta-leads integration (27 Nov) now puts them in Quotes — [docs/marketing/TRACKING-EVENTS.md](docs/marketing/TRACKING-EVENTS.md) vs [docs/META-LEADS.md](docs/META-LEADS.md)

### Inferences
- **Offline conversions, Meta:** Meta's CRM-style conversion upload can match on its own lead id; Kept already stores that id for instant-form leads, so "qualified" signals for instant forms could be sent back with no new capture. For website leads, hashed email/phone is already computed in the browser but not stored server-side; the server holds the plain email/phone on `QuoteRequest`, so hashing server-side for an upload is feasible.
- **Offline conversions, Google:** click-ID upload needs the gclid value, which is deliberately thrown away (privacy decision). Options are: change that decision (a founder/privacy call, privacy notice update), or use enhanced-conversions-for-leads style matching on hashed email/phone from `QuoteRequest`.
- `adCampaignId` (Google) and campaign/ad names (Meta instant forms, UTM) give a join key between enquiries and platform spend reports at campaign level.

### Gaps
- Whether the founders want to reverse the "never keep the click id" decision is unknown.
- Whether UTM templates have actually been applied in the live ad accounts is not visible in the repo.

## 3. Lead-quality signals in the pipeline

### Takeaway
There are clear, timestamped quality stages, but they live on two tables (`QuoteRequest.status` and `Deal.status`) with **no foreign key from Deal back to QuoteRequest**, so a completed deal cannot be traced to its ad source. The dashboard's "deals" count stops at `converted_to_deal`.

### Cited Findings
- `QuoteStatus`: `draft, processing, quoted, accepted, declined, expired, converted_to_deal` — [packages/database/prisma/schema.prisma](packages/database/prisma/schema.prisma)
- `DealStatus`: `new_lead, contacted, valuation, offer_made, under_offer, exchanged, completed, rejected, withdrawn`; `Deal.stageEnteredAt`, plus money fields `acquisitionPricePence`, `realisedProfitPence`, `exitPricePence` — [packages/database/prisma/schema.prisma](packages/database/prisma/schema.prisma)
- Quote → deal conversion creates a `Deal` (status `contacted`, source `referral` or `intake_form`) and sets the quote to `converted_to_deal`; it does not store the quote id on the deal row (a `dealActivity` row is written) — [apps/app/app/actions/quotes/update.ts](apps/app/app/actions/quotes/update.ts)
- `QuoteOffer.acceptedAt` timestamps acceptance — [packages/database/prisma/schema.prisma](packages/database/prisma/schema.prisma)
- `FounderAction` (type, priority, status, agent, metadata JSON, `dedupKey` unique, `expiresAt`) is the human-approval queue; `OutreachHold` (status `held | approved | rejected | sent`, `editedBody`, `reviewedBy`) holds every vendor email — [packages/database/prisma/schema.prisma](packages/database/prisma/schema.prisma)
- PLAN's vendor KPIs: cost per form submission <£250; form → accepted offer 30%+; accepted → completed 80%+; cost per completed deal <£1,500 (Phase 1) — [docs/marketing/PLAN.md §10](docs/marketing/PLAN.md)

### Inferences
- Candidate "qualified lead" signals to feed back to ad platforms, in rising strength: quote moved past `draft` (a person contacted them), viewing booked (`Viewing` rows / `/journey/viewing-booking`), `QuoteOffer.acceptedAt`, `converted_to_deal`, `Deal.status = exchanged/completed`.
- To report cost per completed deal by source, a `quoteRequestId` link on `Deal` (or reading it from `dealActivity`) would be needed.

### Gaps
- I did not verify whether `dealActivity` metadata carries the quote id.

## 4. Automation backbone: crons, LLM routing, logging

### Takeaway
A mature cron + LLM + approval-queue system exists. The marketer crons already **draft paid ad copy monthly** into `approve_paid_ad_copy` FounderActions; nothing reads ad performance or spend. All LLM calls go through OpenRouter via `@repo/ai/claude` and are logged.

### Cited Findings
- Cron schedules (UTC) in `apps/api/vercel.json`: marketer-daily `45 7 * * *`, marketer-weekly `30 18 * * 0`, marketer-monthly `0 8 1 * *`, meta-leads-sync `5,35 * * * *`, google-sync `10,40 * * * *`, google-daily `40 6 * * *`, sla-alerts, watchdog hourly, weekly-patterns, overnight-research, etc. — [apps/api/vercel.json](apps/api/vercel.json)
- marketer-daily: drafts Instagram posts for deals that entered `offer_made` or `completed` yesterday; anonymisation rules (postcode area only, no names); **never auto-publishes**, creates `approve_ig_post` / `approve_case_study` FounderActions — [apps/api/app/cron/marketer-daily/route.ts](apps/api/app/cron/marketer-daily/route.ts)
- marketer-weekly: 5 LinkedIn topics anchored to the week's UK property news, one `approve_linkedin_post` FounderAction; blog drafts moved to `/cron/guide-research` — [apps/api/app/cron/marketer-weekly/route.ts](apps/api/app/cron/marketer-weekly/route.ts)
- marketer-monthly: up to 15 solicitor outreach drafts, and **paid ad copy**: for segments `probate` and `chain_break`, 3 headlines (≤30 chars) + 3 bodies (≤90 chars) with `complianceNotes`, Haiku via `callClaudeForJson` (`feature: 'paid_ad_copy'`), saved as `approve_paid_ad_copy` FounderActions. Prompt rules: lead with the reader's situation, one commitment per variant from the promise, probate variants carry no numbers, ASA/CAP compliant. Estimated cost ≈ $0.07/month — [apps/api/app/cron/marketer-monthly/route.ts](apps/api/app/cron/marketer-monthly/route.ts)
- Dashboard Marketing area shows these drafts (`approve_paid_ad_copy` labelled "Paid ad") — [apps/app/app/(authenticated)/marketing/lib/marketing-types.ts](apps/app/app/(authenticated)/marketing/lib/marketing-types.ts); [docs/architecture/marketer-internal.md](docs/architecture/marketer-internal.md)
- Marketing → Performance page lists CPL, CPA, ROAS etc. as **placeholders** ("These are placeholders until UTM wiring lands"); it only counts pending drafts — [apps/app/app/(authenticated)/marketing/performance/page.tsx](apps/app/app/(authenticated)/marketing/performance/page.tsx)
- LLM routing: every feature goes through `@repo/ai/claude` (`callClaude`, `callClaudeForJson`, `callClaudeForObject`, `callClaudeWithMeta`); OpenRouter is the only route (founder, 3 Oct 2026). Tier chains: fast `anthropic/claude-haiku-4.5 → qwen3-235b → deepseek-v4-flash`; strong `anthropic/claude-sonnet-4.5 → glm-5.2 → kimi-k2.6`. Web search via OpenRouter's web plugin — [docs/LLM-ROUTING.md](docs/LLM-ROUTING.md)
- `LlmCallLog` (feature, model, tokens, duration, success) and `AgentEvent` (agent, eventType, summary, payload, pipelineRunId) give per-feature cost and activity logging — [packages/database/prisma/schema.prisma](packages/database/prisma/schema.prisma)
- Google Workspace integration (`@repo/google`): inbox labelling, calendar sync, morning brief email to itself (internal, so sent not drafted), partner Sheet — not Google Ads — [apps/api/app/cron/google-sync/route.ts](apps/api/app/cron/google-sync/route.ts); [apps/api/app/cron/google-daily/route.ts](apps/api/app/cron/google-daily/route.ts)

### Inferences
- A weekly ad report or spend alert fits the existing pattern exactly: a cron in `apps/api/app/cron/`, `CRON_SECRET` auth, LLM via `@repo/ai/claude`, output as a `FounderAction` (with `dedupKey` to avoid duplicates) and/or the morning brief.
- The monthly ad-copy drafts are generated blind: they do not see which ads won. Feeding `QuoteRequestSource` results (by `utmContent`) into that prompt is a small step.

### Gaps
- Whether founders actually act on `approve_paid_ad_copy` drafts, and whether approved copy is pushed to the ad accounts, is not visible (no push code exists).

## 5. Safety rails and brand rules that bind any ads agent

### Takeaway
The rules point to **"AI drafts and recommends, a founder approves"**: founders approve every ad text; vendor emails are never auto-sent; copy must meet the Beth Sims voice bar and the live-site promise. Budget is £1k/month with CPL scale/kill thresholds.

### Cited Findings
- PPC brief: "Every ad text is approved by a founder before it runs. You own structure, targeting, bids and testing — never the wording." Banned: "instant cash", "we buy any house", countdown urgency, superlatives, any promise faster than the website. UTM tagging on everything; conversion = form submission tracked end to end before spend — [docs/marketing/freelancer-brief-ppc.md](docs/marketing/freelancer-brief-ppc.md)
- Channels: Google Search (core), Performance Max, Meta retargeting. Budget £1,000/month media to start. Measure: cost per qualified form submission; **under £250 scale, over £600 kill**; weekly one-page report (spend, submissions, CPL by segment, next week's changes). Screening Q: a campaign at £700/lead after 10 days → kill or restructure — [docs/marketing/freelancer-brief-ppc.md](docs/marketing/freelancer-brief-ppc.md)
- PLAN vendor spend split: Google Search 50%, PMax 15%, Meta retargeting 10%, local press/direct mail 10%, solicitor partnerships 10%, TikTok test 5%. "Phase 1 budget: £1,000/month… <£250 CPA scale, >£600 CPA kill" — [docs/marketing/PLAN.md §4.2](docs/marketing/PLAN.md)
- Vendor-facing approval rule: "Always held, CEO approves, never auto-send" — [docs/marketing/PLAN.md](docs/marketing/PLAN.md); vendor emails held in `OutreachHold` — [CLAUDE.md](CLAUDE.md)
- Beth Sims bar: people first, cut what adds nothing, neutral precision, verify claims, commit firmly or not at all, say who we're wrong for; full rules in `docs/brand/KEPT.md` § Voice — [CLAUDE.md](CLAUDE.md)
- `KEPT_VOICE_RULES` in `@repo/ai/brand-voice` is the single prompt block imported by every marketer prompt (paid ads included); bans any timing faster than the promise, em dashes, etc. — [packages/ai/brand-voice.ts](packages/ai/brand-voice.ts)
- **Drift found:** `KEPT_PROMISE` in brand-voice.ts still says "Same-day response, Monday to Friday", while CLAUDE.md says the public promise changed to **24-hour response** (founder, 18 Oct 2026). brand-voice.ts also lists "24-hour" as a banned phrase — [packages/ai/brand-voice.ts](packages/ai/brand-voice.ts) vs [CLAUDE.md](CLAUDE.md)
- No figure on screen / no indicative offers; never advertise faster SLAs than the live site — [CLAUDE.md](CLAUDE.md)
- "Challenge before building": strategy-shaped builds need a case-against message and a second yes; ship dark first — [CLAUDE.md](CLAUDE.md)
- Agent side (`/agents`, `/save-the-sale`, etc.) hidden since 11 Oct 2026; channels landing there are paused — [docs/marketing/PLAN.md](docs/marketing/PLAN.md). Note: the PPC brief still lists `/save-the-sale` as a landing page — [docs/marketing/freelancer-brief-ppc.md](docs/marketing/freelancer-brief-ppc.md)

### Inferences
- An AI agent that writes or edits live ad text without a founder click would break a written rule. Bid/budget/targeting changes are the area the brief delegates; whether founders would delegate that to an AI (vs a freelancer) is an open decision.
- The brand-voice drift should be fixed before any AI ad copy is generated from `KEPT_PROMISE`, or the agent will write the old "same-day" promise.

### Gaps
- No written spend cap, daily alert threshold or approval rule for budget changes beyond the monthly £1k and CPL bands.

## 6. PostHog and the plugin (apps/plugin)

### Takeaway
PostHog runs cookieless, always-on, on the public site for funnels. The plugin is a **public seller tool** for ChatGPT/Claude, not ad management; its only link to ads is UTM tagging (`utm_medium=plugin`) that the lead-source classifier reads as `ai_assistant`.

### Cited Findings
- PostHog on apps/web: `PostHogProvider cookieless`, in the privacy notice's "always on" tier because it stores nothing; token-bearing URLs redacted via `sanitize_properties` before sending — [apps/web/app/layout.tsx](apps/web/app/layout.tsx); [packages/analytics/posthog/redact.ts](packages/analytics/posthog/redact.ts); [apps/web/app/legal/privacy/page.tsx](apps/web/app/legal/privacy/page.tsx)
- `use-funnel-track.ts` sends PostHog's `track` plus the same event to the ad and analytics tags — [apps/web/lib/use-funnel-track.ts](apps/web/lib/use-funnel-track.ts)
- Server-side PostHog used in the Clerk webhook (api) — [apps/api/app/webhooks/clerk/route.ts](apps/api/app/webhooks/clerk/route.ts)
- Plugin: read-only MCP tools (sale routes, inherited-home plan, renovation bands, property facts); the ask is a link only, never collects details (founder, 28 Nov 2026); "Still not live" as of 28 Nov — [docs/mcp/10-funnel.md](docs/mcp/10-funnel.md)
- Plugin links set `utm_source=<assistant>` and `utm_medium=plugin` — [apps/plugin/lib/links.ts](apps/plugin/lib/links.ts); classified `ai_assistant` — [packages/analytics/lead-source.ts](packages/analytics/lead-source.ts)
- The old `@repo/mcp-server` (in `.mcp.json` as `bellwood`) is broken and exposes lead PII; superseded by apps/plugin — [CLAUDE.md](CLAUDE.md); [.mcp.json](.mcp.json)

### Inferences
- PostHog funnel data (step drop-off by landing page) could inform an ads agent about landing-page fixes, but it is not joined to ad spend or the enquiry record.
- There is no internal MCP server exposing lead/ads data safely to Claude; the old one should not be revived for this.

### Gaps
- Did not check whether a PostHog project key is set in production (whats-new.ts says it must be pasted into Vercel).

## 7. Gaps to build for an AI ads agent

### Takeaway
Kept has the **measurement half** (own lead record, quality stages, approval queue, LLM plumbing). It lacks the **platform half**: no ad-platform credentials, no spend data, no offline conversion upload, no alerts and no real weekly report.

### Cited Findings
- No Google Ads API code or env keys; Meta keys exist only for lead retrieval (`leads_retrieval`), not ads reading or CAPI — [apps/api/env.ts](apps/api/env.ts); [apps/api/app/cron/_lib/meta-leads.ts](apps/api/app/cron/_lib/meta-leads.ts)
- No model or column stores ad spend; Performance page KPIs are placeholders — [packages/database/prisma/schema.prisma](packages/database/prisma/schema.prisma); [apps/app/app/(authenticated)/marketing/performance/page.tsx](apps/app/app/(authenticated)/marketing/performance/page.tsx)
- Click-ID values not stored (blocks Google click-ID upload) — [packages/analytics/lead-source.ts](packages/analytics/lead-source.ts)
- Deal has no link back to QuoteRequest — [apps/app/app/actions/quotes/update.ts](apps/app/app/actions/quotes/update.ts)
- Weekly report expected by PLAN/brief (spend, submissions, CPL by segment) — [docs/marketing/freelancer-brief-ppc.md](docs/marketing/freelancer-brief-ppc.md); [docs/marketing/PLAN.md](docs/marketing/PLAN.md)

### Inferences
- Build list, smallest first:
  1. **Spend in:** daily pull of spend by campaign/ad from Google Ads API (developer token, OAuth, customer id) and Meta Marketing API (`ads_read`), into a new `AdSpendDaily` table (pence). Join to `QuoteRequestSource` on `adCampaignId` / `utmCampaign` / `utmContent`.
  2. **CPL on the dashboard:** fill the Performance placeholders and add spend to "Where enquiries came from".
  3. **Spend alerts:** cron that raises a deduplicated `FounderAction` when a segment's CPL crosses £600, monthly pace exceeds £1k, or spend runs with zero enquiries.
  4. **Weekly AI report:** Sunday cron (beside marketer-weekly) using `@repo/ai/claude` to write the one-page brief (spend, submissions, CPL by segment, proposed changes), held as a FounderAction; changes proposed, not applied.
  5. **Offline conversions:** Meta CRM upload keyed on lead id (instant forms) or server-hashed email/phone; Google via enhanced conversions for leads (hashed) unless the click-id decision is reversed. Events: accepted offer, converted_to_deal, completed.
  6. **Feedback into ad copy:** give marketer-monthly the winning/losing `utmContent` rows; still founder-approved.
  7. **Housekeeping first:** fix `KEPT_PROMISE` drift (same-day vs 24-hour); update TRACKING-EVENTS.md on instant forms; link Deal → QuoteRequest; confirm UTM templates are live in both accounts.
- Any new GTM tool or data flow to Google/Meta (e.g. server-side uploads) needs a privacy-notice update first, per the repo's own rule.

### Gaps
- Real current spend, CPL, lead volume and consent rate are not in the repo; they would need the ad accounts or the production database.
