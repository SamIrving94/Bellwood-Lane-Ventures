# Ant: set up call bookings (about 15 minutes)

_Last verified against the code: 2026-12-01_

Sellers who enquire can pick a time for a call with you. The call goes
straight into **your Google Calendar**. Kept then shows the booking on
the quote, in Actions, and on the seller's own track page.

You do this once.

---

## Before you start

- Use **your own Google account** (the one with your calendar).
- Have the **Kept dashboard** open in another tab.
- The dashboard must already be connected to the Kept Google account
  (Settings → Google). If it is not, ask Sam first.

---

## Step 1. Make your booking page in Google Calendar

1. Open **Google Calendar** on a computer: calendar.google.com
2. Top left, press **Create**.
3. Choose **Appointment schedule**.
4. **Title:** for example "Call with Kept".
5. **Appointment duration:** for example 20 minutes.
6. **General availability:** the days and hours you take calls.
   - Example: Monday to Friday, 9:00 to 12:00 and 14:00 to 17:00.
7. **Booked appointment settings** (optional but useful):
   - **Buffer time:** 10 minutes between calls.
   - **Maximum bookings per day:** so your day is not filled.
8. **Location and conferencing:** choose how the call happens
   (phone or Google Meet).
9. **Booking form:** keep **email** on. Kept uses the seller's email
   to match the booking to their enquiry.
10. Press **Save**.

Google blocks the times you are already busy in your calendar.

## Step 2. Copy the link

1. In Google Calendar, click your new appointment schedule.
2. Press **Open booking page** to check it looks right.
3. Press **Share** and **copy the link**.

It looks like `https://calendar.app.google/...`

## Step 3. Let Kept see your bookings

**Skip this step** if your Google account *is* the Kept Google account
connected in the dashboard. Settings → Booking (step 3) shows which
account that is.

Otherwise:

1. In Google Calendar, press the **gear** (top right) → **Settings**.
2. On the left, under **Settings for my calendars**, click **your
   calendar** (your name).
3. Find **Share with specific people or groups** → **Add people and
   groups**.
4. Type the **Kept Google account** email (shown in Settings → Booking).
5. Permission: **See all event details**.
6. Press **Send**.

Kept only looks at events where a guest is a seller who has enquired.
Everything else in your calendar is ignored and never saved.

## Step 4. Fill in Settings → Booking

In the Kept dashboard go to **Settings → Booking** and fill in:

| Box | What to put |
|:--|:--|
| **Booking link** | The link from step 2 |
| **Who takes the call** | Ant |
| **Calendar the bookings land in** | Your Google email |
| **Show it to sellers** | Tick it |

Press **Save**.

## Step 5. Check it works

1. Wait up to 30 minutes. The **Automatic logging** box on Settings →
   Booking should say **Working**.
2. Test it:
   - Send a test enquiry from the website with your own email.
   - On the thank-you screen, press **Book a call with Ant** and book a
     slot with **the same email**.
   - Within 30 minutes, open that enquiry in **Quotes**. The **Book a
     call** box says **Call booked** with the time.
   - The test also shows in **Actions**.
3. Cancel the test booking in your calendar. Within 30 minutes it shows
   as **Call cancelled**.

---

## Where things show up

| Who | Where | What they see |
|:--|:--|:--|
| Seller | Thank-you screen after enquiring | **Book a call with Ant** button |
| Seller | Our "We have your details" email | **Book a call with Ant** button |
| Seller | Their track page (link in our email) | **Book a call** card, then a green **Your call is booked** card with the time |
| Seller | Their email, once booked | Google's invite |
| You | Your Google Calendar | The call |
| You | Kept → Quotes → the enquiry | **Book a call** box: the booking time, or a **Copy booking link** button |
| You | Kept → Actions | **Call booked**, **Call moved** or **Call cancelled** |

---

## If something is wrong

| Problem | What to do |
|:--|:--|
| Settings → Booking says **Not working: cannot read the calendar** | Redo step 3. Check the permission is **See all event details**. |
| A booking is in your calendar but not on the quote | The seller probably booked with a different email from their enquiry. Nothing is lost; it is in your calendar. |
| Actions says **check which enquiry** | That seller sent more than one enquiry with the same email. Open the quotes listed and pick the right one. Kept never guesses. |
| You are away | Untick **Show it to sellers** and save. The button disappears straight away. |
| Change your hours | Edit the appointment schedule in Google Calendar. Nothing to change in Kept. |
