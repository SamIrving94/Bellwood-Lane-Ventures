# Phone app, push alerts and Ask Kept

_Last verified against the code: 2026-12-20_

Founders, 20 Dec 2026: "live push notifications and a mobile friendly
app/site without overhead that Ant and I can use", and "ask it anything
should be what I land on first when I open the app, with then the latest
notification/action showing as well".

## What it is

- **The dashboard installs as a home-screen app** (a PWA). No app store,
  no second codebase, no monthly cost. `apps/app/app/manifest.ts` opens
  it on `/ask`. `apps/app/public/sw.js` handles push alerts only and
  **caches nothing** (every page is live data behind sign-in).
- **Ask Kept** (`/ask`) is the first screen: a question box (type, or the
  mic where the browser has speech), then today's next steps, the latest
  events, and Today's waiting decisions.
- **Push alerts** (`@repo/push`) for: a new card (website form, Meta
  form), an email in on a card (under a day old), a booked call (Calendly
  and Ant's Google booking page). Texts: once the texting work (PR 221)
  is merged, call `notifyDeal('seller_text', dealId)` in
  `apps/api/app/webhooks/sms/inbound/route.ts` after a new inbound text.
- **Phones**: a bottom tab bar (Ask, Today, Pipeline, Scout, Menu), the
  pipeline swipes one stage per screen, and a seller card shows the
  contact buttons straight after the title.

## Rules

- **An alert shows the least that still helps**: what happened, the
  seller's first name and the postcode's first half ("New lead · Margaret,
  SE9"). Never a phone number, email, full address, price or message text:
  a locked phone can be read by anyone nearby. `packages/push/message.ts`,
  tested.
- **Alerts are never fatal.** `notifyDeal` never throws and returns
  `{ skipped: true }` when the keys are not set or the table is missing.
  A lead is saved whether or not a phone buzzes.
- **Ask Kept changes nothing by itself.** It can open a page from the list
  in `apps/app/lib/ask/pages.ts` (or a card it was shown), show cards, and
  suggest up to three changes: move a stage, book a next step, log a call,
  add a note. Each is a button; the tap runs the card's own server action
  (`requireFounder`). There is no action that contacts a seller: texts,
  emails and offers stay on the card, with their own rules.
- **The model never sees contact details or prices.** It gets card names,
  addresses, stages, next steps and the card's one-line read; phone numbers
  and emails are scrubbed from every line (`lib/ask/prompt.ts`, tested).
  Feature tag `ask_kept` (Settings → AI models). Simple asks like
  "pipeline" or "open settings" skip the model (`lib/ask/quick.ts`).

## Charts in Ask Kept (20 Dec 2026)

Sam: "on the app in the chat we can't use graphs or anything like that?"
A numbers question now comes back as a picture: bar chart, line chart,
ranked table, funnel ("where leads drop out") or a numbered call list.

- **The model picks, code counts.** The model (or the quick matcher,
  `specForQuestion`, for the common phrasings: no model call) fills a
  small spec from a fixed menu in `lib/ask/views.ts`: a measure (new leads,
  calls, calls answered, viewings, offers, completed, lost, open cards), a
  grouping (day, week, month, source, stage, lost reason, area), a block and
  a period. There is no query language. `runView` counts from rows that
  `lib/ask/stats.ts` reads once, read-only.
- **No model-written number on screen.** When a picture is shown, the
  reply is replaced by the summary line code wrote from the same counts.
- **Privacy:** the rows carry no names, phones, emails, addresses, prices
  or notes; the most a chart shows is a first name and an outward code.
- Spam and duplicates are left out of every count. "Not now" is not lost.
- Add a new measure or grouping to the menu with a test in
  `__tests__/ask-views.test.ts`.

## Switching it on

1. `pnpm migrate:add-only` (adds `PushSubscription`, its own table).
2. Make a key pair once: `pnpm dlx web-push generate-vapid-keys`.
3. Set on **both** Vercel projects, bellwood-app and bellwood-api (and
   bellwood-web, which sends the website-form alert):
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and optionally `VAPID_SUBJECT`
   (a `mailto:` or `https://` address; defaults to the app's URL). Redeploy.
4. Each founder, on their phone: open the dashboard, Settings → Phone app.
   iPhone: Safari → Share → Add to Home Screen, open Kept from the home
   screen, then "Turn on alerts". Android: Install, then "Turn on alerts".
   A test alert arrives at once.

iPhone needs iOS 16.4 or later, and alerts only work from the home-screen
app, not from a Safari tab.
