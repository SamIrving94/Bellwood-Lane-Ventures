# Booking calls with sellers

_Last verified against the code: 2026-12-27_

Sellers pick a time for a call themselves, in the founder's calendar.
No emails back and forth to find a slot.

**Whose calendar:** the calendar behind the link saved in Settings →
Booking. That is Ant's. There is no hard-coded fallback any more: until
1 Dec 2026 `CALENDLY_EVENT_URL` defaulted to one founder's personal
Calendly, so deal and lead links booked into the wrong calendar.

## Our own booking page (Sam, 27 Dec 2026)

Nobody has to open or link a calendar. Settings → **Booking a call** →
**Let sellers pick a time**: which days, from when to when, and who rings.
Off until a founder turns it on. While it is on it is used everywhere, in
place of an outside booking page.

1. **The seller picks.** Our text offers three times and they reply 1, 2 or
   3, or open `/call/<token>` for more. A call is half an hour, from an hour
   ahead to two weeks ahead, never on a bank holiday, a day we are away
   (the holiday text), or a time already promised to somebody
   (`packages/calendly/slots.ts`).
2. **The time is HELD, not booked.** Every word to the seller says so until
   one of us says yes (Sam: "manage sellers' expectations ... honesty is
   key"). The page also says we give no price on the call. Two rules test
   the wording: `held-not-booked` and `books-only-offered` in
   `packages/sms/rules.ts`.
3. **We get a text** on the mobile in Settings → Text number: "Jo in ME14
   picked Tue 5 Jan, 2pm. Reply YES or NO", with a link that asks the same.
   One reminder after two hours. The seller's card asks it too. With two
   waiting, a bare YES is never guessed: it answers with a link for each.
4. **YES** puts it in the connected Kept Google calendar and tells the
   seller. **NO** says sorry and asks them to pick again. Moving or
   cancelling takes the old one out of the calendar.

How it is kept: one `Setting` row per call, `booking.call:<dealId>`
(`packages/calendly/calls.ts`), so no table change. A change is a
compare-and-set on `rev`, and picking a time takes a database lock, so two
sellers cannot get the same slot and two runs cannot send a text twice.
`/cron/calls` (every minute) does whatever is still missing
(`apps/api/app/cron/_lib/booked-calls.ts`). Texts go 8am to 9pm only.

`/call/...` pages need no sign-in: the secret in the link is the key. They
show a first name, the first half of a postcode and the time, never a
number. They are rate-limited, `noindex`, and in `PRIVATE_PATHS`. Opening
one changes nothing, because phones open links by themselves.

The rest of this page is the outside booking page, which still works when
the hours are off.

## Set up an outside booking page (once)

Founder decision (1 Dec 2026): use a **Google Calendar appointment
schedule**, not Calendly. No new tool, and bookings land in Ant's calendar.

1. **Ant makes the booking page on Ant's own Google account.** Google
   Calendar → Create → Appointment schedule. Set call length and hours.
   Busy times are blocked automatically.
2. **Share → copy the booking page link.**
3. **Let Kept read the calendar.** If Ant's account is not the connected
   Kept Google account, Ant shares the calendar with it ("See all event
   details"). The existing `calendar.events` scope covers shared
   calendars, so no new sign-in is needed.
4. **Settings → Booking.** Paste the link, name "Ant", Ant's Google email
   in **Calendar the bookings land in**, tick **Show it to sellers**, save.
5. The **Automatic logging** box says "Working" after the next
   google-sync run (every 30 minutes).

Guide to hand to Ant: `docs/BOOKING-SETUP-ANT.md`.

## Automatic logging from Google Calendar

Google's booking page sends no webhook, so the `google-sync` cron reads
the calendar instead (`apps/api/app/cron/_lib/call-bookings.ts`, pure
parts in `packages/google/src/call-bookings.ts`).

- Reads events changed since the last run (`google:call-bookings`
  Setting holds the cursor and the status shown in Settings).
- **Acts only on an event with a guest whose email is exactly one
  enquiry's email** (`matchBookingToQuote`). Two enquiries with that email:
  a FounderAction to check, never a guess. No match: ignored, nothing
  stored. Same rule as the email log.
- Logs "Call booked" (or "Call moved" when the time changes) as a `note`
  on the seller's timeline with `metadata.booking` and `googleEventId`,
  plus a FounderAction. A cancelled event we logged becomes "Call
  cancelled". No email from us: Google already sent the invite.
- **The call becomes the next step on their card** (see below).
- Each FounderAction's `dedupKey` is `gcal:<event id>:<start>`, so a
  re-read never logs twice.

What still only Calendly does: fill in the seller's name and email on
the booking page.

**If Calendly is wanted later** (paid plan): add a webhook in Calendly to
   `https://<api site>/webhooks/calendly` for `invitee.created` and
   `invitee.canceled`. Put its signing key in `CALENDLY_WEBHOOK_SIGNING_KEY`
   on `bellwood-api`. Without a key, production refuses the webhook.

Any booking page works (Google appointment schedule, Calendly, Cal.com). Only
Calendly reports bookings back, and only Calendly gets the seller's name
and email filled in.

## On the card: the call is the next step

Since 24 Dec 2026, both routes (Google and Calendly) put the call on the
seller's pipeline card (`packages/database/booked-call.ts`):

- A New card moves to Talking, and the call's time becomes its next step
  ("Call: they booked it"). So the seller is off the list on Home until the
  day of the call, and on it that day. Before this, somebody who had just
  picked a time still showed "No next step".
- **An earlier date a person booked stays.** A later one is kept in words
  ("Then: Viewing, Fri 8 Jan").
- They move the call: the step moves with it. They cancel: the step goes,
  and the seller is back on the list under "They got in touch".

## Where the link shows

| Place | Who sees it | When |
|:--|:--|:--|
| Thank-you screen after an enquiry (`/instant-offer`, homepage form, situation pages) | Seller | Booking page set and **Show it to sellers** on |
| The "We have your details" email (`recordQuoteReceived` → `renderUpdateEmail`) | Seller | Same. A **Book a call** button above the track link, so they need not open the track page |
| Track page `/track/<token>` | Seller | Same, and no offer sent yet, and no call booked. Once booked: a green **Your call is booked** card with the time instead |
| Quote page `/quotes/<id>` (Copy booking link) | Founder | Booking page set |
| Lead and deal pages | Founder | Booking page set (else `CALENDLY_EVENT_URL` if set explicitly) |

Turning **Show it to sellers** off removes it from every seller page at
once. Clearing the link removes it everywhere.

## Rules

- **An extra, never a replacement.** The copy keeps the 24-hour promise
  ("We will be in touch within 24 hours") and offers booking as the
  alternative ("Rather choose the time yourself?"). It states no call
  length and no faster response.
- **Each link carries our id** in `utm_content` (the QuoteRequest, Deal or
  ScoutLead id). The webhook files the booking against it.
- **A booking on an enquiry** adds a `note` to the seller's timeline with
  `metadata.booking: 'booked' | 'cancelled'` (no schema change), and a
  FounderAction in Actions. No email from us: Calendly already sent one.
- **Retries are safe.** The FounderAction's `dedupKey` is the invitee's
  URI, so a repeat delivery is ignored.
- **A broken read never breaks a form.** `getBookingSettings` reads as
  "not set" on any error.

Code: `packages/calendly/booking.ts` (pure, tested), `settings.ts` (reads
the `Setting`), `apps/api/app/webhooks/calendly/route.ts`.
