# Seller texts (SMS)

_Last verified: 2026-12-27_

Founders' decision, 20 Dec 2026 (Sam: "yes to texts sending without us").
Every enquiry with a UK mobile gets a **first text within a minute**. A
**text assistant** then asks for one thing only: the full address, with
postcode. Once the address is in (code decides: `hasAddress`), it stops
asking (founders, 20 Dec 2026: "once we get the address, the agent
shouldn't ask any more, let Ant look at this") and sends one last text:
**one call-time choice** ("Ant will call you. Is later today or tomorrow
morning better?", `callChoice` picks it from the time of day, plus the
booking link from Settings → Booking if there is one). Their answer is
kept on the card as they wrote it, and nothing more is sent by itself.
Anything else the seller says (reason, name) is still noted on the card.

**Since 27 Dec 2026**, when Settings → Booking a call has hours switched on,
that last text offers **three real times** instead ("Reply 1, 2 or 3"), and
code, never the model, reads the answer (`pickedTime`). A picked time is
held until one of us says yes. A YES or NO from our own mobile is caught
before anything else and never treated as a seller's text
(`answeredByUs`). See `docs/BOOKING.md`.

Five more rules from the same day (Sam's yes to all five):
- **Only ask for what's missing.** If the form already gave the full
  address, the first text skips the address question and goes straight
  to the call-time choice (`firstTextHaveAddress`).
- **Gentler for inherited homes.** An enquiry with situation `probate`
  gets "We're sorry for your loss, and there's no rush." after the
  greeting, and the assistant is told to be gentle.
- **One nudge, then stop.** A seller who never replied gets ONE reminder
  20 to 72 hours later, 8am to 9pm, only while the card is still New and
  nobody has texted them from the card (`sendNudges`, run by the same
  every-minute cron). After that the chase tries are a person's. It never
  goes on Christmas Day, Boxing Day or New Year's Day (`isQuietDay`).
- **Honest if asked.** "Is this a real person?" gets a fixed answer from
  code ("I'm Kept's text assistant, not a person. Ant will call you"),
  never the model's words. A founder cannot save an answer that drops
  the word "assistant".
- **While we are away** (Sam, 22 Dec 2026): Settings → Messages →
  **Holiday text** has a switch, the first day back, and the words. While
  it is on, the second text thanks them and says the day we are back, with
  no call-time question and no booking link. If the form already gave the
  address, the first text says the same, and there is no next-day reminder.
  A seller we asked for the address still gets the reminder, and it says the
  day we are back too (`nudgeFor`).
  It stops by itself at midnight UK time on the day we are back. The
  website banner has its own date in `apps/web/lib/holiday.ts`: change both.
- `{name}` is what to call the seller, by one rule for the app, the texts, the
  emails and the alerts (`packages/database/person-name.ts`, 26 Dec 2026).
  "Mr John Smith" is John, "mr smith" is Mr Smith, and a name typed in
  capitals is written normally. Nobody gets "Hi Mr".
- `{caller}` in a text is the first name in Settings → Text number (who
  takes calls), else "Someone from Kept".
A mobile typed without its first 0 ("7700 900123") still gets its texts
(`withFirstZero`). A landline gets none.

Every text in and out shows in **one thread with that seller**, beside their
emails and calls (`/inbox/seller/<dealId>`). The end of it is on their card
under **Messages**. Founders reply from the thread.

Code: `packages/sms` (`@repo/sms`). Provider: Twilio, behind
`packages/sms/twilio.ts`, so another provider can replace it there alone.
Resend sends email only; it has no text service.

## The rules (`packages/sms/rules.ts`)

- **Never a figure.** Every assistant text passes `checkAssistantReply`
  before it goes: no price, value, offer, percentage, promise about timing,
  link, or tax or legal advice. A text that fails is **not sent**: the
  conversation goes to a person and the founders get an email.
- **STOP means stop.** STOP, unsubscribe and "don't text me" end it for
  good (mode `opted_out`). One confirmation, then nothing, ever, from the
  assistant or a person. A bare STOP puts nobody on the "who needs you"
  list. One with more in it ("End of January suits me") still ends the texts
  and stays on the list, so a person reads it (`saidOnlyStop`).
- **Every first text says it is Kept and how to stop.**
- **First text 8am to 9pm UK time.** A late enquiry gets it at 8am.
  Replies to a seller who texted us go at once.
- **The assistant steps back** when the seller is upset, asks for a
  person, goes off script, or after 6 texts. A founder texting from the
  thread pauses it too. "Let the assistant answer" on the card resumes it.
- **Code, not the model, decides when we have everything**, and code
  writes the booking-link text.
- Facts the seller texts fill gaps on the card (address only when the card
  has none). Never overwrites.
- Each text we send counts as a try in the chase steps.

## A text from a number on no card

A seller's other phone, their partner, a wrong number. Until 24 Dec 2026
these showed on no page.

- It shows on Home and in the Inbox as **Unknown number**, and buzzes the
  phones ("From a number we do not know").
- Its page (`/inbox/number/<threadId>`) asks **Whose number is this?** A
  person picks: a seller we know, a new seller, or not a seller
  (`packages/sms/unknown-number.ts`). Nothing matches or guesses.
- "A seller we know" puts those texts on that card and never overwrites the
  number already there. "A new seller" makes a card.
- "Not a seller" hides it (mode `ignored`), and deletes nothing. If they
  text again it is back in view, and a STOP still stands.

## When the database is down

- A text we cannot store or handle is emailed to both founders, word for
  word (`sendSmsRescue`). Twilio does not send it twice, so that email may be
  the only copy. Nothing is texted back.
- The next-day reminder asks Twilio first whether they have texted us
  (`numbersThatTextedUs`). If they have and we hold no copy, it may have been
  STOP: no reminder goes, and the conversation is handed to a person.
- Calls are not put through, because the number to ring is a setting. The
  caller is asked to send a text.

## The control panel (Settings → Messages)

- Two switches: the first text, and the assistant's replies.
- **Every text we send is editable**: the first text (and the one for
  when the address is already in), the gentle line for inherited homes,
  the next-day reminder, the answer to "is this a real person?", the
  booking text (with and without a booking page), the reply to STOP and
  the hand-over text and the holiday text. A message you saved before keeps your words: blank
  it and save to get the new default. Each is checked against the rules above before it saves
  (`checkTemplate`), and shows a live example.
- **A/B test of the first text.** Write a version B and tick the box: half
  of new sellers get each, fixed by their number (`pickVariant`). The table
  shows sent, replied, all four answers and STOP for each. A winner is
  only called with 30+ sent each and a 5-point gap (`abWinner`); then a
  founder taps "Use A/B" to keep it. The assistant is shown the winning
  opening as the tone to match (`houseStyle`), never told to copy it.
- The rules list, in plain words (`SMS_RULES`).

## Evals: nothing drifts

- **Every build:** `packages/sms/__tests__/rules-contract.test.ts` has a
  block of checks for each rule in `SMS_RULES`, and fails if a rule has
  none. It runs in `pnpm test`, which every build runs first.
- **Every Monday:** `/cron/sms-assistant-eval` runs the assistant on the
  made-up test set (`packages/sms/evals`) against the live model. Any
  failure puts one card on the founders' desk. By hand:
  `pnpm tsx scripts/sms-assistant-eval.mts`.
- Add a made-up case whenever a real conversation goes wrong.

## Calls and the Text number page (Settings → Text number)

Founders, 20 Dec 2026: calls to the text number go to Ant, who can change
that in the app.

- `/webhooks/sms/voice` answers a call with TwiML (`callTwiml`,
  `packages/sms/calls.ts`): put through to the mobile set on the page
  (`Setting` key `sms.calls`, UK mobiles only), showing the seller's number,
  25 seconds, then "please text us, we reply within 24 hours". Nobody set, or
  out of hours with "8am to 9pm only" ticked: just that message. Never the
  Twilio demo, never a founder's voicemail. A call from a seller with a card
  is noted on that card.
- The page shows each key as ✅ or ❌, whether Twilio knows the number, and
  whether its texts and calls point at the app. **Connect the number** sets
  both webhooks through the Twilio API (`pointTwilioNumber`). It also has a
  test text to your own phone and the last 7 days' counts.

## Cost

Twilio UK, Dec 2026: about 4.4p a text sent, under 1p received, about £2 a
month for the number. [Prices](https://www.twilio.com/en-us/sms/pricing/gb).

## Set up (Sam, once)

1. Sign up at twilio.com and upgrade from the trial (a card is needed).
2. **Buy a UK mobile number** (Phone Numbers → Buy a number → United
   Kingdom → Mobile, with SMS). UK numbers need a **regulatory bundle**:
   business name, address and ID. Twilio reviews it, usually in 1 to 3
   working days.
3. Settings → Text number → **Connect the number** (after step 4). Or by
   hand, on the number: "A message comes in" = POST
   `https://bellwood-api.vercel.app/webhooks/sms/inbound`, "A call comes in"
   = POST `https://bellwood-api.vercel.app/webhooks/sms/voice`.
4. In Vercel, on **both** `bellwood-api` and `bellwood-app`, add:
   - `TWILIO_ACCOUNT_SID` (starts AC, on the Twilio console home)
   - `TWILIO_AUTH_TOKEN`
   - `TWILIO_FROM_NUMBER` (the number, as +447...)
   - on `bellwood-api` also `SMS_PUBLIC_BASE_URL` =
     `https://bellwood-api.vercel.app` (delivery receipts, and the
     signature check uses it)
5. From the repo root: `pnpm migrate:add-only` (adds `SmsThread` and
   `SmsMessage`; deletes nothing).
6. Redeploy both. Settings → Messages should say "Set up".
7. Test: send an enquiry from the site with your own mobile, reply, check
   the thread in the Inbox.

Until step 4, nothing is sent and the card says texts are not set up.
