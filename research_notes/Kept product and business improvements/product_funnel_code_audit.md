# Kept seller product and funnel: code audit (state of the repo, 8 Dec 2026)

Scope: public site and enquiry funnel (`apps/web`), ChatGPT/Claude plugin (`apps/plugin`, `packages/kept-tools`), and the hand-off into the founder dashboard (`apps/app`, crons in `apps/api`).

How to read the citations: every source is a repo-relative path with line numbers, read at HEAD `d53a512` ("Pipeline cards: where they came from, and a Remove button (#201)"). This was a read-only code audit. Nothing was run against the database, PostHog, Vercel or any live service, so anything about live behaviour or volumes is marked as an inference or a gap.

Impact tags: **[P1]** likely to move enquiries, seller trust or founder time most; **[P2]** worth doing; **[P3]** tidy-up.

---

## 1. What is the exact seller journey from landing page to enquiry to call booking to offer? Where is friction?

### Takeaway
The front half (landing page, 4 or 5 step form, instant reply, acknowledgement email with a booking button, track page) is built and coherent. The back half is thin: there is no phone or WhatsApp route in, the offer step has no seller-side tooling (the signed-offer flow only runs for the hidden agent form), and the seller cannot accept an offer anywhere on the live site.

### Cited Findings

**The journey as coded**
- `/` redirects (temporary) to `/sell`; `/instant-offer` redirects permanently to `/sell` — `apps/web/app/[locale]/(home)/page.tsx:1-10`, `apps/web/app/instant-offer/page.tsx:1-9`.
- `/sell` hero carries a 5-step form: address, property (type + bedrooms), condition and timing, situation (+ optional asking price and notes), contact — `apps/web/components/home/offer-form.tsx:124-130, 246-512`.
- The six situation pages carry a 4-step form (the page already knows the situation): address, property, condition and timing (+ optional asking price), contact (+ optional notes) — `apps/web/components/home/situation-offer-form.tsx:90, 197-399`.
- Required fields: an address containing a full UK postcode (regex), property type, situation (homepage only), name, email. Everything else is optional, including phone — `apps/web/components/home/offer-form.tsx:73, 264-271, 323-326, 433-436, 488-497`; server schema `apps/web/app/api/quote/route.ts:44-86` (phone optional at line 71).
- `POST /api/quote`: IP and per-email rate limits, Zod validation, saves a `QuoteRequest` with status `processing`, saves the lead source, schedules the pipeline card, fetches the booking link, records the "We have your details" timeline event and email, then replies at once with `{ quoteId, trackUrl, booking }`. Pricing runs in the background — `apps/web/app/api/quote/route.ts:521-569, 598-620, 626-638, 719-725, 731-756`.
- The reply is instant by design: pricing used to run first and a seller watched "Sending…" for about 25 seconds — `apps/web/app/api/quote/route.ts:194-198`.
- Thank-you state: "Thank you. We will be in touch." plus the 24-hour, Monday to Friday promise, and a "Book a call" button if a booking page is switched on — `apps/web/components/home/offer-form.tsx:220-239`, `apps/web/components/book-call-link.tsx:29-67`.
- Acknowledgement email: title "We have your details", a "Book a call" button, and a "Live timeline" link to `/track/<token>` — `apps/web/app/api/quote/route.ts:497-519`, `packages/deal-updates/src/email-templates.ts:142-167`.
- Call booking is a Google Calendar appointment schedule. The half-hourly `google-sync` cron reads the calendar and logs a booking only when a guest's email exactly equals one enquiry's email; no match is ignored and nothing is stored — `docs/BOOKING.md:15-20, 35-48`.
- Track page: property address as the heading, an offer card only after a person has sent the offer, a "Your call is booked" card, a booking card, a timeline of past events, and a reply form — `apps/web/app/track/[token]/page.tsx:113-146, 173-228, 241-285, 309`.
- Viewing: a token-gated field-partner viewing report exists, and booked viewings put an "Offer due" marker in Google Calendar two working days later — `apps/web/app/viewing/[token]/page.tsx:1-3`, `apps/app/app/(authenticated)/settings/google/page.tsx:53`, `apps/app/app/actions/network/viewings.ts:15`.
- Offer: the founder presses "Generate offer" on the deal. It runs the AVM, freezes the snapshot, writes `ourOfferPence` and a `DealActivity` row, and stops there. No letter, no email, no seller timeline event — `apps/app/app/actions/deals/generate-offer.ts:30-45, 86-93, 125-155`.

**Friction and dead ends**
- **[P1] No phone number, WhatsApp link or callback request anywhere on the seller site.** A search of `apps/web` for `tel:`, `wa.me` and phone numbers finds only a placeholder in the hidden agent form and `mailto:` links — `apps/web/app/agents/components/agent-quick-form.tsx:267`, `apps/web/components/site-footer.tsx:67-75`, `apps/web/app/track/[token]/page.tsx:299-305`. The only inbound routes are the form and an email address in the footer.
- **[P1] The form's failure message is a dead end.** It says "Try again, or email us and a person will pick it up within 24 hours" but shows no address and no link — `apps/web/components/home/offer-form.tsx:211-215`, `apps/web/components/home/situation-offer-form.tsx:183-187`. A rate-limit reply (429) and a validation reply (400) show the same message — `apps/web/components/home/offer-form.tsx:203-206`.
- **[P1] A seller cannot accept an offer on the live site.** The only caller of `POST /api/quote/[id]/accept` is the old chat flow, which no page imports — `apps/web/app/instant-offer/components/chat-flow.tsx:778`, `apps/web/app/api/quote/[id]/accept/route.ts:11-21`. The track page's offer card shows the figure and the lock date with no accept button — `apps/web/app/track/[token]/page.tsx:173-194`. Acceptance is recorded by the founder by hand — `apps/app/app/actions/quotes/update.ts:17`.
- **[P1] The written-offer tooling only runs for the hidden agent form.** The signed-PDF draft and "Approve & Send" flow selects `source: 'agent_quick_form'` only — `apps/api/app/cron/quote-ops/route.ts:13, 43-45`, `apps/web/app/api/quote/route.ts:342, 415-431`. The agent side is switched off — `apps/web/lib/public-sections.ts:16`. The track page's offer card needs an `offer_sent` event written by that flow — `apps/web/app/track/[token]/page.tsx:113-118`, `packages/quote-ops/src/send-signed-offer.ts:115`, `packages/deal-updates/src/constants.ts:1-11`. The founder's email button opens a Gmail draft with only the recipient and subject filled in — `apps/app/app/(authenticated)/deals/[id]/email-buttons.tsx:10-16, 43-47`.
- **[P2] Form inputs have no `autoComplete`, no `inputMode`, and no `<form>` element.** A count of `autoComplete|inputMode|<form|onSubmit|onKeyDown` in both seller forms returns 0 — `apps/web/components/home/offer-form.tsx`, `apps/web/components/home/situation-offer-form.tsx`. Every button is `type="button"` with an `onClick` — `apps/web/components/home/offer-form.tsx:261-276, 484-504`. The asking-price box is `type="text"` — `apps/web/components/home/offer-form.tsx:411-419`.
- **[P2] No address lookup.** The first field is one free-text box, "House number and postcode", checked only by a postcode regex — `apps/web/components/home/offer-form.tsx:252-271`. Whatever is typed becomes the stored address, the email subject, and the track page heading — `apps/web/app/api/quote/route.ts:609-610`, `packages/deal-updates/src/email-templates.ts:124-130`, `apps/web/app/track/[token]/page.tsx:165`.
- **[P2] Phone is optional and unchecked, yet the next step is a call.** The dashboard's Call and WhatsApp buttons need a number — `apps/web/components/home/offer-form.tsx:464-472`, `apps/app/app/(authenticated)/deals/[id]/contact-panel.tsx:129`, `apps/app/lib/pipeline-stages.ts:103-117`.
- **[P2] The thank-you screen does not say an email has been sent, and does not show the track link** even though the API returns `trackUrl` — `apps/web/app/api/quote/route.ts:755`, `apps/web/components/home/offer-form.tsx:209, 220-238`.
- **[P2] Form state lives in memory only, and contact details are the last step.** A reload loses everything, and a seller who leaves at steps 2 to 4 leaves nothing behind — `apps/web/components/home/offer-form.tsx:133-148, 449-512`.
- **[P2] On phones the `/sell` form sits below the photograph.** The photograph (44vh, minimum 280px) is placed between the headline and the form on purpose (Sep 2026 mobile review), so the form starts roughly a screen down — `apps/web/app/sell/page.tsx:246-251, 284-296, 307-308`. The call-to-action stays reachable: `/sell` has a sticky header with "Get started", and situation pages have a fixed bottom bar — `apps/web/app/sell/page.tsx:215, 232-235`, `apps/web/components/situation-landing.tsx:335-346`.
- **[P2] Track page details.** Back link points at `/instant-offer` (a redirect); times use `toLocaleString('en-GB')` with no time zone while a UK formatter exists for the booked call; "refresh any time" with no auto-refresh; no list of upcoming steps; contact is hard-coded `sam@wearekept.co.uk` — `apps/web/app/track/[token]/page.tsx:151-156, 183-186, 236-238, 277-280, 299-305` and `132-135` (`formatUkTime`).
- **[P3] Property type "Other" is priced as terraced** in the public quote path — `apps/web/app/api/quote/route.ts:184-186`. The deal path logs the assumption; the quote path does not — `apps/app/app/actions/deals/generate-offer.ts:47-51, 148-151`.
- No slow-page evidence found: `/sell` and the situation pages are static with `revalidate = 300`, and the hero image is prioritised — `apps/web/app/sell/page.tsx:9, 287-294`, `apps/web/app/probate/page.tsx:4`.

### Inferences
- The largest single enquiry lever in the code is probably a second way in (click-to-call, WhatsApp link to the founder's own number, or "ask us to call you" with just a name and number). Executors and people under stress often prefer to talk, and the site's own copy leans on "Anthony answers himself". A `wa.me` link is the founder's own WhatsApp, not an unofficial client, so it fits the Nov 2026 decision.
- The offer step is where the public promise is most specific ("written offer within two working days of viewing, binding on Kept for a week") and where the tooling is weakest. Re-using the existing PDF render and Approve & Send flow for seller enquiries (still approved and sent by a person) would save founder time and make the track page's offer card and week-long lock actually appear for sellers.
- An "Accept this offer" button on the track page (token-gated, the API already exists and is rate-limited) would close the loop without breaking any founder rule: the figure is only shown after a person sends it.
- `autoComplete` (`name`, `tel`, `email`, `postal-code`), `inputMode="numeric"`, and a real `<form>` so the phone keyboard's Go key works are small changes with a known effect on mobile form completion.
- Time-zone inference: Vercel functions run in UTC, so track-page times and the offer's "Locked until" would read an hour early during British Summer Time. Not confirmed on the live site.

#### Ranked shortlist across the whole audit (impact on enquiries, trust, founder time)
1. **[P1] Website enquiries are filed as "Talking", not "New", and send no "call now" alert** (section 4). Risk to the 24-hour promise.
2. **[P1] No phone, WhatsApp or callback route on the site; the error message is a dead end** (this section).
3. **[P1] Trust gaps: no reviews or case studies, promised verification links are missing, the regulatory page has stale claims** (section 3).
4. **[P1] Offer step: no seller-side letter draft, timeline event or accept button** (this section, section 6).
5. **[P1] The "live timeline" does not move when the pipeline moves** (section 4).
6. **[P2] Mobile form basics: autocomplete, Enter key, numeric keypad, address lookup, phone prompt** (this section).
7. **[P2] Acknowledgement email says "Your cash offer is being prepared" and "Quote received"** (section 4).
8. **[P2] Meta leads get no acknowledgement, no booking link, no track page** (section 4).
9. **[P2] Missing pages: mortgage arrears and repossession, short lease, care and power of attorney, tenanted property; `/sell` has no FAQ structured data** (section 2).
10. **[P2] Measurement gaps: validation errors, call-to-action clicks, bookings made, time to first contact, later stages** (section 5).
11. **[P2] Founder repeats: blank Gmail drafts, "No answer" sets no follow-up, a booked call does not set the next step** (section 6).
12. **[P3] Delete dead code: old chat flow, `packages/mcp-server`, stale agent widget** (section 7).

### Gaps
- Real conversion rates per step, device split and drop-off points: needs PostHog (`sell_form_*`, `situation_form_*`), not readable from code.
- Whether the booking page is switched on for sellers today ("Show it to sellers" is a database setting) — `docs/BOOKING.md:26-27`.
- How offers are actually sent to sellers today (by hand in Gmail is the inference from the code; not confirmed with the founders).
- No real-device mobile test or page-speed measurement was run.

---

## 2. Which situation pages exist, and which seller situations or search intents have no page?

### Takeaway
Six situation pages exist on one shared template. The API, the plugin and the guide library all recognise more situations than the site has pages for; the clearest missing pages are mortgage arrears or repossession, short lease, a move into care (power of attorney), and a tenanted property or landlord exit.

### Cited Findings
- Pages: `/probate`, `/chain-break`, `/separation`, `/relocation`, `/problem-property`, `/your-situation`, plus `/sell`, `/guides`, `/about`, `/why-we-wont-buy-any-home` and two legal pages — `apps/web/lib/situation-content.ts:17-23`, `apps/web/lib/site-map.ts:26-76`.
- The intake API accepts `repossession` and `short_lease`, and the site's own taxonomy lists them, but no page and no form chip offers either — `apps/web/app/api/quote/route.ts:57-65`, `apps/web/lib/situations.ts:53-71`, `apps/web/components/home/offer-form.tsx:59-69`.
- The debt signpost was moved off the homepage "until the dedicated distress page is built" — `apps/web/app/sell/page.tsx:98-101`. It now lives on `/your-situation` and the won't-buy page — `apps/web/lib/situation-content.ts:390-392`, `apps/web/app/why-we-wont-buy-any-home/page.tsx:75, 284-289`.
- The plugin has a seventh situation, "A move into care, or a change in health", which lands on the catch-all `/your-situation` — `packages/kept-tools/src/situations.ts:70-76`. The plugin's sale plan covers power of attorney and care funding for that case — `docs/mcp/10-funnel.md:75`.
- `/your-situation` names "a change in health, a move into care, a landlord stepping back" in one sentence, with no page for any of them — `apps/web/lib/situation-content.ts:359`.
- The guide library already targets short lease, knotweed, major repairs, "cash buyers only" and unmortgageable homes, all pointing at `/problem-property` — `apps/api/app/cron/_lib/guides/evergreen-questions.ts:147-179`.
- Two guide topics point at the hidden methodology page, so their call-to-action box is dropped — `apps/api/app/cron/_lib/guides/evergreen-questions.ts:132-143`, `apps/web/app/guides/guide-article.tsx:139-140`, `apps/web/lib/public-sections.ts:17`.
- Separation and "something else" both submit situation `other`; only the trigger label in the notes tells them apart — `apps/web/lib/situation-content.ts:221-222, 353-354`, `apps/web/app/api/quote/route.ts:581-585`.
- The pipeline card's seller type has no value for problem property, separation or care, so those cards read "standard" — `packages/database/pipeline.ts:56-62, 294`, `packages/database/prisma/schema.prisma:46-53`, `apps/app/app/(authenticated)/pipeline/components/pipeline-board.tsx:157`.
- Structured data: situation pages emit FAQ and a minimal Organization (name, legal name, URL only) — `apps/web/components/situation-landing.tsx:34-53`. `/sell` has seven FAQs and imports no JSON-LD at all — `apps/web/app/sell/page.tsx:1-7, 168-200`.
- There are no location pages (town, county, postcode area) anywhere in the public IA — `apps/web/lib/site-map.ts:26-76`.

### Inferences
- Candidate pages, in rough order of fit with Kept's stated wedge: (1) mortgage arrears and repossession, written as an honest "talk to StepChange first, and here is when a sale helps" page; (2) short lease; (3) a move into care or selling under a power of attorney; (4) tenanted property or a landlord selling up; (5) inherited as a beneficiary rather than an executor; (6) a plain "sell my house fast" page for generic intent. Search volumes were not measured here.
- A "divorce" keyword variant matters: the page is titled "separation" while `/sell` says "Divorce or separation" — `apps/web/app/sell/page.tsx:94`.
- Adding FAQ and fuller Organization structured data (logo, contact point, registered address, `sameAs`) to `/sell` is cheap and matches the founder's aim to be the source assistants quote.
- Adding `problem_property` (and a separation or care value) to the card's seller type would make "which situations convert" answerable from the pipeline. It needs a schema change, so it must go through `pnpm migrate` with the usual checks.

### Gaps
- No keyword or search-volume data was gathered (outside this code audit's scope; another researcher may hold it).
- Published guide count and which guides rank: guides live in the database (`GuidePost`), not the repo.
- The new-page list is strategy-shaped under CLAUDE.md "Challenge before building"; each needs the founder's second yes.

---

## 3. What trust signals are present or missing?

### Takeaway
Honesty signals are strong (who we are wrong for, sourced statistics, regulatory status in plain words). Proof signals are almost absent: no reviews, no case studies, no verifiable membership numbers or links, one named person, no phone number, and a regulatory page carrying three stale statements.

### Cited Findings

**Present**
- "Property Redress Scheme · HMRC AML supervised · No fees to you" under the hero and on every form — `apps/web/app/sell/page.tsx:301-304, 309-312`, `apps/web/components/home/situation-offer-form.tsx:423-425`.
- Sourced statistics with footnotes (TwentyCi 2025, OFT1499) — `apps/web/app/sell/page.tsx:44-63, 423-440`.
- "When we're probably not the right answer" on `/sell`, an "honest version" block on every situation page, and a whole page on what Kept won't buy — `apps/web/app/sell/page.tsx:536-554`, `apps/web/components/situation-landing.tsx:274-305`, `apps/web/lib/site-map.ts:38`.
- Company legal name, number and registered office on the regulatory page — `apps/web/app/legal/fca-disclosure/page.tsx:252-282`.
- Anthony Taylor's photograph and "Write to us and it's Anthony who reads it" on `/about` — `apps/web/app/about/page.tsx` (image `/team/anthony-taylor.jpg`; body copy).
- StepChange and Citizens Advice signposts — `apps/web/lib/situation-content.ts:390-392`.

**Missing or weak**
- **[P1] No reviews, testimonials or case studies.** `/about` "makes no customer-outcome claims because there are none to make yet" — `apps/web/app/about/page.tsx:17-24`. The marketing plan calls for three anonymised vendor case studies and "5 trust artefacts" that are not on the site — `docs/marketing/PLAN.md:221, 282, 375`.
- **[P1] `/sell` promises verification links that do not exist.** The FAQ says "The independent verification links are on our regulatory status page" — `apps/web/app/sell/page.tsx:197-198`. That page contains no external link at all (a count of `https://` in the file is 0) and no PRS membership number or HMRC reference — `apps/web/app/legal/fca-disclosure/page.tsx:70-90`.
- **[P1] The regulatory page has stale or conflicting statements:**
  - "The address-lookup step uses Ordnance Survey's Places API" — `apps/web/app/legal/fca-disclosure/page.tsx:148-150`. The form has no lookup, and OS Places was retired in Oct 2026 (CLAUDE.md, `@repo/property-data` row). The privacy notice repeats it — `apps/web/app/legal/privacy/page.tsx:164-167`.
  - "for as long as the offer is live (72 hours)" — `apps/web/app/legal/fca-disclosure/page.tsx:153-155`, against "binding upon us for seven days" on the same page — `apps/web/app/legal/fca-disclosure/page.tsx:118-120`.
  - "Last updated" prints today's date on every render, beside "version 1.0" — `apps/web/app/legal/fca-disclosure/page.tsx:224-232`.
  - "an independent RICS-panel survey" appears only here; other pages say "a structural survey" — `apps/web/app/legal/fca-disclosure/page.tsx:130-132` versus `apps/web/lib/situation-content.ts:58`.
- **[P2] Proof of funds is promised but not offered.** The FAQ says "share proof of funds straight away" — `apps/web/app/sell/page.tsx:190`. A request endpoint exists and its button component is not imported by any page — `apps/web/app/api/proof-of-funds/route.ts`, `apps/web/app/instant-offer/components/proof-of-funds-button.tsx`.
- **[P2] Who the people are.** The team page is unlisted and noindex: "One card is honest but thin" — `apps/web/app/instant-offer/team/page.tsx:6-11`. The public contact address everywhere is `sam@wearekept.co.uk` while the copy says Anthony reads it — `packages/brand/index.ts:63-64`, `apps/web/components/home/situation-offer-form.tsx:222-225`.
- **[P2] Complaint route.** The regulatory page says the Financial Ombudsman cannot help and "the normal civil courts are the route", and offers an email address with a two-working-day reply. It does not say how to complain or how to take a complaint to the Property Redress Scheme — `apps/web/app/legal/fca-disclosure/page.tsx:58-61, 176-185`.
- **[P2] The footer has no company number, registered office or phone number**; the emails do carry the company line — `apps/web/components/site-footer.tsx:63-86`, `packages/deal-updates/src/email-templates.ts:205-207`.
- **[P3] "We voluntarily follow The Property Ombudsman code"** is stated on FAQs and the regulatory page with no link or evidence — `apps/web/lib/situation-content.ts:61-62`, `apps/web/app/legal/fca-disclosure/page.tsx:70-90`.

### Inferences
- The cheapest trust gains are factual: add the PRS membership number with a link to the PRS member check, the Companies House link, and (if HMRC allows) the supervision reference, so the `/sell` FAQ line is true. Fix the three stale lines on the regulatory page and the matching privacy line in the same commit.
- A short written complaints procedure (how to complain, how long Kept takes, how to go to PRS) is a standard expectation of a redress-scheme member and a strong signal for a seller comparing cash buyers. Whether PRS membership terms require it was not checked.
- A "Request proof of funds" button on the track page or thank-you screen would re-use code that already exists.
- Until there are completions, process proof can stand in for outcome proof: a sample (redacted) offer letter, the viewing checklist ("we tell you in advance what we are looking for"), and a named second person. The site already claims each of these in words.

### Gaps
- Whether Kept has any completed purchases, Google or Trustpilot reviews, or a PRS membership number to publish: not in the repo.
- Whether "voluntarily follow The Property Ombudsman code" and "RICS-panel survey" are accurate today: needs the founders.
- Legal review of the regulatory and privacy wording is a matter for a solicitor; this audit only flags inconsistencies.

---

## 4. What happens after an enquiry is saved, and where can it stall or get lost?

### Takeaway
An enquiry is saved safely and gets a pipeline card, an acknowledgement email and a track page. The weak point is speed of first response for website enquiries: they are filed in the wrong column, raise no "call now" alert and no action card, and the SLA check fires at two days against a public promise of 24 hours.

### Cited Findings
- **[P1] Website enquiries appear to land in "Talking", not "New".** The form saves the enquiry with status `processing` — `apps/web/app/api/quote/route.ts:618`. The card's starting stage maps `processing` and `quoted` to `contacted` — `packages/database/pipeline.ts:68-80`. `contacted` is labelled "Talking · In touch" — `apps/app/lib/pipeline-stages.ts:17-20`. Only a failed pricing (status `draft`) or a Meta lead (saved as `draft`) starts at `new_lead` — `apps/web/app/api/quote/route.ts:482-486`, `apps/api/app/cron/_lib/meta-leads.ts:561-562`.
  - The unit test covers `draft`, `quoted`, `accepted`, `declined`, not `processing`, and the card-creation test uses a `draft` fixture — `packages/database/__tests__/pipeline.test.ts:21-27, 76, 105-111`.
  - The release note tells the founders every enquiry lands "at New" — `apps/app/lib/whats-new.ts:38-39`.
  - Consequences in code: the speed-to-lead timer only shows for `new_lead` — `apps/app/lib/pipeline-stages.ts:79-90`; "Do now" sorts `new_lead` first and shows at most 7 cards — `apps/app/app/(authenticated)/pipeline/components/do-now.tsx:23, 43-52`; "Spoke to them" only auto-moves a `new_lead` card — `apps/app/app/actions/deals/plan.ts:86-102`; the SLA for `contacted` is 5 days, not 2 — `apps/api/app/cron/sla-alerts/route.ts:9-16`. The card does still go red with "No next step" — `apps/app/lib/pipeline-stages.ts:92-97`.
- **[P1] Only Meta leads send a "call now" alert.** `sendNewLeadAlert` has one caller, the Meta ingest — `apps/api/app/cron/_lib/meta-leads.ts:27, 651`, `apps/api/app/cron/_lib/new-lead-alert.ts:3-17`. For a website enquiry the founder's only email is a copy of the seller's own acknowledgement ("Always notify the founder"), sent to one address, default `sam@wearekept.co.uk` — `packages/deal-updates/src/index.ts:259-260, 280-282`.
- **[P1] A website seller enquiry creates no action card** unless the generated offer needs review — `apps/web/app/api/quote/route.ts:304-336`. A Meta lead always creates one with a 24-hour expiry — `apps/api/app/cron/_lib/meta-leads.ts:35, 527-536`.
- **[P1] The SLA check does not match the public promise.** `new_lead` breaches after 2 days, checked once a day at 09:00, with no Monday-to-Friday logic — `apps/api/app/cron/sla-alerts/route.ts:6-16, 27-34`, `apps/api/vercel.json` (`/cron/sla-alerts`, `0 9 * * *`). The public promise is 24 hours, Monday to Friday — `apps/web/components/home/offer-form.tsx:231-234`.
- **[P1] The seller's "live timeline" is not connected to the pipeline.** The only callers that write a seller-visible update are: enquiry received, the founder's accept, decline and note buttons on the enquiry page, call bookings, and the agent-only signed-offer send — `apps/web/app/api/quote/route.ts:503`, `apps/app/app/actions/quotes/update.ts:36, 81, 209`, `apps/api/app/cron/_lib/call-bookings.ts:258, 307`, `apps/api/app/webhooks/calendly/route.ts:164`, `packages/quote-ops/src/send-signed-offer.ts:115`. Moving a card's stage writes only an internal activity row — `apps/app/app/actions/deals/update-status.ts:18-72`. The public copy promises "Regular updates on a live timeline you can share with anyone" — `apps/web/lib/situation-content.ts:83`, `apps/web/app/sell/page.tsx:141`.
  - Thirteen update kinds have email copy written (solicitor instructed, searches ordered, survey, exchanged, completed and so on) and no code path that emits them — `packages/deal-updates/src/email-templates.ts:59-110`; a search for those `kind:` values outside the template file returns nothing.
- **[P2] Acknowledgement email wording.** Subject "Your cash offer is being prepared · <address>" and eyebrow "Quote received" — `packages/deal-updates/src/email-templates.ts:39-42, 128-130`. The body then says "No figure until we have seen the property" — `apps/web/app/api/quote/route.ts:506-508`. The footer line "Anyone in the chain — seller, agent, solicitor — gets the same update at the same moment" goes on a first acknowledgement — `packages/deal-updates/src/email-templates.ts:197-201`. The track page labels the same event "Quote received" — `apps/web/app/track/[token]/page.tsx:34-36`.
- **[P2] Meta leads get no acknowledgement, booking link or track page.** They are saved as `draft` with "No AVM, no email", and the action card says "Nothing has been sent to them" — `apps/api/app/cron/_lib/meta-leads.ts:561-562, 590-591`.
- **[P2] A booked call can be missed.** Google's booking page does not pre-fill the seller's name and email — `docs/BOOKING.md:52-53`. A booking under a different email than the enquiry is "ignored, nothing stored" — `docs/BOOKING.md:41-44`. A logged booking does not set the pipeline card's next step: the call-bookings code has no reference to `dealPlan`, `nextStep` or `dealId` — `apps/api/app/cron/_lib/call-bookings.ts` (search returned nothing).
- **[P2] Track page opens are counted but not shown to the founder for sellers.** The page increments `viewCount` and `lastViewedAt` — `apps/web/app/track/[token]/page.tsx:77-86`. In the dashboard those fields are only read on investor pages — `apps/app/app/(authenticated)/investors/access-links.tsx:106-108`, `apps/app/app/(authenticated)/quotes/[id]/page.tsx:81, 133-134`.
- **[P2] The dashboard's track link may point at the old host.** It is built from `NEXT_PUBLIC_WEB_URL` — `apps/app/app/(authenticated)/quotes/[id]/page.tsx:133-134, 545`. The email code deliberately ignores that variable in production because it "still points at bellwood-web.vercel.app" — `packages/deal-updates/src/index.ts:284-304`.
- **[P3] An enquiry can stay at `processing` for ever** if the background pricing is cut off without throwing; nothing sweeps that status (it is only read by list filters) — `apps/web/app/api/quote/route.ts:743-754`, `apps/app/app/(authenticated)/quotes/page.tsx:143`. The card still exists, so the enquiry is not lost.
- Safety nets that do work: the pipeline card is retried every 30 minutes for 14 days — `apps/api/app/cron/pipeline-sync/route.ts:27-47`; duplicates attach only on exactly one match — `packages/database/pipeline.ts:236-264`; replies from the track page raise an action card — `apps/web/app/api/track/[token]/reply/route.ts:96`.

### Inferences
- The stage mapping looks like an unintended leftover from the old "convert to deal" rule (where `quoted` meant a figure had gone out). Under "no figure before viewing", `processing` and `quoted` both mean "nobody has spoken to them yet", so they should start at `new_lead`. This is a small code change with a test, but it should be confirmed against live cards first.
- Extending the existing "call now" email to website enquiries (and to both founders) is the cheapest way to protect the 24-hour promise. It goes to founders only, so it does not touch the "never auto-send to vendors" rule.
- A 24-working-hour SLA for `new_lead` (weekday-aware, checked hourly rather than daily) would make the alert match the promise the site makes.
- The acknowledgement subject would be safer as something like "We have your details · <address>", matching the body and the no-indicative-offer rule. This is vendor-facing copy, so it needs the Beth Sims bar and founder sign-off.
- Whether Meta leads should get the same acknowledgement is a founder decision (the current design says nothing is sent). It is a transactional reply to the seller's own request, which website enquirers already receive automatically.
- Writing a seller-visible timeline event when the founder moves a card (viewing booked, offer sent, solicitors instructed) could be offered as a tick-box on the move, so a person still decides each time.

### Gaps
- Actual time to first contact, and how many website cards are sitting in "Talking" with no contact logged: needs a read-only database query, not run here.
- Whether `BELLWOODS_FOUNDER_EMAIL` and `NEW_LEAD_ALERT_EMAILS` are set in Vercel, and to whom.
- Email deliverability (Resend bounce and open data) was not examined.

---

## 5. What tracking exists on the funnel, and what key steps are not measured?

### Takeaway
Top-of-funnel tracking is careful and privacy-first: step events, a lead conversion, hashed matching under consent, and a first-party record of where each enquiry came from. Nothing after the form is measured as an event, and several on-page signals (errors, call-to-action clicks, bookings made) are missing.

### Cited Findings

**What exists**
- PostHog runs cookieless with a memory-only id, no autocapture, and no page views from private (token) pages — `apps/web/app/layout.tsx:35-49`.
- Form events: `sell_form_started`, `sell_form_step`, `sell_form_submitted`, `sell_form_failed`, and the same four for `situation_form_*`, with non-personal properties (situation, type, bedrooms, condition, urgency, outward code) — `apps/web/components/home/offer-form.tsx:153-158, 166-177, 203-207`, `apps/web/components/home/situation-offer-form.tsx:120-129, 139-149, 175-179`.
- One hook sends each event to PostHog and to the consented ad tags, so names cannot drift — `apps/web/lib/use-funnel-track.ts:14-26`.
- Conversion: `generate_lead` (GA4, GTM) and Meta `Lead`, with SHA-256 hashed contact details only under advertising consent — `apps/web/components/cookie-consent.tsx:440-474`, `docs/marketing/TRACKING-EVENTS.md:95-131`.
- `book_call_clicked` with the screen it was on — `apps/web/components/book-call-link.tsx:57`.
- Lead source: UTM tags, the kind of ad click id (never its value), landing path and referrer host, read once on the first page, held in memory, saved beside the enquiry — `apps/web/lib/lead-source.ts:4-34`, `packages/analytics/lead-source.ts:1-56`, `apps/web/app/api/quote/route.ts:622-638`.
- Plugin: one `$mcp_tool_call` event per call, with arguments, results and error text stripped; links carry `utm_source=<assistant>`, `utm_medium=plugin`, `utm_campaign=<tool>` — `apps/plugin/lib/analytics.ts:1-17, 24-28, 58-63`, `apps/plugin/lib/links.ts:69-79`.
- Consent: GA and GTM ids are production-only; the banner asks only about configured tags — `apps/web/lib/consent-tags.ts:4-42`.

**What is not measured**
- **[P2] Validation errors.** Every failed check calls `setError` and returns with no event (bad postcode, no property type, no situation, no name, bad email) — `apps/web/components/home/offer-form.tsx:264-269, 323-326, 433-436, 488-497`.
- **[P2] Form views and call-to-action clicks.** There is no event when the form is seen, and none on "Get started", "Send us your details", the mobile bar, or the reason-index links — `apps/web/app/sell/page.tsx:228-235, 320-342, 647`, `apps/web/components/situation-landing.tsx:67-69, 340-345`. With autocapture off, these are invisible.
- **[P2] Back-steps.** "Back links call setStep directly so the funnel counts forward progress only" — `apps/web/components/home/offer-form.tsx:151-152`.
- **[P2] Bookings made.** Only the click is tracked. The booking itself is logged to the database by the cron, with no analytics event — `apps/web/components/book-call-link.tsx:57`, `docs/BOOKING.md:35-48`.
- **[P2] Everything after the form.** No code computes time to first contact; the only trace is the card's timer — `apps/app/lib/pipeline-stages.ts:59-90` (a search of `apps/app` for response-time metrics found only the timer and "Do now" comments). No stage change (viewing, offer, accepted, completed) is sent to PostHog or back to Google or Meta; a search for offline-conversion or Conversions API code found no implementation — `docs/marketing/TRACKING-EVENTS.md:81-131` lists browser events only.
- **[P2] Source is lost on a reload.** The source is kept in memory only; a full page load mid-visit records the enquiry as "not known" — `apps/web/lib/lead-source.ts:12-17`, `packages/analytics/lead-source.ts:49-55`. This also drops the plugin's `utm_source` if the seller reloads before sending.
- **[P3] FAQ opens, scroll depth and the "who we're wrong for" sections** are not measured (native `<details>`, no handler) — `apps/web/app/sell/page.tsx:613-628`.
- **[P3] Dead events.** `instant_offer_*` events belong to the unlinked chat flow — `docs/marketing/TRACKING-EVENTS.md:105`, `apps/web/app/instant-offer/components/chat-flow.tsx:280-433`.

### Inferences
- Two cheap additions would show most of the on-page friction: a `form_error` event carrying only the step and the error type, and a `cta_clicked` event carrying only the place.
- The measure that matters most for the 24-hour promise, time from enquiry to first logged contact, can be computed from data already stored (`Deal.stageEnteredAt` and the first `DealActivity` with action `contact`). It needs no new tracking, only a dashboard number. The mis-filed stage in section 4 should be fixed first or the number will be wrong.
- Sending later stages back to the ad platforms (viewing booked, offer sent, completed) would let the ads optimise for sellers who proceed, not just form fills. It involves sending personal identifiers off-site, so it needs the privacy notice checked and a founder decision.
- Keeping the lead source in `sessionStorage` would survive a reload, but the code avoids device storage on purpose so the capture can sit outside the cookie banner. That is a privacy trade-off for the founders, not a bug.

### Gaps
- Whether the PostHog project has funnels or dashboards built on these events: not checked (no PostHog queries were run).
- Whether the Google Ads conversion and the Meta pixel are firing in production: lives in the GTM container and ad accounts.
- Share of enquiries whose source is "not known".

---

## 6. Which founder-dashboard workflows are still manual and repeated, and could be faster without breaking "steps vs thoughts"?

### Takeaway
The new one-pipeline board removed the biggest duplication. The remaining repeats are all drafting and bookkeeping: writing the same emails from a blank draft, setting follow-ups by hand, producing the offer letter, and updating the seller's timeline. Each can be prepared by the system and still sent by a person.

### Cited Findings
- **[P1] Offer letter for sellers.** PDF rendering, a signed-offer email template and an Approve & Send button exist, but only the agent form feeds them — `packages/quote-ops/src/render-pdf.ts`, `packages/quote-ops/src/send-signed-offer.ts:33-60`, `apps/app/app/(authenticated)/quotes/[id]/approve-and-send-button.tsx:11-14`, `apps/api/app/cron/quote-ops/route.ts:43-45`. For a seller the founder generates the figure and then writes the email by hand — `apps/app/app/actions/deals/generate-offer.ts:140-155`.
- **[P2] Every email starts blank.** "Email the seller" opens Gmail with recipient and subject only — `apps/app/app/(authenticated)/deals/[id]/email-buttons.tsx:10-16, 43-47`. A server-side Gmail drafting function already exists — `apps/app/app/actions/google/index.ts:73-75`.
- **[P2] One WhatsApp draft for every situation.** The text is fixed: thanks for the enquiry, when is a good time for a call — `apps/app/lib/pipeline-stages.ts:119-135`. There is no variant for "tried to call you", confirming a viewing, or following up an offer.
- **[P2] "No answer" only writes a log line.** It does not set or suggest a follow-up, so the founder must also fill in the next step — `apps/app/app/actions/deals/plan.ts:72-104`, `apps/app/app/(authenticated)/deals/[id]/contact-panel.tsx` (the "Called?" buttons and the separate next-step form).
- **[P2] A booked call does not become the card's next step** (see section 4) — `apps/api/app/cron/_lib/call-bookings.ts`.
- **[P2] Seller timeline updates are typed by hand** on the enquiry page (`postNote`), separately from moving the card — `apps/app/app/actions/quotes/update.ts:202-209`, `apps/app/app/actions/deals/update-status.ts:18-72`.
- **[P2] Acceptance is recorded by hand** — `apps/app/app/actions/quotes/update.ts:17`.
- **[P2] Duplicates are merged by hand.** The card says "Check and merge by hand", and no merge action exists in the deal actions — `packages/database/pipeline.ts:268-272`, `apps/app/app/actions/deals/` (create, plan, update-status and others; no merge).
- **[P2] What the seller said on the form is one click away from the card.** The card shows address, source, flag, seller type and price; urgency, condition and the seller's notes are behind "Open the form answers" — `apps/app/app/(authenticated)/pipeline/components/pipeline-board.tsx:126-161`, `apps/app/app/(authenticated)/deals/[id]/page.tsx:524-547`. Urgency and condition are not copied to the card at all — `packages/database/pipeline.ts:289-311`.
- **[P3] The dashboard home still queries agent quick-form enquiries from the last 48 hours**, a form that is switched off — `apps/app/app/(authenticated)/page.tsx:100-109`.
- **[P3] Settings shows "Notification preferences coming soon"** — `apps/app/app/(authenticated)/settings/page.tsx:62-71`.
- Already automated, for context: solicitor chasers are drafted and held for review — `apps/api/app/cron/legal-chaser/route.ts:7-13`; the Drive folder is made on stage change — `apps/app/app/actions/deals/update-status.ts:48-58`; the "Offer due" calendar marker — `apps/app/app/(authenticated)/settings/google/page.tsx:53`.

### Inferences
- A small set of stage-aware drafts (first reply, "tried to call", viewing confirmation with what Kept will look for, offer cover note, "offer expires on <date>") created as Gmail drafts through the existing drafting function would remove most repeat typing. Nothing is sent until the founder presses Send, so the vendor-email rule holds. The copy must meet the Beth Sims bar.
- "No answer" could offer one tap: "try again tomorrow 10am", which sets the next step in the same action.
- When a call booking is logged, setting the card's next step to the call time would stop a booked seller showing as red "No next step".
- Showing "seller opened their track page 3 times, last today" on the card is a free buying signal from data already stored.
- Surfacing "ASAP · needs work · 'buyer pulled out last week'" on the card face would let the founder prioritise without opening each one.

### Gaps
- How long each of these takes the founders today, and which they find most irritating: needs a conversation, not code.
- Whether the founders use the dashboard on a phone between viewings (the code assumes so — `apps/app/app/(authenticated)/deals/[id]/contact-panel.tsx:14-16`).

---

## 7. What half-built, parked, flagged-off or dead features exist, and which are worth finishing or deleting?

### Takeaway
There is a clear set to delete (the old chat flow and its components, the broken `packages/mcp-server`), a set that is parked on purpose behind two flags (agent side, methodology, Pro plugin), and a set that is half-built and worth finishing because the public site already promises it (the seller timeline, proof of funds, the offer flow).

### Cited Findings

**Dead: delete**
- The old chat flow (1,008 lines) and five companion components are imported by no page; the only import from that folder is the agent form — `apps/web/app/instant-offer/components/chat-flow.tsx`, `email-sample-button.tsx`, `proof-of-funds-button.tsx`, `ledger-ticker.tsx`, `live-pill.tsx`, `sparkline.tsx`; `apps/web/app/agents/page.tsx:14`. The `SHOW_ONSCREEN_OFFER` flag CLAUDE.md refers to lives only in that unused file — `apps/web/app/api/quote/route.ts:727, 790` (comments pointing at it).
- `packages/mcp-server` still exists and is still wired into `.mcp.json`. The Nov review says it crashes on start, exposes lead data and should be deleted — `.mcp.json`, `docs/mcp/08-review-2026-11.md:164-166`. In this audit session the "bellwood" MCP connection failed at start-up, which matches.
- `/instant-offer/seller-disclosure` is a noindex print form whose Back link goes to a redirect, with wording for an agent's seller — `apps/web/app/instant-offer/seller-disclosure/page.tsx:4-28`.

**Parked on purpose (flags)**
- Agent side off since 11 Oct 2026: `/agents`, `/save-the-sale`, `/partners/signup`, the partner brief; `/portal` and `/partners/login` stay reachable for existing partners — `apps/web/lib/public-sections.ts:1-25`, `apps/web/app/agents/layout.tsx:20-21`, `apps/web/app/save-the-sale/page.tsx:32-33`.
- While parked, the agent path in the quote API still emails an "indicative cash offer" figure before any viewing — `apps/web/app/api/quote/route.ts:439-472`. The regulatory page says "We do not issue indicative offers" — `apps/web/app/legal/fca-disclosure/page.tsx:120-122`.
- Methodology page off — `apps/web/lib/public-sections.ts:17`, `apps/web/app/instant-offer/methodology/page.tsx:16-17`.
- Pro plugin (agents and investors, OAuth) is parked: four tools in 561 lines plus the OAuth code — `apps/plugin/lib/pro-tools.ts:108-465`, `apps/plugin/lib/oauth/`, `docs/mcp/08-review-2026-11.md:12, 152-155`.
- Keyhole is a closed pilot, noindex — `apps/web/app/keyhole/page.tsx:10, 21`.
- The team page is unlisted — `apps/web/app/instant-offer/team/page.tsx:6-11`.

**Half-built: worth finishing**
- Seller timeline: 13 update kinds with email copy and no emitter (section 4) — `packages/deal-updates/src/email-templates.ts:59-110`.
- Proof-of-funds request: API built, button orphaned (section 3) — `apps/web/app/api/proof-of-funds/route.ts`.
- Seller accept: API built and rate-limited, no live button (section 1) — `apps/web/app/api/quote/[id]/accept/route.ts:11-21`.
- Signed-offer flow: built, agent-only (sections 1 and 6).
- Repossession and short-lease intake values with no page or chip (section 2) — `apps/web/lib/situations.ts:53-71`.
- The distress page referred to as not yet built — `apps/web/app/sell/page.tsx:98-101`.
- The Nov review's own proposal, still open: put the plugin's inherited-home plan on `/probate`, shipped dark and judged on enquiries — `docs/mcp/08-review-2026-11.md:157-162`.
- Settings placeholders for API keys and notifications — `apps/app/app/(authenticated)/settings/page.tsx:45-71`.

**Plugin: state and limits**
- Six read-only public tools: plan a sale, compare routes, inherited-home plan, renovation estimate, property facts, enquiry link — `apps/plugin/lib/public-tools.ts:129-617`.
- Docs dated 28-29 Nov say the plugin is "Still not live" and only a directory listing will bring sellers — `docs/mcp/10-funnel.md:13`, `docs/mcp/08-review-2026-11.md:8, 15`.
- The hand-off is a tagged link to the situation page; nothing the seller told the assistant carries over, so they start the form from the first step — `apps/plugin/lib/links.ts:69-79, 98-112`.
- Care or health and "something else" both go to `/your-situation` and save as `other` — `packages/kept-tools/src/situations.ts:70-83`.

### Inferences
- Delete now, low risk: the six unused chat-flow components (about 1,500 lines), `packages/mcp-server` and its `.mcp.json` entry, the stale agent widget on the dashboard home. Update CLAUDE.md's `SHOW_ONSCREEN_OFFER` reference and `TRACKING-EVENTS.md` in the same commit. Check for a stray import before deleting the accept route; it is worth keeping for a track-page button.
- Decide, do not drift: the agent side has been hidden for two months and carries roughly 2,000 lines on the web side plus a quote-API branch that contradicts the no-indicative-offer statement. Either set a date to bring it back or remove the indicative-figure email from that branch so it cannot fire if the form is reached.
- Finish first: the seller timeline, the offer flow and proof of funds. All three are things the live site already says Kept does.
- Plugin: carrying the situation and deadline through the link (as non-personal query parameters that pre-select the form's chips) would shorten the hand-off. It sits close to the founder's "link only, takes no details" decision of 28 Nov, so it is a tension to raise, not a recommendation to act on without a yes.

### Gaps
- Whether the public plugin is deployed and listed today. The docs say not live as of 29 Nov; a "Kept" connector with the same six tool names was available in this audit session, which suggests it may now be deployed. It was not called (read-only constraint), so this is unconfirmed.
- Whether any partner still uses `/portal`, and whether any Keyhole pilot user exists: database only.
- Plugin usage and how many enquiries arrived with channel "AI assistant": PostHog and database only.
