# Phone app, push alerts and Ask Kept

_Last verified against the code: 2026-12-26_

Founders, 20 Dec 2026: "live push notifications and a mobile friendly
app/site without overhead that Ant and I can use", and "ask it anything
should be what I land on first when I open the app, with then the latest
notification/action showing as well".

## What it is

- **The dashboard installs as a home-screen app** (a PWA). No app store,
  no second codebase, no monthly cost. `apps/app/app/manifest.ts` opens
  it on Home (`/`). The manifest's `id` is still `/ask`, where the app used
  to open: changing it would make phones that have the app see a different
  one.
- **Home** is the first screen: the **Ask Kept** box (type, or the mic where
  the browser has speech), then the sellers who need a person now. See
  "Home" below. `/ask` redirects here.
- **Push alerts** (`@repo/push`) for: a new card (website form, Meta
  form), a text in, an email in on a card (under a day old), a booked call
  (Calendly and Ant's Google booking page). A text or an email opens the
  thread with that seller; the rest open the card.
- **Phones**: a bottom tab bar (Home, Pipeline, Inbox, Scout, Menu). The
  Pipeline shows one stage at a time, picked from six tiles; on a computer it
  is a board you drag cards on. A conversation has no tab bar: it has a Back
  button and the box to type in.
- **The menu** is those four pages, and the rest folded into five groups
  (`components/shell/nav.ts`). **Find** (the magnifying glass, or Ctrl K)
  finds a seller, a home, a page or a setting.
- **A seller is two tabs**: Messages (the thread) and Details (everything
  else: the home, money, legal steps, viewings, investors, history). Their
  name, number, email and address can be put right on Details.

## Home: one list that empties

Sam, 24 Dec 2026: "how can we help with the management of everything and so
it's not overwhelming for Ant". Ask and Today are one page now.

- **Who is on it** is one rule, `apps/app/lib/needs-you.ts`, in this order.
  A seller shows once, for the first reason that fits:

  | Group | Why they are there |
  |:---|:---|
  | They got in touch | They wrote or rang, and no person has dealt with it |
  | New | A new lead nobody has spoken to |
  | Booked for today | A call or step is booked for today |
  | Catch up | Their date has passed, or there is none |
  | Three tries, no reply | Close, or try once more |

- **One number.** The red badge, the heading, the list, the Pipeline's flags
  and "Waiting for you" in the Inbox all come from
  `needs-you-queries.ts`.
- **Each tap books what happens next** (`lib/seller-outcome.ts`), then the
  seller drops off the list until that day. Every tap has Undo.

  | Tap | What the card gets |
  |:---|:---|
  | No answer, or a WhatsApp, text or email on a New card | The next try, one a day, three in all |
  | Spoke to them | Talking, and the date you pick (or a follow-up in 2 working days) |
  | WhatsApp, text or email on any other card | "Did they reply?" in 2 working days |
  | No reply needed | Their booked date stays, or a check in a week |
  | Not now | Off the board, back in 1, 3 or 6 months |
  | Close | A reason. Nothing is deleted |

- **More than three quiet sellers** (Catch up, Three tries) fold into one
  row that opens `/catch-up`: one seller at a time, with Skip.
- **When you have time** holds everything else in closed rows. It is not in
  the number.
- Opening WhatsApp counts as a message sent: the app cannot see WhatsApp.

- **After a call the app asks "How did it go?"**, even when the phone closed
  the app during it (`components/seller/unfinished-call.ts`).

## No signal, or a slow one

- **The page you are reading stays.** A bar says there is no internet, and a
  tap on a link says it cannot open yet.
- **Opening the app with no signal** shows a plain "No internet" page that
  opens Kept by itself when the signal is back. It is the only thing `sw.js`
  keeps on the phone: no page of the app, and nothing about a seller. The
  same file handles the alerts.
- **A message shows the moment you press Send.** If it did not go it says so,
  stays on the phone, and every page tells you until it is sent or thrown
  away. Half-written words are kept too (`thread/outbox.ts`, `drafts.ts`).
- **A save that failed says why**, with "Try again".

## Rules

- **An alert shows the least that still helps**: what happened, the
  seller's first name and the postcode's first half ("New seller · Margaret,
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
  (`requireFounder`). There is no action that contacts a seller: texts and
  emails are typed in the thread and offers stay on the card, with their own
  rules.
- **One alert for one email.** A seller's reply reaches the app at once
  through `/webhooks/resend/inbound`, and again when Gmail is read. Both
  know the Message-ID, and whichever is second does not buzz.
- **The model never sees contact details or prices.** It gets card names,
  addresses, stages, next steps and the card's one-line read; phone numbers
  and emails are scrubbed from every line (`lib/ask/prompt.ts`, tested).
  Feature tag `ask_kept` (Settings → AI). Simple asks like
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
