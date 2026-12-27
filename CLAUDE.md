# CLAUDE.md

Guidance for AI assistants (Claude Code and others) working in this repository.

## What this is

**Bellwood Lane Ventures** — a direct-to-vendor UK real estate deal-sourcing
platform. It scouts distressed/motivated sellers (probate, chain breaks, repos,
relocations, short leases), appraises properties with an AVM, drafts outreach,
and runs deals through a pipeline (`sourced → appraised → offered → completed`).

It is built on the **next-forge** Turborepo template (the `package.json` name is
still `bellwood-ventures` / `next-forge`). The business logic lives in custom
`packages/*` and the `apps/api` agent + cron endpoints.

**Operating philosophy — "Steps vs Thoughts":** automate _steps_ (scraping,
enrichment, scoring, draft generation), protect _thoughts_ (vendor calls,
negotiation, final judgment). Vendor-facing emails are **never auto-sent** —
they are always held for founder review.

## Talking to Sam (every message, every time)

Sam, the founder, is dyslexic and mostly reads on a phone. A reply that is too
long to finish has failed, however right it is.

- **120 words at most.** Draft it, count it (`wc -w`), cut it, then send.
  Longer only when Sam asks for the detail.
- **20 words a sentence at most.** One idea in each. Bullets and bold keywords.
- **Order:** the answer first. Then at most three points that change what Sam
  does. Then one ask, or none.
- **Cut:** how you found it, what you checked, file and setting names, lists of
  things already done, side ideas, and small findings. Say "5 small things can
  wait. Want the list?" instead.
- **Never cut these to save words:** anything not done, not live or not
  checked; a guess (say it is one); a risk to a seller; a wrong date or
  promise; a problem Sam has not seen; a slip of your own, even a fixed one.
- **Plain words.** Say "the setting in Vercel", not "env var". If a technical
  name is needed for a step, say what it is.
- **No news, no message.** A robot update that changes nothing for Sam gets no
  reply.

## Tech stack

- **Monorepo:** Turborepo + **pnpm 10.5.2** (workspaces: `apps/*`, `packages/*`, `services/*`)
- **Framework:** Next.js 15.5.29 (App Router, Turbopack in dev), React 19, TypeScript 5.8. Keep `next` and the root `pnpm.overrides` pin in step when patching. Four faults in it are mended when the dashboard is built, none of which shows in dev: `apps/app/react-missed-update.cjs` (taps look dead) and `next-lost-save.cjs` (a save lost without a word), both to delete on Next 16.3 or later, `next-late-answer.cjs` (one seller's messages under another's address) and `next-lost-signal.cjs` (the page goes when the signal does). Each stops the build if Next changes under it; read its note then.
- **Auth:** Clerk
- **Database:** Neon Postgres via **Prisma** + `@prisma/adapter-neon` (WebSocket driver adapter)
- **Email:** Resend (`@repo/email`, graceful fallback when no token)
- **AI:** **OpenRouter only** (founder decision, 3 Oct 2026) through `@repo/ai/claude` on the Vercel AI SDK (7.x since 13 Dec 2026; `packages/ai/__tests__/wire.test.ts` checks what reaches OpenRouter, so run it after any AI library bump). One bill, any model; routing per feature in Settings → AI. Anthropic direct is retired and unfunded: no raw Anthropic fetches, no `@anthropic-ai/sdk`, no `if (!ANTHROPIC_API_KEY)` gates (use `hasLlmProvider()`). See `docs/LLM-ROUTING.md`.
- **Lint/format:** **Biome** via **Ultracite** preset (`pnpm lint` / `pnpm format`)
- **Tests:** Vitest
- **Hosting:** Vercel — two projects: `bellwood-app` (dashboard) and `bellwood-api` (crons/agents)
- **Node:** >= 22 (CI uses Node 22; the Vercel projects run 24.x). AI SDK 7 needs 22.

## Apps (`apps/*`)

| App | Name | Port | Purpose |
|:---|:---|:---|:---|
| `apps/app` | `app` | 3000 | Authenticated founder **dashboard** (deals, leads, actions, valuations, etc.) |
| `apps/web` | `web` | 3001 | Public marketing site |
| `apps/api` | `api` | 3002 | **Crons + Paperclip agent endpoints** (the automation backbone) |
| `apps/email` | `email` | 3003 | React Email preview/dev |
| `apps/docs` | `docs` | 3004 | Mintlify documentation site |
| `apps/studio` | `studio` | 3005 | Prisma Studio (DB browser) |
| `apps/plugin` | `plugin` | 3006 | **Kept in ChatGPT and Claude** (MCP): public `/mcp` (six read-only tools for every Kept situation; `get_enquiry_link` hands a seller a link to our own form and never takes their details: founder, link only, 28 Nov 2026) + agent/investor `/pro/mcp` with OAuth. MCP SDK v2 + zod 4, isolated. Pro is parked while the agent side is hidden (`docs/mcp/08-review-2026-11.md`). Funnel and listing: `docs/mcp/10-funnel.md` |
| `apps/storybook` | `storybook` | 6006 | Design-system component explorer |

`apps/app` route groups: `app/(authenticated)/*` (dashboard pages),
`app/(unauthenticated)/*` (sign-in/up), `app/actions/*` (server actions),
`app/api/*` (route handlers). Shared helpers live in `apps/app/lib`.

## Packages (`packages/*`) — workspace name `@repo/<dir>`

Business-logic packages (the custom part of this codebase):

| Package | What |
|:---|:---|
| `@repo/database` | Prisma client + Neon adapter; **schema is the data contract** |
| `@repo/scouting` | Probate / distressed-seller discovery + lead scoring |
| `@repo/valuation` | AVM orchestrator (base + risk + trend → offer) |
| `@repo/property-data` | HMLR, EPC, PropertyData, postcodes.io adapters (UPRNs via PropertyData `/uprns`; OS Places retired Oct 2026) |
| `@repo/auctions` | Auction scrapers: upcoming lots (Auction House UK / Allsop / Savills / Clive Emson) and **unsold lots still available** (Auction House UK, Clive Emson: `getUnsoldLots`), plus the unsold shortlist: lot-page reader, signals and ranking (`unsold-signals.ts`, `unsold-rank.ts`) |
| `@repo/email` | Resend wrapper with graceful fallback |
| `@repo/push` | Web Push alerts to the founders' phones (`notifyDeal`), graceful skip without VAPID keys. See `docs/PHONE-APP.md` |
| `@repo/calendly` | Seller call booking: our own page (`/call/<token>`) with the hours set in Settings → Booking a call (`booking.hours`), else an outside booking page (`booking.link`), per-enquiry links, Calendly webhook verification. See `docs/BOOKING.md` |
| `@repo/sms` | Seller texts: first text, the text assistant (feature `sms_assistant`), a person's own texts, and texts from numbers on no card (`unknown-number.ts`). Calls to the number go to the founder set in Settings → Text number (`calls.ts`, `/webhooks/sms/voice`). Twilio behind `twilio.ts`. Rules in `rules.ts`. See `docs/SMS.md` |
| `@repo/google` | The Kept Google Workspace connection (Gmail drafts, Calendar, Drive), plus extra Kept mailboxes for the email log. Graceful skip when not connected. See `docs/GOOGLE-WORKSPACE.md` |
| `@repo/whatsapp-parser` | Parse inbound WhatsApp intake messages |
| `@repo/instant-offer`, `@repo/quote-ops`, `@repo/deal-updates`, `@repo/document-pipeline`, `@repo/knowledge-base`, `@repo/notifications` | Deal/offer/document/notification workflows |
| `@repo/kept-tools` | Logic behind the ChatGPT and Claude plugin tools (sale plan for every Kept situation, sale routes, inherited-home plan, renovation bands, CGT, property facts). Pure; every stated fact sourced in `src/sources.ts` |
| `@repo/mcp-server` | MCP server exposing repo capabilities (see `.mcp.json`). Broken (crashes on start) and exposes lead PII; superseded by `apps/plugin` (docs/mcp/01-audit.md) |

Platform/infra packages (mostly inherited from next-forge):
`@repo/auth`, `@repo/analytics`, `@repo/design-system`, `@repo/observability`,
`@repo/security`, `@repo/seo`, `@repo/storage`, `@repo/webhooks`,
`@repo/next-config`, `@repo/testing`, `@repo/typescript-config`, `@repo/ai`.

Packages export TypeScript source directly (e.g. `"main": "./src/index.ts"`) and
are consumed in-source — no build step between workspace packages.

## Services (`services/*`)

None. `services/whatsapp-bridge` (a `whatsapp-web.js` relay from WhatsApp
groups into intake) was removed on 23 Nov 2026 (founder decision): it drove
an unofficial WhatsApp client, which WhatsApp does not allow and which risks
the number being banned. WhatsApp intake is paste-only now
(`/intake`, `source: 'paste'`). Do not add another unofficial client; the
official route is the WhatsApp Business Platform, and that needs a founder
decision first.

## The automation backbone (`apps/api`)

This is the most important custom surface. Two families of route handlers:

**Agent endpoints** — `apps/api/app/agents/<name>/route.ts`. External
"Paperclip" agents POST structured payloads here. Examples: `leads`,
`valuations`, `outreach`, `legal`, `alerts`, `events`, `export`, `eval-config`,
`auctions`, `scout`, `intake`, `concierge`, `dispatch`, `quote-ops`,
`deal-update`, `inbox`, `agents-in-area`.
- **Auth:** `Authorization: Bearer <BELLWOOD_API_KEY>` validated via
  `apps/api/app/agents/_lib/auth.ts` (`validateAgentAuth` / `unauthorizedResponse`).
  `PAPERCLIP_API_KEY` is accepted as a legacy alias only.

**Cron endpoints** — `apps/api/app/cron/<name>/route.ts`. Triggered on a schedule
(Vercel cron). Examples: `pipeline-appraise`, `pipeline-outreach`,
`pipeline-summary`, `sla-alerts`, `auction-scan`, `marketer-daily/weekly/monthly`,
`event-poller`, `deep-appraisal`, `agent-prospecting`, `quote-ops`, `keep-alive`,
`weekly-patterns`, `avm-backtest` (monthly, 28th), `provider-health` (06:45 daily; asks EPC and PropertyData if our keys work, and OpenRouter, Twilio and Resend if there is credit or allowance left; new trouble with those three is emailed to both founders once, by phone alert if the email will not go; its limits are at the top of `cron/_lib/account-checks.ts`), `guide-research` (Saturdays;
drafts one evergreen guide a week into `GuidePost`, published by hand from
/marketing/guides), `meta-leads-sync` (half-hourly; the safety net behind
`/webhooks/meta-leads`, which saves Meta instant-form leads to Quotes as
drafts, see `docs/META-LEADS.md`), `google-sync` (half-hourly; also puts sellers' call bookings from Ant's Google calendar on their cards, see `docs/BOOKING.md`), `pipeline-sync` (half-hourly;
gives any enquiry from the last 14 days that has no pipeline card its card,
then refreshes the one-line AI read on changed cards, `pipeline_card_summary`)
`sms-first-text` (every minute; the first text to new enquiries, 8am to 9pm, see `docs/SMS.md`),
`calls` (every minute; texts us about a call a seller picked, puts a confirmed one in the calendar, and buzzes when a call is due, see `docs/BOOKING.md`),
`auction-unsold` (every morning; reads the auction houses' own public unsold-lot lists into `UnsoldAuctionLot`: free, no model, contacts nobody),
`auction-unsold-enrich` (25 minutes later; opens each NEW Auction House UK lot page once, reads its signals with code, and adds Land Registry sold prices for sorting: free, no model)
and `google-daily` (no-ops until Google is connected). **Exception:** `scouting` has NO schedule (founder decision,
27 Aug 2026) — it is founder-triggered from Settings → Where the scout looks ("Run scout
now") to control PropertyData spend; same route, same CRON_SECRET auth.
- **Auth:** `Authorization: Bearer <CRON_SECRET>` (checked inline in each route).
- Long-running routes set `export const maxDuration = 300;` (Vercel Pro cap).
- **A heartbeat means the job did its work, not that it ran.** Record
  `recordCronHeartbeat` only after the source was really read (the
  backtest skips it when every Land Registry call failed; `meta-leads-sync`,
  `pipeline-sync`, `auction-unsold` and `auction-unsold-enrich` skip it on a
  skip or a failed read).
  The hourly `watchdog` raises one card for a job past its window in
  `CRON_MAX_STALENESS_HOURS`; a newly listed job gets one full window of
  grace before "never ran" is an alarm (`neverRunIsStale`). 28 Nov 2026: the
  backtest read nothing and showed green.

The 7 canonical Paperclip agents (CEO, Engineer, Designer, Appraiser, Counsel,
Marketer, Liaison) and their onboarding prompts are documented in
`docs/PAPERCLIP-SYNC-BRIEF.md` — **treat that brief as the source of truth.**

## Database

- Schema: **`packages/database/prisma/schema.prisma`** (Postgres, `driverAdapters`
  preview feature, `@prisma/adapter-neon`).
- ~40 models including `Deal`, `ScoutLead`, `AvmResult`, `OutreachCampaign`,
  `OutreachHold`, `FounderAction`, `FounderFeedback`, `AgentEvent`, `EvalConfig`,
  `AuctionLot`, `Campaign`, `Contact`, `QuoteRequest`/`QuoteOffer`,
  `LegalStep`/`LegalDocument`, `DealEmail`, `WhatsAppIntake`, `LlmCallLog`.
- **Apply schema changes:** from repo root run `pnpm migrate`. It runs
  `prisma format` and `prisma generate`, then **looks before it pushes**: if
  the push would delete a table, a column or an enum, it stops and changes
  nothing. It prints which database it is looking at first; a `localhost`
  address is the local placeholder, not live.
  - `pnpm migrate:check` only looks: what a push would add, delete, change.
  - `pnpm migrate:add-only` adds what is new and leaves everything else.
  - `pnpm migrate --allow-deletes` pushes as before, for a deletion you mean.
- **Why it will not delete.** Every branch pushes to the same live Neon
  database, and `prisma db push` makes it match ONE schema, so it drops
  whatever only another open branch has, with no warning while the table is
  empty. 26 to 28 Nov 2026: master would have dropped an open PR's
  `EmailMessage`, that PR would have dropped live `DealEmail`, and a day
  later both would have dropped `QuoteRequestSource`. So a "would DELETE"
  line for a table you do not recognise is usually another branch's work,
  not a leftover: check `git grep "^model <Name>" <branch>` across open
  branches before calling it dead. Never run a bare `prisma db push` at the
  live database. Logic and tests live in `packages/database/scripts/`.
- Browse data: `apps/studio` (`prisma studio`).
- **Gotcha:** use `pnpm exec prisma` from inside `packages/database/` — a
  globally installed Prisma CLI may not match this schema.
- **Gotcha — never cache platform-specific codegen.** Turbo's cache hash
  ignores the OS, and the remote cache is shared between dev machines and
  Vercel. On 22 Aug 2026 a Windows-built Prisma client was replayed into all
  three production deploys and every DB call 500'd
  (PrismaClientInitializationError: no rhel engine). Guards now in place:
  `binaryTargets = ["native", "rhel-openssl-3.0.x"]` in the schema (every
  generated client carries the Linux engine) and `@repo/database#build` is
  `cache: false` in turbo.json. Don't remove either.

## Common commands (run from repo root)

```sh
pnpm install            # install deps; also installs lefthook git hooks (prepare)
pnpm dev                # run all apps in dev (turbo)
pnpm build              # build everything (turbo; build depends on test)
pnpm preflight          # build api + app + web only (what the pre-push hook runs)
pnpm test               # turbo test (Vitest across workspaces)
pnpm lint               # ultracite (Biome) lint
pnpm format             # ultracite (Biome) format
pnpm migrate            # prisma format + generate, then db push; stops if it would delete
pnpm migrate:check      # show what a push would add / delete / change; changes nothing
pnpm migrate:add-only   # add what is new to the database, delete nothing
pnpm clean              # git clean -xdf node_modules
```

Run a task for one workspace with a filter, e.g.
`pnpm --filter api dev` or `pnpm --filter @repo/valuation test`.

## Conventions

- **Validation:** route handlers validate input with **Zod**. Batch endpoints
  reject bad rows individually with per-row errors rather than failing the whole
  batch (see `apps/api/app/agents/leads/route.ts`).
- **Imports:** use `@repo/<pkg>` for workspace packages and the app-local `@/`
  alias (e.g. `@/env`) within an app. Env access goes through each app's
  typed `env` module.
- **Formatting:** Biome/Ultracite owns style — single quotes, 2-space indent.
  Run `pnpm format` rather than hand-formatting. Some generated/vendored paths
  are ignored in `biome.json` (e.g. `packages/design-system/components/ui/**`).
- **Comments:** existing code uses explanatory block comments on routes and
  non-obvious logic. Match that density; explain _why_, not _what_.
- **Money:** stored in **pence** as integers (e.g. `estimatedEquityPence`).
- **Safety rails (do not break these):** vendor emails are always held for
  founder review (`OutreachHold`); seller TEXTS are the one exception,
  by founder decision (Sam, 20 Dec 2026): the first text and the text
  assistant send by themselves, and only inside the rules in
  `packages/sms/rules.ts` (no figure, no promise, STOP is final, a reply
  that breaks a rule is held and handed to a person; see `docs/SMS.md`); CEO escalation fires for offers <60% of AVM;
  SLA breaches are deduplicated so they don't spawn duplicate `FounderAction`s.
- **The email log reads Gmail, keeps only deal mail, and never guesses a
  deal** (founder, 23 Nov 2026: no Postmark, no address to CC). The
  google-sync cron runs `importDealMail` (`@repo/google`), which reads the
  Kept mailboxes (the main account, plus any extra Kept mailbox added in
  Settings → Google) and stores an email
  (`DealEmail`) ONLY when it is deal mail: it continues a conversation
  already in the log, it is to or from a deal's seller or solicitor, or we
  wrote it to someone outside and a full postcode names one deal. Everything
  else is ignored and leaves no trace: do not store, list or summarise it,
  and never fetch its body (the importer decides on headers). A note between
  colleagues is never picked up unasked; the override is the founder's
  `Kept/Log` label in Gmail. An email is filed only when that deal is the
  ONLY candidate (`resolveDeal`), else it waits unfiled at
  `/deals/email-log`. Do not widen the match (outward codes, "most recent
  deal", postcodes in inbound mail): a seller's email on the wrong deal is a
  privacy problem. It only READS mail; the one change it makes in Gmail is
  adding `Kept/Logged`. Attachments are listed by name, never copied out of
  Gmail. The model's read (`deal_email_digest`) is display-only. An email
  that reached two Kept mailboxes is stored once (same Message-ID; a
  removed one stays removed). See `docs/GOOGLE-WORKSPACE.md` § Deal email
  log.
- **An enquiry gets through with no database** (24 Dec 2026: the free
  database plan ran out, a seller sent the form four times, and we kept
  nothing). A website form that cannot be saved is emailed whole to both
  founders (`rescueEnquiry`, `apps/web/lib/enquiry-rescue.ts`), and only
  then may it say thank you. A text that cannot be handled is emailed the
  same way (`sendSmsRescue`). Any new form or webhook that takes a person's
  details needs the same second way out. `emailFounders`
  (`@repo/email/founders`) never touches the database: keep it so. The
  hourly `watchdog` checks the database first and emails when it does not
  answer. These emails carry contact details; the server logs never do. See
  `docs/LEARNINGS.md`, 2026-12-24.
- **Google is one main connection, to the Kept Workspace account** (founder,
  22 Nov 2026), made from Settings → Google and stored encrypted in
  `Setting`. Drafts, Calendar, Drive, labels and the morning brief use it
  and only it. **Extra Kept mailboxes** (founder, 27 Nov 2026) can be added
  beside it for the email log ONLY: narrower sign-in (`MAILBOX_SCOPES`:
  Gmail only), the main account's own domain only (`mailboxRefusal`), never
  used for drafts or anything else. Personal Gmail accounts are refused at
  the callback. Gmail is
  **drafts only** for anything vendor-facing: `draftInGmail` never sends,
  and the only send (`sendGmailToSelf`) goes to the Kept mailbox itself.
  Every `@repo/google` feature returns `{ skipped: true }` when not
  connected, and call sites must treat a Google failure as log-and-carry-on.
- **The AVM never values without a sale.** `runAVM` tries PropertyData
  radius comps → Land Registry postcode → Land Registry postcode **sector**
  (free SPARQL, low confidence) and, if all three are empty, throws
  `InsufficientEvidenceError` (`@repo/valuation`) — never a number off an
  area average. Every call site catches it with `isInsufficientEvidence`
  and records a **no-valuation** state (`avmFull.pointEstimatePence: null`
  + `noValuationReason`). The SW16 incident (Sep 2026): the HMLR feed was
  down, `avgPrice` was a hash-generated placeholder, and a £750k semi
  appraised at £345k with "0 sold comps" and an offer built on it.
- **Every `runAVM` call site must freeze its result with `saveAvmSnapshot`**
  (`@repo/valuation`). The monthly `avm-backtest` cron judges those frozen
  rows against later Land Registry sales; an appraisal that is not frozen
  cannot be measured. Never edit a snapshot's appraisal fields. See
  `docs/AVM-BACKTEST.md`. Founder decision (Sep 2026): the AVM's method
  does not change again until the backtest has produced a reading.
  **One override, on measured evidence (founder, 18 Oct 2026):** the
  subject's floor area now comes from **its own EPC certificate by UPRN**
  (`getEpcFloorAreaByUprn`), else a strict `sameHome` address match — no
  longer a leading-house-number match. Measured first on 65 leads with a
  UPRN: the old match sized 3 off a neighbour's certificate (Flat 5 at
  No. 38 for Flat 5 at No. 22: 76 m² vs 37 m²) and 17 not at all;
  correcting moved 7 of those 19 valuations by over 5%, both up and down.
  Snapshots carry `floorAreaSource: 'epc_uprn'` and the engine version
  (git sha), so the backtest can split before from after. The freeze
  otherwise still stands: any other method change waits for a reading,
  or needs the same measure-first evidence.
  **Second override, size-led blend (founder, 25 Oct 2026):** on the
  radius path, when the subject's size is known and 4+ comps are sized,
  the £/sqft estimate carries 70% (`SIZE_LED_MIN_MATCHED` in
  `sqft-comps.ts`), and every comp is sized from the free EPC register
  (`getEpcCompFloorAreas`), not the 5-postcode PropertyData cap. Measured
  first on a hold-out of 209 real May–Jul 2026 sales valued as of just
  before each sold (`scripts/avm-holdout.mts`): median error 15.6% →
  12.3%. Sources carry `+sqft_led(n)`. Judge future method changes on
  the same hold-out before they ship.
  **Proposed third override, the home's own last sale (13 Dec 2026, on a
  draft PR, ships only on the founder's yes):** when the home sold before
  (strict `sameHome`, 6+ months ago) and the local UK HPI is known, that
  price at today's prices carries 60% of the figure (under 12 years old)
  or 30% (older) (`own-sale-blend.ts`). Tuned on 610 other sales, then
  read once on the hold-out: median error 13.8% → 9.7%, flats 19.7% →
  12.0%. It only moves a figure the comps made; no comps still means no
  valuation. Sources carry `+own_sale(60|30)`.
  With it, the lead page shows an **honest range** (founder, 13 Dec 2026:
  "just for Ant and I"): "8 in 10 homes like this sell within ±X%", X
  measured per kind of home on 818 real sales (`typical-range.ts`: houses
  16 to 40%, flats 22 to 49%). The engine's own ±3/5/8% band
  (avmLow/avmHigh) is far narrower than real prices land; it still feeds
  the uncertainty check and the offer and is left alone. The honest range
  is founders only: never put it in front of a seller, an investor pack or
  the marketing report without a founder decision.
  **The worst-misses read points; it never changes the engine** (founder,
  13 Dec 2026). Each monthly backtest stores the worst tenth of its
  matched sales and what they share. Code does every count
  (`avm-worst-misses.ts`); one model call (`avm_worst_misses`) only names
  a combination and writes the words, sees labels and bands (no address,
  postcode or price), and is dropped by `verifyNotes` when its pattern
  does not hold up. It runs after the reading, card and heartbeat are
  stored. A note from it is a guess to try on the hold-out, never
  evidence for a method change. See `docs/AVM-BACKTEST.md`.
- **The scout freezes every score, and its model read is measured**
  (Dec 2026). `saveScoutScoreSnapshots` (`@repo/scouting`) writes one
  `ScoutScoreSnapshot` row per lead per run, because `leadScore` is
  overwritten later by the appraisal cron, a manual enrich and founder
  ratings. Never edit a row; join outcomes at read time. Its inputs are an
  allow-list of numbers and enums: no names, contact details or listing
  text. The listing-motivation read carries `evidenceVerified` (is the
  model's quote really in the listing: `quote-check.ts`), measured and not
  yet acted on. Judge a prompt or model change for that read on the
  founder-labelled test set first (`packages/scouting/evals/README.md`),
  and read the live numbers with `scripts/scout-numbers.mts` (read-only).
- **Probate notices have their own door into the scout** (founder, 10 Dec
  2026: "we just aren't finding the right leads"). At the 3 Dec reading all
  262 stored leads were listings; Gazette notices had stored none. A notice
  has no price, reductions or days on market, so it scored 25 where a
  reduced listing scores 34 to 42, lost the shortlist every run, and sat
  under the sourcing gate. Now the newest in-area notices get up to
  `noticeReserve` (10) places outside the competition and pass the gate
  (`index.ts`, "The notice door"). Each place costs a paid postcode
  enrichment, so do not raise the cap without the founder. The address comes
  from the feed's own "Address of Deceased" field (`gazette-notice.ts`), not
  from prose: care homes and overseas addresses are dropped, and a notice
  outside the scan districts is never fetched. The name on a notice is the
  person who DIED (`rawPayload.gazette.deceasedName`): never put it in
  `executorName` or `contactName`. The contact route is the firm the notice
  names. Still open: receivership and Companies House charge leads take
  their address from loose text or the company's office; reading those with
  a model needs the labelled test set first.
- **Unsold auction lots come from the houses' own unsold pages** (founder,
  13 Dec 2026: "wire up the free route first, then decide on EIG"). The
  `auction-unsold` cron reads Auction House UK `/unsold` (418 lots that day)
  and Clive Emson's unsold list with code, no model, and stores them in
  `UnsoldAuctionLot`, shown on `/auctions` with the founder's scan areas
  first. `getPastAuctionResults` is NOT the route: its three
  per-house readers are stubs that return nothing. Rules: a lot is keyed on
  the house's stable lot id, never its lot number; no postcode on the page
  means the lot is dropped, and no printed sale date means null, never a
  guess; a failed, empty or suddenly tiny list marks nothing as gone
  (`planUnsoldSync`); Clive Emson's robots.txt asks for ten seconds between
  requests, so its lot pages are opened 8 a run, new lots only. The contact
  is the auctioneer and nothing is drafted or sent. Not covered: Savills
  (prints "Available at" inside each past sale) and Allsop (results load
  with JavaScript). Known at the same reading: on the 7 Dec Monday
  `auction-scan`, three of the four UPCOMING sources returned nothing
  (Auction House UK 0 parsed, Allsop and Clive Emson 404); only Savills
  returned lots. EIG's price is not £30 a month: see the note at the top of
  `docs/proposals/eig-subscription.md`.
- **The unsold list is sorted by code, and its sold prices are never a
  valuation** (founder, 13 Dec 2026, on the hand-made shortlist: "this is
  what we want to see", automated and in the app). `auction-unsold-enrich`
  opens each new Auction House UK lot page ONCE (3 at a time, never again
  once read) and stores what it prints in `UnsoldLotDetail` (its own table,
  joined by hand on `lotId`): tenure, branch phone, sale date, headline and
  signals. Signals are plain patterns (`unsold-signals.ts`), each checked
  against all 418 pages that day: no model. Clive Emson lots take their
  signals from the list heading; its site is not opened a second time.
  `/auctions` groups repeat listings into one home (`groupUnsoldHomes`: a
  home at two sales is ONE row that "failed at 2 sales") and ranks it
  (`rankUnsoldHome`); "Worth a call" is score 9 or more with no caution but
  cash-only. The page is five lists of cards, and each home is one tap
  (Contacted, Pass) with Undo. A page that would not load is "not read yet",
  never "gone".
  The sold prices come from HM Land Registry's yearly Price Paid files
  (`ppd-bulk.ts`: free, plain http only, about 270 MB a run, re-read per
  home every 30 days): the MIDDLE price for that kind of home in the
  postcode sector. That is an area figure, used ONLY to order the list and
  shown as "local sold prices". Never feed it to `runAVM`, an offer, or
  anything a seller sees: the AVM rule above forbids a value off an area
  average. A guide under 35% of the local figure earns no points and says
  "find out why". Change a pattern or a weight only with a test naming the
  real lot that showed the need.
- **One pipeline: every enquiry is a pipeline card** (founder, 5 Dec 2026).
  A `QuoteRequest` (website form, Meta instant form, agent portal, plugin)
  gets a `Deal` at stage `new_lead` the moment it is saved, joined by
  `QuoteDealLink`, through `ensureDealForQuote` (`@repo/database/pipeline`)
  only; the `pipeline-sync` cron is the safety net. "Seller said yes" moves
  that card, never makes a second. An enquiry joins an existing open card
  only when exactly ONE matches on the same seller (phone or email) and
  property (postcode); otherwise a new card says "possible duplicate".
  Never widen that match. Scout leads (`ScoutLead`, the **Scout** page,
  route `/leads`; on screen a "home", never a "lead") stay apart until "Move
  to pipeline". Next step and lost reason live in `DealPlan`. Both new tables are their own tables (not
  columns) so a deploy before `pnpm migrate` loses no enquiry. The card's
  WhatsApp button opens the founder's own WhatsApp with a draft (`wa.me`):
  nothing is sent automatically. Plain stage names: `apps/app/lib/pipeline-stages.ts`.
  A card moves itself ONLY out of New, to Talking, when the seller books a
  call, texts, emails or writes on their tracking page
  (`moveNewCardToTalking`); every other move is a person's.
  Chase steps (founders, 20 Dec 2026): a New card gets three tries (a call
  with no answer, a WhatsApp, an email or a text, one a day; `chaseTries`),
  the next try books itself, and after the third a person can close it as
  Lost, "No reply". A finished website enquiry starts at New: only an
  `accepted` quote starts at Talking (`stageForQuote`).
  "Not now" (Nurture) is status `withdrawn` + `DealPlan.lostReason` "Not now"
  with the check-in as its next step (no schema change); Closed leaves
  those out. The card's AI read is a `DealActivity` (`ai_summary`),
  display-only, never shown to a seller, no prices or contact details.
- **A call a seller picks is HELD until one of us says yes** (Sam, 27 Dec
  2026: "manage sellers' expectations ... honesty is key"). Never tell a
  seller it is booked, fixed or confirmed before that, on any page or text.
  A YES by text, on the link or on the card confirms it, and only then does
  it go in the calendar. See `docs/BOOKING.md`.
- **Spoken call notes suggest, a person saves** (Sam, 27 Dec 2026). A detail
  with no matching words in what was said is dropped by code, one already on
  the card is never ticked for them, and a phone number or email is never
  taken from speech (`apps/app/lib/call-notes.ts`).
- **Home is one list, and it empties** (founder, 24 Dec 2026: "so it's not
  overwhelming for Ant"; the badge had said 47, the heading 20, the list
  19). `/` is the Ask box, then the sellers who need a person now. Who that
  is has ONE rule (`apps/app/lib/needs-you.ts`: due now, they got in touch,
  new, booked for today, catch up, three tries) and one read
  (`needs-you-queries.ts`). The red badge, the heading, the list, the
  Pipeline's flags, "Waiting for you" in the Inbox and Ask Kept all use it:
  never count sellers a second way. Everyone else has a later date and stays
  off the list until then. If a read fails the page says so, never "all
  done" or "No contact yet". Other jobs sit in closed groups under "When you
  have time" (`today-groups.ts`), outside the number. A to-do that repeats a seller
  with a card is left out, and is ticked off when that seller is dealt with
  (`seller-todos.ts`). Time is real on it (26 Dec 2026): an agreed time goes
  to the top as it falls due and then says how late it is; more than 24
  hours without an answer (the public promise) shows in red. A step the app
  books by itself has a day and no clock time, and never lands on a weekend,
  a bank holiday or a day we are away (`lib/days-off.ts`).
- **Every tap on a seller ends with a date, or a close** (24 Dec 2026).
  "Spoke to them" used to leave "No next step", so the list never went down.
  Call, Reply, WhatsApp, Done and Close all go through
  `apps/app/lib/seller-outcome.ts` (`decide` is the rule, tested), never
  straight to `DealPlan`. Undo is refused when the card has changed since,
  and it renames the log rows `undone`, it does not delete them. Other counts
  read the log's words ("Called, no answer", "Opened WhatsApp"), so do not
  reword them. A call the seller books becomes the card's next step
  (`@repo/database/booked-call`), and so does a viewing. After a viewing the
  app asks how it went; "We want to buy it" books "Send the offer" two
  working days after the viewing, which is our own target, and only
  sending it or closing the seller ends that step (`lib/viewing-step.ts`).
  `/catch-up` shows the quiet sellers one at a time; a person decides each
  one. Nothing closes by itself. Two people share the list: `/api/fresh` says
  when the other one changed something (`lib/changes.ts`), and it stops
  asking after 15 quiet minutes, because the database bills by the hour.
- **One rule for what to call a seller** (26 Dec 2026: "Mr John Smith" was
  getting "Hi Mr"). `firstName` (`@repo/database/person-name`) for the app,
  the texts, the alerts and the emails from `apps/api`. Never split a name by
  hand. The public site's own emails do not use it yet.
- **One thread per seller** (founder, 24 Dec 2026: "Why shouldn't it just
  show in the whole thread?"). On a computer it sits beside their details,
  as one page. `/inbox/seller/<dealId>` holds their texts,
  the emails sent from the app, the Gmail emails, calls and messages from
  their tracking page (`apps/app/lib/seller-thread.ts`); an email kept in
  both logs shows once (Message-ID). WhatsApp cannot be read: the thread
  only says it was opened. What goes out from its box is typed and sent by a
  person (`app/actions/inbox/send.ts`). The words on a seller's row are
  built by code from real rows (`latest-update.ts`), never by a model. A text from a
  number on no card shows by its number, and a PERSON says whose it is
  (`packages/sms/unknown-number.ts`): never match one by guesswork. A **note**
  can be written from the same box: only Kept sees it, and it does not count
  as answering somebody. A message that did not go stays on the phone, and
  every page says so until it is sent or thrown away (`thread/outbox.ts`). A
  seller's email buzzes the phones the moment it lands (the Resend webhook);
  the Gmail read stays quiet about one that already has.
- **The dashboard has two roles, and the second is one page** (founder,
  13 Dec 2026: the freelancer running the Google and Meta ads needed in).
  `founder` is everything (`requireFounder`, env allowlist). `marketer` is
  the **Marketing report** only (`/reports/marketing`): every enquiry, the
  advert it came from, its stage now, and a CSV of the same. A founder sees
  the same page inside the app, menu and all.
  The list of marketers is a `Setting` (`access.marketing`), edited in
  Settings → Marketing access; matched on a **verified** Clerk email only
  (`apps/app/lib/dashboard-role.ts`). Rules: a marketer never passes
  `requireFounder`/`isFounder`, so never loosen one to make a button work
  for them; marketer pages live in the `(marketing-view)` route group and
  each page and route there checks `getDashboardRole()` **itself**, not only
  in the layout; everything under `(authenticated)` stays founder-only, and is checked on
  every request by `apps/app/middleware.ts`: a path is founder-only unless
  `apps/app/lib/founder-gate.ts` lists it as open (a layout check alone can
  be stepped round). That gate has a second lock behind it: the first line of
  every page AND every layout there is `await signedInOnly()`
  (`apps/app/lib/signed-in.ts`). On 27 Dec 2026 one address slipped past the
  gate and a layout without that line sent out the Inbox list
  (`docs/LEARNINGS.md`). Sign-ups are invite-only in Clerk: a marketer is
  invited from the Clerk dashboard, never sent the sign-up link. The
  founder cleared **contact details** for that page (name, phone, email,
  address) and nothing else: the `select` in
  `apps/app/lib/marketing-report-queries.ts` is the privacy rule, and adding
  offers, valuations, notes or chats to it needs a founder decision. The
  page has no `tel:`/`mailto:` links on purpose: a marketer measures, Kept
  contacts. See `docs/MARKETING-ACCESS.md`.
- **The phone app: alerts say little, Ask Kept only suggests** (founders,
  20 Dec 2026). The dashboard installs as a home-screen app opening on Home
  (`/`; `/ask` redirects there, and the manifest keeps `id: '/ask'` so
  phones that have the app do not see a new one). `sw.js` keeps ONE page on
  the phone, the plain "No internet" one (26 Dec 2026), and never a page of
  the app or anything about a seller.
  `@repo/push` (`notifyDeal`) buzzes both founders' devices for a new card, a
  text or email in, and a booked call; it never throws and skips without
  VAPID keys. An alert carries only what happened, the seller's first name
  and the outward code: never a number, email, address, price or message
  text. Ask Kept may open a listed page or a card
  it was shown, and suggest at most three changes (stage, next step, call
  log, note) that run only on a founder's tap through the card's own server
  actions; it has no way to contact a seller, and its prompt carries no
  contact details or prices. Its charts (bar, line, table, funnel,
  call list) are counted by code from a fixed menu (`lib/ask/views.ts`):
  the model only picks from the menu, never writes a number on screen,
  and a question never changes data. See `docs/PHONE-APP.md`.
- **Every dashboard page is built from the same parts** (26 Dec 2026, the
  "someone who builds apps for a living would be impressed" pass):
  `Page`, `Section`, `Panel`, `FoldRow`, `FormPopUp`, `useSave` and the rest
  are listed in `docs/DASHBOARD-UI.md`, with the traps each one is there for.
  Read it before adding or changing a page in `apps/app`. In short: 17px
  text, no capitals or slanted letters, colours by meaning and never a
  Tailwind colour (`__tests__/look.test.ts`), a save that shows on the tap,
  Undo before "Are you sure?", and taps tested on a finished build.
- **Never fabricate identifiers and hope downstream accepts them.** Resolve
  them, or fail loudly at the moment of input. The SW3 incident (Aug 2026):
  the area resolver guessed `"SW3 1AA"` for an unknown district, PropertyData
  rejected it with 422, and the failure surfaced days later as a truncated
  row error. `outwardCode`'s doc-comment states the principle: returning null
  is better than guessing.
- **When adding a new domain (geography, source, list type), trace the whole
  path it flows through** — classifier, resolver, probe, cron — not just the
  layer being edited. SW3 happened because the prime-track work edited the
  classifier and the seed script but never opened the area resolver.
- **Public promises — live site copy is the source of truth.** The promise is:
  24-hour response (founder, 18 Oct 2026; was same-day) → we view every property → confirmed written offer sent
  quickly after viewing, binding upon Kept for a week →
  completion in weeks not months, as little as two weeks. (Founder, 27 Dec 2026: "quickly", never a
  number of days, everywhere a seller reads it, and once they have enquired
  the visit happens "if it looks right for you and for us". Two working days
  stays as our OWN target: it sets the "Send the offer" step and the calendar
  marker, and is never told to a seller.) (Updated with the
  signed-off Aug 2026 homepage copy; the backend `lockedUntil` in
  `packages/instant-offer` matches the week.) Never state faster SLAs
  (60-second figures, 4-hour signed offers) in vendor-facing, agent-facing,
  or marketing copy — internal ops targets may be faster but are never
  advertised. If docs and the live site disagree, the live site wins.
  `apps/web/lib/llms-txt.ts` (`PROMISE`, served at `/llms.txt`) restates the
  promise for AI assistants: change it in the same commit as the site copy.
  Landing-page FAQ JSON-LD reads straight from `situation-content.ts`, so it
  cannot drift. `/llms.txt` links the MCP server only when `MCP_PUBLIC_URL`
  is set on `bellwood-web` (the plugin's own `PLUGIN_PUBLIC_URL`, on
  `kept-plugin`, is a separate setting). AI crawlers are named on purpose in `apps/web/app/robots.ts`
  (founder, 28 Nov 2026: be the source assistants quote). The plugin tags
  `utm_source` with the calling assistant's name (`clientSource`, else the
  User-Agent via `callSource` in `apps/plugin/lib/links.ts`), falling back
  to `agent`.
- **The public site is built from the same parts, and its form makes one
  enquiry** (27 Dec 2026). The parts, the form's rules and the words about
  time are in `apps/web/DESIGN.md`: read it before changing a page in
  `apps/web`. In short: one `SellerForm` for every page; the browser makes the
  enquiry's id, so a second send never makes a second enquiry
  (`apps/web/lib/started-enquiry.ts`); never type "within 24 hours" into a
  page, use `ReplyTime`, which knows when we are away; and never promise a
  completion date (founder: "we don't set false views on how long things can
  take, honesty is key"). "As little as two weeks" is the quickest it can be.
- **Tone of voice — the Beth Sims bar** (founder direction, 22 Aug 2026).
  The signed-off homepage copy is the standard all new copy must meet: people
  first, cut what adds nothing, neutral precision over drama, verify claims
  before asserting them, commit firmly or not at all, and say who we're wrong
  for unprompted. The full principles live in `docs/brand/KEPT.md` § Voice —
  read them before writing any vendor-facing, agent-facing, or marketing
  copy.
- **No indicative offers, and no figure on screen** (founder decision, Aug
  2026). We never put a price in front of a seller before viewing, and no
  generated figure is displayed at all — offers are reviewed by a person and
  sent by email. The quote is still generated and stored; display is gated on
  `SHOW_ONSCREEN_OFFER` in
  `apps/web/app/instant-offer/components/chat-flow.tsx`.

### Keeping the derived docs evergreen (do this, every time)

Several documents **describe** the public site rather than being the site.
They go stale silently, and stale docs then get used to brief agencies, write
new copy, or answer questions — which is how a claim we no longer make ends
up back in front of a customer.

**Whenever you change public-facing copy, a promise, an SLA, or a signature
brand artefact in `apps/web`, update the derived docs in the same commit:**

| Doc | What it derives from the site |
|:---|:---|
| `CLAUDE.md` (this file) | The public-promise rule above |
| `docs/brand/KEPT.md` | Voice, copy-truth rules, signature artefacts |
| `docs/marketing/PLAN.md` | Segment framing, landing routes, channel copy |
| `docs/templates/binding-offer-letter.md` | Offer wording |
| `packages/kept-tools/src/sources.ts`, `packages/kept-tools/src/situations.ts`, `apps/plugin/lib/*` | Figures and promise wording the ChatGPT and Claude plugin repeats (fall-through rate, response time, offer timing), and each situation page's "when an agent is better" line (`situations.ts`, from `apps/web/lib/situation-content.ts`). Missed once: the site moved to "1 in 4" and the plugin kept "1 in 3" |

Rules:

1. **The live site wins.** If a doc disagrees, the doc is wrong — fix the doc.
2. **Never brief anyone from a doc alone.** Read the actual page first; docs
   are a summary, not the source.
3. **Delete a doc's claim when you delete the feature.** If a component or
   section is removed from the site, remove it from the docs rather than
   leaving it described as current.
4. **Stamp it.** Add `_Last verified against the live site: YYYY-MM-DD_` at the
   top of any doc you touch, so the next reader knows how much to trust it.

## Testing & CI

- Tests: **Vitest**. Configs at `apps/app/vitest.config.ts`,
  `apps/api/vitest.config.ts`, `apps/web/vitest.config.ts`,
  `packages/valuation/vitest.config.ts`.
  Run all via `pnpm test`, or one workspace with
  `pnpm --filter api test`. Do not point `vitest --config` at an app from the
  repo root: it sweeps up every package and reports false failures.
- **Pre-push hook** (`lefthook.yml`): runs `pnpm preflight` (full Next build of
  api/app/web). A failing build **blocks the push**. Bypass only in emergencies:
  `LEFTHOOK=0 git push` or `git push --no-verify`.
  It fails in a fresh clone because the env files are missing, not because of
  your change. Run `pnpm env:placeholder` once, then push. Do not skip the hook.
  Check the push landed (`git status -sb`): piping it through `tail` hides a
  failure.
- **CI** (`.github/workflows/build.yml`): on PRs to `master` (there is no `main`), installs deps,
  writes test `.env.local` files, runs `pnpm analyze` (build + bundle analysis)
  and the api Vitest suite.

## Working in this repo

- **Challenge before building** (founder direction, 29 Aug 2026). On
  anything strategy-shaped — a new product, audience, or channel — a
  founder "yes, build it" is the trigger for one more message, not the
  last checkpoint: state the strongest case AGAINST, the assumption that
  kills it, and who hates it and why; build on the second yes. Keyhole
  shipped with its value loop mis-aimed at its audience's fiduciary
  duties, and the founder had to catch it himself hours later. Strategy
  builds also ship dark (noindex, no outreach) until the premise survives
  one real user. Full account: `docs/LEARNINGS.md`, 2026-08-29.

- **Public-site IA lives in `apps/web/lib/site-map.ts`.** The shared
  `SiteFooter` renders it on every public page and `sitemap.xml` is derived
  from it. A new public page goes in there, or it is an orphan. Private
  token-bearing pages never go in it; add them to `PRIVATE_PATHS` in
  `apps/web/components/cookie-consent.tsx` instead so GA never sees them.

- **Announce shipped features in-app, with a guide** (founder, 13 Dec
  2026: "every time we make a new change then we use this"). When you ship
  a founder-visible feature:
  1. Add an entry to the TOP of `apps/app/lib/whats-new.ts` (fresh `id`,
     fun copy, one emoji per bullet). The newest entry pops up once for each
     person, not each phone, and never on somebody's first day.
  2. Add its guide, keyed by the same id, to
     `apps/app/lib/changelog/guides-YYYY-MM.ts`: `area`, `who`, `value`
     (why it matters: time, money or risk) and 2 to 6 `steps`. Each step
     is a mocked screen as data (`types.ts`); `/changelog` plays it as an
     animation. Grep the real page for every label and route you write.
     The test fails when a What's New entry has no guide.
  A change with no popup (website, plugin, fixes) goes in the same month
  file as a whole `EXTRA` entry; plumbing goes in that month's "Under the
  hood" entry. Founders comment on each change (`ChangelogComment`, its
  own table, "Switch on comments" creates it). Sample data in a mock
  screen is always made up: never a real seller, address or number.

- **Branch:** develop on the assigned feature branch; do not push to `master`
  without explicit permission. Push with `git push -u origin <branch>` and open a
  **draft PR**.
- Before pushing, expect the pre-push build to run (2–3 min) — keep types clean.
- **One PR per branch.** Once it is squash merged, that branch is finished:
  start the next change from a fresh `origin/master` on a new branch.
- **Change how Claude works here, and score it.** `evals/agent` replays past
  mistakes against this file. Run it before and after editing these rules.
- **Don't commit secrets.** Real keys live in `.env.local` (gitignored) and in
  Vercel env vars on both projects. CI uses dummy values.
- Helpful docs: `CONTEXT-HANDOVER.md` (session state, env keys, prod URLs),
  `docs/PAPERCLIP-SYNC-BRIEF.md` (agents), `docs/DECISION-STACK.md`,
  `docs/architecture/`, `docs/HANDOVER.md`.
- One-off maintenance scripts live in `scripts/` (run with
  `pnpm tsx scripts/<file>` / `node`); they include lead audits and seed/purge
  utilities — read before running, several mutate the database.

## Key file paths

| What | Where |
|:---|:---|
| DB schema (data contract) | `packages/database/prisma/schema.prisma` |
| Agent endpoints | `apps/api/app/agents/*/route.ts` |
| Agent auth helper | `apps/api/app/agents/_lib/auth.ts` |
| Cron jobs | `apps/api/app/cron/*/route.ts` |
| Dashboard pages | `apps/app/app/(authenticated)/*` |
| Server actions | `apps/app/app/actions/*` |
| Paperclip agent onboarding | `docs/PAPERCLIP-SYNC-BRIEF.md` |
| Session/context handover | `CONTEXT-HANDOVER.md` |

## Paperclip (retired)

The external Paperclip agent runtime was decommissioned (verified against prod
AgentEvents, 2026-07-16). Its jobs run as internal Vercel crons that kept the
agent names (liaison/appraiser/marketer/orchestrator in AgentEvent are crons,
not external agents). Most `/agents/*` routes were deleted; the five that
remain (auctions, marketer/draft-blog, dispatch, intake/whatsapp,
scout/process-probate-pdf) have live internal callers and use
`validateAgentAuth` (BELLWOOD_API_KEY). Do not add new `/agents/*` routes for
external runtimes without founder sign-off.
