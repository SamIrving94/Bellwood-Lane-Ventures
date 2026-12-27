# Learnings — incidents and what not to repeat

A living record of production incidents, their root cause, and the rule that
prevents a repeat. Add to the top when something breaks. Read before touching
the scout, the AVM, or any PropertyData call.

---

## 2026-12-27 — The new Inbox showed its list to somebody not signed in

The rebuilt dashboard went live at 06:31. At 06:35 a check of the live app, as
a visitor who had not signed in, opened `/inbox/j.docherty%40example.co.uk`.
The page said there was an error. The code that came with it held the real
Inbox list: names, messages, some home addresses. Rolled back at 06:37. Every
such request writes an error in the logs, and the only two were ours.

**It took two faults together.**
- The sign-in check skips files, and its rule called an address a file when a
  file ending was ANYWHERE in it. `j.docherty` has `.doc` in it, so nobody was
  asked to sign in.
- The list had moved out of the page and into a layout, and the layout did not
  ask who was there. The page inside it did. That does not help: Next draws a
  layout and its page at the same time, and sends each as it is ready.

**Why no test saw it.** The private copy the tests run on skips sign-in, so
that they can get in. 643 tap checks, and none of them was a stranger.

**The rules.**
- **An address is a file only when it ENDS like one** (`middleware.ts`). One
  that is not there gets a plain "Not found" (`lib/no-such-file.ts`).
- **Every page and every layout asks for itself, first**:
  `await signedInOnly()` (`lib/signed-in.ts`), before it reads anything. The
  rebuild had taken that line off five pages, because "the gate does it".
  `__tests__/second-lock.test.ts` fails when one is missing.
- **Before a release, be a stranger.** Build with the real sign-in code, open
  every page and odd addresses with no sign-in, and search the answers for
  names from the database. Then do it again with the gate taken out. That run
  now finds nothing, in 2,771 tries each way. On the faulty version it found
  sellers' details 162 times, and 607 times with no gate.
- **An "error" page is not an empty page.** Read what was sent, not what is
  on screen.
- **Read the live logs in the first minutes.** What gave it away was an odd
  line about sign-in, on a script that did not matter.

## 2026-12-26 — Going over every page: what was broken, and nobody had said

Every page of the dashboard was used by hand on a finished build, with
made-up sellers: a slow signal, no signal, fast taps, a full database and an
empty one. None of what follows had raised an alarm.

**The wrong seller's messages.** Tap one seller in the Inbox, then another
before the first has loaded: the first one's messages came up under the
second one's address. 32 times in 40 on a slow signal. Next 15.5 puts a late
answer on screen even after you have left that page.
- Mended when the app is built (`apps/app/next-late-answer.cjs`). A wrong
  reply to a seller is a privacy problem, so this is the one to check first
  after any change of Next.

**A save that never went, and nobody was told.** Press Pass on a scouted home
while the page is being read again, and nothing was saved: 4 of 4 times. The
button was dead after it. Next does pages and saves in one queue, and a save
asked for at that moment was put behind something already taken out of it.
- Mended when the app is built (`apps/app/next-lost-save.cjs`). Next has it
  from 16.3.

**No signal, no page.** An open conversation looked for new messages every 20
seconds. With no signal that look failed, and Next answers a failed look by
opening the page afresh: "No internet", with what you were reading gone.
- Mended the same way (`apps/app/next-lost-signal.cjs`).

**Pages drawn twice.** On a busy computer 1 load in 5 was quietly drawn a
second time, one copy under the other, and taps on one did nothing.
- When part of a page is still to come, React starts its parent again and
  looks for `<main>` among `<main>`'s own children. The page now sits one
  step inside it (`Inside`, in `components/shell/page-area.tsx`). Do not
  remove it.

**Saved, but nothing moved.** Press Undo in a notice after moving to another
page: it was saved, and the screen stayed as it was. Next redraws a page
after a save only when that page holds the action.
- A button in a notice goes through `thenLookAgain`
  (`components/look-again.tsx`).

**"That did not save", next to "Saved.".** A save failed, you pressed the same
button again, and it worked. What went wrong the first time stayed up for 20
seconds, still offering "Try again".
- What starts a save says so first (`tryingAgain`, in `components/notice.ts`),
  and that takes its own old failure down.

**Dealt with, and still on the list.** On a slow signal: tap Done, open
another page, come back before the save lands. The seller was still there,
because the list had been read a moment too early and nothing read it again.
- A save now notices that you have moved, and asks the page you are on to
  look again once it lands (`send`, in `components/saving.ts`).

**Two for one.** Double tap Pass on an auction lot and two were passed on: the
next one had moved up under the finger. On Scout the second half opened the
next home, and on Home it opened somebody's messages behind the question.
- One guard for the whole app now (`components/double-tap.tsx`).

**A list that stayed blank.** On a very busy computer, 1 page in 13 opened
with nothing in it: the words were there, and Chrome never drew them. It
loses a fade that is held at its end (`animation-fill-mode: both`) when the
page is busy as the fade finishes. 11 times in 144 before, 0 in 220 after.
- Our fades end with `backwards` (`styles.css`). `look.test.ts` checks.

**The first tap after a phone call.** Being signed in is a pass that lasts a
minute and is renewed by a timer, and a phone stops timers while you talk.
So "How did it go?" could answer "That did not save".
- Every save waits for a fresh pass first (`freshPass`, in
  `components/pass.ts`).

**Names in web addresses.** What was typed in Find went into the address of
the request, so sellers' names were in the server's log.
- What a person types goes in the body of a request, never the address.

**Things that said yes and did nothing.**
- A grant of probate could not be read at all: that code still called the
  closed Anthropic account. It goes through `@repo/ai/claude` now.
- A signed offer whose email failed was marked as sent. A held email that
  failed vanished from the list.
- "Convert to deal" wrote our own estimate over the offer on the card.
- The AI page's privacy switch never showed as on, though it was saved.
- Marketing drafts showed as empty boxes, and "Approve" changed nothing.
- Viewing times were an hour out in summer.
- The tours pointed at buttons that had gone. `tours.test.ts` checks every
  step now.
- **Rule:** after a save, show what the database or the email service
  answered, not what was asked for. And press the button.

**Two limits worth knowing.**
- Vercel turns away anything over **4.5 MB**, before our code sees it. Upload
  boxes check for 4 MB and say so.
- `redirect()` in a page that has a loading screen is not instant: the
  loading screen shows first, then it moves. A page that has moved for good
  goes in `MOVED`, in `apps/app/next.config.ts`.

**Rule for testing.** `pnpm dev` hides all of the first four. Test taps on
`next build` and `next start`, with the network slowed down and then off.

---

## 2026-12-25 — A mobile without its first 0 got no text

**What broke.** A seller sent the website form at 08:50 and typed their
mobile as "7700 900123" (made up here). Their card was made. No text went to
them, and nobody was told. On the card, Call would not have connected and the
WhatsApp button was missing.

**Root cause.** `ukMobileE164` returned null for ten digits that start with a
7, and null means "not a mobile, do not text". The form only checked for ten
digits. Each side was right on its own. We found it by asking the database
which enquiries had no text, not from any alarm.

**Rules.**

- Look at what people really type before writing a rule for it. 2 of the 38
  numbers we held had lost their first 0.
- One place mends a number: `withFirstZero` (`packages/database/phone.ts`).
  The forms use it when they save, and texts, Call, WhatsApp and the
  same-seller match use it when they read, so old cards work too.

---

## 2026-12-24 — The free database ran out, and an enquiry was lost

**What broke.** At 18:44 UTC Neon began refusing every query: `53000`,
"Your account or project has exceeded the quota". We were on its Free plan,
which stops the database once the month's allowance is used, until the next
billing month or an upgrade. The dashboard, the website forms, the tracking
pages and every cron stopped together. No data was deleted.

At 19:57 someone who came from a Google search filled in the whole seller
form and pressed send four times. They saw "That didn't go through" and
left. Their name, phone and email reached our server each time, and we kept
none of it. We found out at about 21:30, while checking something else.

**Root causes.**

- Nothing was watching the allowance. Likeliest cause, worked out from the
  schedule and not proven: jobs every half hour keep the database awake for
  about half of every hour, and the every-minute text job (20 Dec) keeps it
  awake from 8am to 9pm. Together that is more than the 100 compute hours
  the Free plan gives.
- When a save failed, the form gave up. There was no second place to put it.
- The watchdog ran every hour and could not say so. Its cards live in the
  same database.
- Each refusal ended with Neon closing the line. The driver reports that as
  an `error` event, nobody was listening, and Node stops the whole process
  for that. So one failed visit took down everything else that server was
  doing (exit status 129).
- A text that could not be stored was filed as "Twilio sent it twice". The
  code caught every error and meant only one, the unique clash (`P2002`).

**Rules.**

- A form or webhook that takes a person's details must have a second way
  out. Ours is an email to both founders: `rescueEnquiry`
  (`apps/web/lib/enquiry-rescue.ts`) and `sendSmsRescue`. The form says
  thank you only once that email is accepted.
- An alarm must not need the thing it watches. The watchdog checks the
  database first and emails (`apps/api/app/cron/_lib/database-down.ts`).
  `emailFounders` never touches the database: keep it that way.
- Catch the error you mean, never any error.
- A free plan is a switch-off date. For each service the site cannot run
  without, `docs/HANDOVER.md` (where the money is being spent) gives the
  limit and what stops when we reach it.
- A database `Pool` in a server always gets `surviveHangUps`
  (`packages/database/survive-hang-up.ts`).

---

## 2026-12-24 — The tap was saved, and the screen did not move

**What broke.** Found on a finished build, just before one list and one
thread went live. Tap a seller in the Inbox and their thread did not open.
Send a message and it did not show for 6 to 20 seconds, with the box greyed
out. 13 of 16 taps. The save itself always worked. In `pnpm dev` it never
happened, so every browser check had passed there.

**Root causes.**

- The React inside Next 15.5 drops a wake-up that arrives while it is
  drawing (facebook/react#35821, fixed in #36134, in Next from 16.3). The
  screen then waits until something else on it changes. It can happen on any
  page behind a `loading.tsx`, and that is every dashboard page.
- One Undo had a second cause. A server action called from a page that does
  not own it (a toast that outlives its page) is saved, but Next sends back
  no new screen.

**Rules.**

- Check taps on a finished build (`next build`, then `next start`), not only
  in dev.
- The first fix is React's own line, put in when the app is built
  (`apps/app/react-missed-update.cjs`). It stops the build if React's code
  moves, so a Next bump cannot lose it quietly. Delete it on Next 16.3 or
  later.
- An Undo that can be tapped from another page ends with `router.refresh()`,
  or uses an action the shared layout already owns (`recordOutcome`,
  `undoLastOutcome`).

---

## 2026-11-28 — The journey stand-in pages 404'd for a month

**What broke.** The four `/journey/<name>` stand-in pages (offer letter,
deal timeline, viewing booking, save the sale) returned 404 on the live
site from the day they shipped, 24 Oct. A tracking audit found it on
26 Nov. Nothing errored: not the build, not the types, not the browser.

The tags were not dead. A 404 still renders the root layout, so the
consent component ran inside the hidden frame and loaded what the visitor
had allowed. On a production build of the broken code, GA sent a page view
for `/journey/save-the-sale` with the title "404: This page could not be
found." and the referrer cut to our origin. So rules on the URL could
still match; anything that reads the page title saw "not found". Not
checked inside the ad accounts.

**Root cause.** The list of names (`JOURNEY_STAND_INS`) lived in
`components/cookie-consent.tsx`, a `'use client'` file. The route
(`app/journey/[page]/page.tsx`) is a server file. A server file that
imports a value from a client file gets a placeholder: fine to pass on to
a client component, empty if you read it. `Object.values(placeholder)` is
`[]`, so `generateStaticParams` returned no pages, and with
`dynamicParams = false` every name was a 404.

**Rules.**

- A value that server code reads lives in a plain module, never in a
  `'use client'` file. Client files import it from there
  (`apps/web/lib/journey-stand-ins.ts`).
- A route whose only pages come from `generateStaticParams` fails the
  build when the list is empty.
- After a new public route ships, check its status code on the live site.
  A page that renders is not proof: this one rendered, as a 404.

---

## 2026-10-03 — The marketer ran every day for three weeks and produced nothing

**What broke.** From 12 Sep every LinkedIn basket, paid-ad set, solicitor
and agent outreach draft failed with
`all_providers_failed: Invalid prompt: messages must be an array of CoreMessage or UIMessage`.
The morning briefing failed with `all_providers_failed: Not Found`. The
crons fired on schedule and logged healthy-looking AgentEvents
("0 drafts"), so nothing looked dead. The founder noticed because the
queue stayed empty after the OpenRouter key went live.

**Root causes.**

- `cacheSystemPrompt` turned the system message into a text-part array
  (to place a `cache_control` block). AI SDK 4.1's CoreSystemMessage
  schema allows only a string. The SDK threw before any provider was
  called, so the error was not a provider error and the fallback chain
  could not help. Every long-prompt feature hit it; short-prompt features
  (IG captions) never did, which hid the pattern.
- The `morning_briefing` route pinned OpenRouter hosts (DeepInfra,
  Fireworks, Together) for PII reasons but left the model at the Haiku
  default. No pinned host serves Claude, so OpenRouter answered 404, and
  404 was treated as fatal, so the chain never ran.

**Rules.**

- Prompt shaping lives in `packages/ai/prompt-shape.ts`, which has no
  `server-only` import so it is tested against the SDK's own validator.
  A regression test keeps the rejected shape rejected.
- Cache breakpoints go on the message (`providerOptions`), never inside a
  content-part array.
- Host pins resolve per model (`prefsForModel`): a Claude id under a
  third-party pin is re-pinned to Anthropic's own endpoint.
- 404 from a provider is recoverable: the chain walks on and the
  `_via_fallback` row says who answered.
- "0 drafted" every day is a failure signal, not a quiet week. When a cron
  that exists to produce things produces zero for a fortnight, open the
  LlmCallLog rows for its features before assuming there was nothing to do.

## 2026-10-03 — PropertyData: five things the API docs said we had wrong

**What was found.** The founder shared PropertyData's AI-readable API
documentation (69 endpoints; condensed copy now at
`docs/setup/propertydata-api-reference.md`). It carries no response shapes,
so nothing in the 2026-09-17 rewrite changes — but it did show five things
the client had wrong, one of them a licence breach.

- **Caching over the licence limit.** PropertyData allows a response to be
  held as current data for **60 days from retrieval**, on any plan, at any
  price. Six endpoints cached for 90 days, in memory and in Postgres
  (`PropertyDataCache`). Every TTL is now clamped to 60 days in
  `fetchPropertyData`, and a durable row is held to its real age: the Postgres
  adapters return `storedAt` (`updatedAt`) and the client evicts a row older
  than 60 days on read, whatever TTL it was written with. Dated snapshots
  (`AvmSnapshot`, a lead's `snapshot` with `fetchedAt`) are fine — the licence
  allows history indefinitely as long as it is never presented as current.
- **`/listings` is not a PropertyData endpoint.** It sat in the client with a
  made-up schema and no callers. Removed.
- **Credit estimates were 2-3× too high.** Nearly every endpoint is 1 credit;
  `/freeholds`, `/sourced-properties`, `/planning-applications` and
  `/national-hmo-register` are "1 per 10 results" (`creditsFor` now logs the
  real cost, from `api_calls_cost` where the body carries it); `/george` is 10,
  not 5. The spend log and `docs/setup/propertydata.md` budget maths were
  overstating by about double.
- **429 ignored `Retry-After`, and 503 was never retried.** Both are documented
  "wait, then try again" statuses (X14, X20) with a `Retry-After` in seconds.
  `requestPropertyData` now honours it (capped at 30 s) for exactly one retry,
  shared by the client and the raw `/sourced-properties` probe.
- **The key went in the URL.** The docs accept `Authorization: Bearer`; the
  client now sends that and the URL carries only the query, so a logged URL or
  an echoed error can never leak it.

**Tenure: probed the `/uprns` → `/uprn-title` → `/title` chain (~9 credits).**
`/title` wants the parameter **`title`**, not `title_number` — the latter is
silently ignored and answers 404 "Title not found" (code 801), which is
charged. Shapes, from DL2 3JP (house) and W14 9JH (block of flats):

- `/uprns?postcode=` → `data[]` of `{ uprn, address, addressParts{primary,
  street, town, postcode}, lat, lng, classificationCode ("RD06"),
  classificationCodeDesc ("Flat") }`, 10 rows per call (`api_calls_cost: 1`;
  pagination param not yet found — DL2 3JP has ~34 properties).
- `/uprn-title?uprn=` → `data: { uprn, title_count, title_data[]{
  title_number, title_class } }`. A flat's UPRN maps to the BUILDING'S
  freehold title, not its own leasehold title.
- `/title?title=` → `data: { class, estate_interest, ownership{type, details?
  {owner, company_reg, owner_type, owner_address, date_added}}, plot_size,
  polygons[], leaseholds[] (child leasehold title numbers), parent_freehold,
  parent_freeholds[], uprns[], registeredLeases[], distinctLeases[] }`.

So: **tenure class is reachable** (a title's `class` says freehold or
leasehold; a freehold with `leaseholds[]` and several `uprns[]` is a block of
flats), and **corporate ownership is reachable** (name + company number —
personal data, we are the controller). **Lease length is not**:
`registeredLeases` and `distinctLeases` were empty on every title probed,
including the leasehold one. The short-lease screen still has no source;
`getTenureByPostcodeResult` stays on the honest "unavailable" path. Nothing is
wired yet — a per-property chain costs 3+ credits and needs a founder call.

**Rules (additive).**

- **60 days is the ceiling for anything served as current.** New TTLs above it
  are clamped, not honoured. If a figure must live longer, store it as a dated
  observation, not in the cache.
- **The spend log reports what the API bills.** New endpoints take their
  credit figure from the reference doc; "per N results" endpoints use
  `creditsFor`.
- **Before adding an endpoint, check it exists** in
  `docs/setup/propertydata-api-reference.md`. Then probe it:
  `scripts/propertydata-probe.mts --raw <endpoint> --params k=v`. A wrong
  parameter name is free and self-describing; a 404 is not free.

## 2026-09-17 — PropertyData: the eleven schemas rewritten from real responses

**What was done.** Follow-through on the 2026-09-12 entry below. The probe
(`scripts/propertydata-probe.mts --postcode "DL2 3JP"`, ~30 credits) captured
one real body per endpoint; every schema, `hasContent` and reader in
`packages/property-data/src/propertydata.ts` was rewritten from those files,
and each endpoint now ships with a fixture test of its saved response
(`src/__tests__/propertydata-shapes.test.ts`, fixtures in
`src/__tests__/fixtures/propertydata-responses.ts`). The `SCHEMA DRIFT` log
lines should stop; the responses now cache, so credits per cron run drop.

**What the API actually sends — and what we had assumed.** None of the eleven
carries a `result` object. Beyond that, four assumptions were simply false:

- `/demand` has **no 0-100 score**. It publishes a text `demand_rating`
  ("Balanced market"), `days_on_market`, stock and turnover figures. We do not
  map the rating to a number; the preflight temperature now leans on growth.
- `/freeholds` has **no addresses, no tenure, no lease lengths**. It returns
  freehold title polygons with a `leaseholds` count each. Per-address tenure
  therefore has NO source: `getTenureByPostcodeResult` reports `failed` with
  the reason, spends nothing, and the preflight keeps routing to a person
  ("short-lease screen NOT performed"). The titles are exposed as
  `getFreeholdTitles` so nothing is wasted.
- `/floor-areas` is in **square feet** (`square_feet`), not the m² the reader
  assumed, and carries no bedrooms or property type. Converted once at the
  boundary; the type+bedrooms matching path is gone because it could never fire.
- `/agents` has **no phone or website**. It ranks agents per portal by live
  instructions (`units_offered`) with branch towns.

Also: `/energy-efficiency` returns JSON again (the "retired, returns HTML"
note in the 2026-08 entry below is out of date); `/growth` is a tuple array of
yearly rows with no forecast; `/yields` and `/growth` percentages and
`/council-tax` pound figures arrive as **strings**.

**Rules (additive to 2026-09-12).**

- Every PropertyData reader is typed. No caller reads the raw body — the
  `.result` reach-ins in `signals.ts`, the prospecting cron, scouting and the
  snapshot builder are gone. Add a field to the reading, not to the caller.
- A field the API does not publish stays on the public type as `null` with a
  comment saying so (e.g. `demandScore`, `medianPricePence`, `forecastGrowthPct`)
  so persisted snapshots and their readers keep their shape. Do not fill it
  from a look-alike.
- Not probed, still on the old `result` shape: `/valuation-sale`, `/listings`,
  `/account/credits`, `/demographics`, `/george`. They were not in the
  production drift logs, but they were also written from memory. Probe before
  trusting.

## 2026-09-12 — One empty Anthropic balance took four features down for days

**What broke.** Deep appraisal, the auction/lead photo screener, the morning
briefing and the marketer all failed from ~9 Sep with `Your credit balance
is too low to access the Anthropic API`. Nobody noticed until the founder
asked why the batch tool "wasn't running" — which turned out to be an
unrelated spreadsheet overflow (PR #111). Two separate outages, one visible
symptom.

**Root causes.**

- `isRecoverableProviderError` treated every 4xx except 429 as fatal.
  Anthropic reports an empty balance as HTTP **400**, so the OpenRouter
  fallback never ran.
- The fallback chain named `anthropic/claude-sonnet-4-5` (hyphen).
  OpenRouter's id is `anthropic/claude-sonnet-4.5` (dot). Even with a key
  set, the chain would have 404'd.
- Three features bypassed `@repo/ai` and called the Anthropic SDK directly
  (deep appraisal, WhatsApp parser, photo screener): no routing, no
  fallback, no `LlmCallLog` row — so the usage dashboard showed nothing
  wrong.

**Rules.**

- Every LLM call goes through `@repo/ai/claude`. No direct SDK imports in
  packages or apps. `hasLlmProvider()` replaces `if (!ANTHROPIC_API_KEY)`.
- Billing/quota errors are recoverable (`isBillingError`). A provider with
  no money is the textbook case for trying the next one.
- Model ids are verified against the provider's live list before they are
  written into code or the routing table (`scripts/llm-bakeoff.mts --list`).
- Routing is OpenRouter-first with Anthropic direct and two open-weight
  models behind it (`docs/LLM-ROUTING.md`). Set `OPENROUTER_API_KEY` on
  **both** Vercel projects.

## 2026-09-12 — PropertyData: eleven endpoints never returned a value

**What we found.** While reading the api logs for the outage above: every
call to `/demand`, `/flood-risk`, `/agents`, `/sold-prices`, `/yields`,
`/growth`, `/council-tax`, `/floor-areas`, `/prices-per-sqf`, `/freeholds`
and `/energy-efficiency` ends in `SCHEMA DRIFT — response validated but
carries none of the expected fields`. The logged top-level keys
(`status, postcode, postcode_type, data, process_time`, or `demand_rating`,
`flood_risk`, `known_floor_areas`, `council_tax`…) show the API returns
its fields at the **top level** or under `data`, while our Zod schemas
read everything from a `result` object that does not exist. The drift
guard (added with the durable cache) is doing exactly its job; the
schemas were written from memory, not from a response, and have never
matched. The credits are still spent on every run.

**Not fixed here — on purpose.** propertydata.co.uk is unreachable from
the build sandbox, and the inner shapes (what is inside `data`) cannot be
verified from the logs. Guessing them would repeat the original mistake.
`scripts/propertydata-probe.mts` captures one real response per endpoint
(~30 credits) and prints the shape against what the code expects; the
schemas get rewritten from those files, with a fixture test each.

**Rule.** A PropertyData schema is written from a saved real response and
ships with a fixture test of that response. `hasContent` must name a field
that the saved response actually carries.

## 2026-08-29 — Keyhole shipped with its premise un-challenged (process, not prod)

**What broke.** Nothing in production — the framing. Keyhole Phase 0 was
designed, approved and BUILT in one day as a "free tool that quietly routes
leads to us". The founder's own legal research, run hours after the ship,
showed the core loop was mis-aimed: executors carry personal liability
(devastavit) for under-selling, so a tool that reads as a nudge toward a
cash buyer is precisely what its risk-averse audience must reject. The
pitch, CTA and PRD were pivoted the same day (written offer as EVIDENCE
for the decision file). No pilot ever saw the wrong version.

**Why it slipped through.**

- The thread was already in our hands. The PRD's own risk list said
  "professionals are skeptical of anything that looks like a sales funnel
  disguised as a tool" and flagged SRA/RICS conflicts — and the assistant
  filed those as bullets to mitigate instead of pulling the thread before
  writing code.
- "Yes, do all three" was treated as the LAST checkpoint rather than the
  trigger for one more question. Momentum beat interrogation.
- The uncertainty that WAS flagged (referral volume unproven, kill-gate
  set) was about scale, not mechanism. The kill-gate would have measured a
  mis-aimed product failing slowly instead of catching the aim.

**Why the cost stayed low (keep these mitigations).**

- Everything shipped dark: noindex, closed pilot, zero outreach. The wrong
  pitch never reached a professional.
- The build itself was framing-neutral (public data, no valuation, opt-in
  panel) — the pivot cost was copy and docs, not code.

**Rules (do not repeat).**

- **Challenge before building.** On anything strategy-shaped (new product,
  new audience, new channel), founder approval triggers ONE more message
  before code: the strongest case against, the assumption that kills it,
  and who hates this and why. Build on the second yes. It costs one
  message, not a week.
- **Interrogate the mechanism, not just the volume.** "Will enough people
  use it" is a different question from "does the value loop survive
  contact with this audience's incentives and duties". Ask both.
- **Strategy builds ship dark until the premise survives one real user.**
  Noindex, no outreach, no announcements beyond the founders. This rule
  is what made this incident cheap; it is not optional next time.

## 2026-07-17 — Scout produced 0 leads (self-inflicted)

**What broke.** The daily scout returned 0 leads on 2026-07-17. Two regressions,
both introduced the same day in one commit (41bac89, "multi-list sourcing +
typed prices-per-sqf"):

1. **Wrong response shape assumed.** The new multi-list `/sourced-properties`
   tags each property with the lists it matched. I declared the schema as
   `lists: string[]`. PropertyData actually returns `lists: {id,name}[]`
   (objects). Every response failed Zod validation, so the call returned an
   empty array. Verified in prod logs: `"Expected string, received object"` ×N.
2. **Removed an accidental rate-limit guard.** Collapsing the old six-call loop
   removed the 2.7s sleeps that were *also* spacing out the per-seed calls.
   Consecutive seeds then tripped PropertyData's `4 calls / 10s` limit (`429
   X14`).
3. A companion change, `type` on `/prices-per-sqf`, was rejected by our plan
   (`422 Invalid filter: type`) and silently returned null on every appraisal.

**Why it slipped through.**

- I built the schema from the **feature announcement text**, not the real API
  response or the docs' field types. "Tagged with its lists" was read as
  strings.
- `packages/property-data` has **zero tests**, and `tsc` cannot catch an
  API-contract mismatch (a self-consistent-but-wrong schema type-checks fine).
- Two PropertyData changes shipped **together, untested against a real
  response**, on the single most important cron.
- The pre-push build hook was skipped (`--no-verify`); it would not have caught
  this anyway, but the habit removes the last gate.

**Rules (do not repeat).**

- **Never infer an external API's response shape from marketing copy.** Capture
  one real response (a saved JSON fixture) and build the schema/parse against
  it. If you cannot capture one, do not ship the change.
- **Any change to a PropertyData call ships with a fixture-based unit test** in
  `packages/property-data` asserting the parse against a real captured payload.
  The package having no tests is itself a standing risk — the money and the
  lead flow run through it.
- **Do not change more than one external-API call per commit.** One call, one
  test, one deploy, one observed run.
- **Rate limiting lives in the client, not in accidental sleeps.** If a caller
  relies on a sibling's `setTimeout` for spacing, that is a latent bug. See the
  open item: a single global throttle in `fetchPropertyData` (≤4 calls / 10s
  per key) so no caller can trip `X14`.
- **After any scout/appraise change, watch the next real run's logs** (or
  trigger one manually) before calling it done. Heartbeat-green is not
  lead-green: the 07-17 scout heartbeat succeeded while returning 0 leads.

**Response.** Reverted `propertydata.ts` to its known-good pre-experiment state
(cd921d1) to restore the scout immediately, rather than ship a second in-place
fix untested. The improvements will be re-attempted behind a captured-response
test.

---

## Standing hazards found while investigating (pre-existing, not yet fixed)

These predate the incident above and explain why the pipeline degraded even on
"good" days. Tracked here so they are not lost.

- **`lead-appraise` has been timing out (504) since ~2026-07-13.** It does ~15
  PropertyData calls per lead × 8 leads with insufficient spacing, hits `429`
  repeatedly, and exceeds the 300s function limit, so it never records a
  heartbeat and the watchdog fires daily. Root fix = the global client throttle
  above, and/or fewer calls per lead.
- **API changes / deprecations biting live calls:**
  - `/valuation-sale` returns `400 Missing input: property_type` — we send
    `type`; the endpoint now wants `property_type`. The AVM sale cross-check has
    been failing. (Verify the exact param against the docs before changing —
    that is the whole lesson above.)
  - `/energy-efficiency` (EPC) returns HTML, not JSON — the endpoint was retired
    (May 2026). We fall back to "unavailable", so EPC never contributes.
  - `/hmlr-hpi` returns `404` — we fall back to **synthetic** HPI, which then
    feeds the AVM. Silent use of synthetic data in a real valuation is a Bet-2
    ("never silently guessed") violation.
- **`/valuation-sale`'s `internal_area` unit is UNCONFIRMED.** Nothing in this
  repo establishes whether PropertyData wants m² or sqft, and the two available
  conventions disagree: `/floor-areas` returns `total_floor_area` in m² (it is
  the EPC register), while the price endpoints are sqft-denominated
  (`/prices-per-sqf`, the `sqf` field on `/sourced-properties`). The gap is
  10.76×, and this AVM carries 15-20% of `pointEstimate`. Both callers now pass
  **m²** and the parameter is named `internalAreaSqm` — previously
  `base-valuation` sent m² and `getPropertySnapshot` declared sqft into the same
  field, so one was definitionally wrong. Founder/ops action: confirm the unit
  against PropertyData's /valuation-sale docs and convert in
  `getPropertyDataValuation` if it wants sqft. Do not change it on a hunch.
- **`ANTHROPIC_API_KEY` is not set in the `bellwood-api` production env** — the
  photo-condition vision screen is skipped entirely, so condition inference is
  off. Founder/ops action: set the key in Vercel.
- **London Gazette `/all-notices` returns HTTP 500** — the probate source (a
  primary target segment) is silently skipped. Needs a check of whether it is
  their outage or our stale query.
- **The watchdog works; the response loop does not.** 24 founder actions
  pending, 0 resolved in 7 days, many of them duplicate "cron gone silent"
  alerts. Alerts that pile up unread are the same as no alerts. Consider
  deduping repeat alerts and a weekly "unresolved criticals" digest.

**Meta-rule:** graceful degradation (skip a failed source, fall back to
synthetic) keeps the cron alive but **hides** rot. Every silent fallback should
raise exactly one deduped founder action so a human decides whether to accept
it, not discover it weeks later.
