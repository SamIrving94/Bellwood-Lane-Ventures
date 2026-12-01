# Booking calls with sellers

_Last verified against the code: 2026-12-01_

Sellers pick a time for a call themselves, in the founder's calendar.
No emails back and forth to find a slot.

**Whose calendar:** the calendar behind the link saved in Settings →
Booking. That is Ant's. There is no hard-coded fallback any more: until
1 Dec 2026 `CALENDLY_EVENT_URL` defaulted to one founder's personal
Calendly, so deal and lead links booked into the wrong calendar.

## Set up (once)

Founder decision (1 Dec 2026): use a **Google Calendar appointment
schedule**, not Calendly. No new tool, and bookings land in Ant's calendar.

1. **Ant makes the booking page on Ant's own Google account.** Google
   Calendar → Create → Appointment schedule. Set call length and hours.
   Busy times are blocked automatically.
2. **Share → copy the booking page link.**
3. **Settings → Booking.** Paste the link, add who takes the call ("Ant"),
   tick **Show it to sellers**, save.

What Google's page does not do (only Calendly does): report bookings back
to us, and fill in the seller's name and email. So with Google, bookings
are not logged on the quote or in Actions, and the track page keeps its
"Book a call" button until an offer is sent.

**If Calendly is wanted later** (paid plan): add a webhook in Calendly to
   `https://<api site>/webhooks/calendly` for `invitee.created` and
   `invitee.canceled`. Put its signing key in `CALENDLY_WEBHOOK_SIGNING_KEY`
   on `bellwood-api`. Without a key, production refuses the webhook.

Any booking page works (Google appointment schedule, Calendly, Cal.com). Only
Calendly reports bookings back, and only Calendly gets the seller's name
and email filled in.

## Where the link shows

| Place | Who sees it | When |
|:--|:--|:--|
| Thank-you screen after an enquiry (`/instant-offer`, homepage form, situation pages) | Seller | Booking page set and **Show it to sellers** on |
| Track page `/track/<token>` | Seller | Same, and no offer sent yet, and no call booked |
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
