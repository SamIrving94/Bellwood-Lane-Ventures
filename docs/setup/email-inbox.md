# Email inbox — setup guide

_Written 2026-11-22, last checked against the code 2026-12-24. Steps 2 to 5
below had not been run end to end in production when this was written._

The dashboard **Inbox** (`/inbox`) is one row per person. A **seller's** row
opens one thread with everything in it (founder, 24 Dec 2026): texts, emails
the app sent, emails read from Gmail, and calls (`/inbox/seller/<dealId>`).
Everyone else we email (agents, solicitors, investors) opens on their address
(`/inbox/<address>`), with the emails below. A founder can reply from both.

## How mail flows

```
App  ──send──▶  Resend  ──▶  seller
                              │ reply (Reply-To: sam@wearekept.co.uk)
                              ▼
                     Google Workspace mailbox   ← you still read it in Gmail
                              │ Gmail forwarding rule (a copy)
                              ▼
                     Resend receiving address
                              │ webhook: email.received
                              ▼
        bellwood-api  /webhooks/resend/inbound  ──▶  EmailMessage  ──▶  /inbox
```

- **Google stays the mailbox of record.** If the webhook is down, the reply is
  still in Gmail. Nothing is lost.
- **A seller's reply buzzes the phones at once**, moves a New card to Talking
  and puts them on Home's list. The Gmail read (every half hour) brings the
  same email in again: the thread shows it once and the phones stay quiet,
  because both copies carry the same Message-ID.
- **Outbound logging needs no setup.** It works as soon as the table exists.
- **Inbound needs steps 2 to 5.**

## Why replies bounced (Nov 2026)

The app sends from the `RESEND_FROM` address. That address is send-only: no
mailbox sits behind it. With no Reply-To, replies went to it and Google
answered `550 5.1.1 no such user`. `sendEmail` now always sets Reply-To
(`RESEND_REPLY_TO`, else `sam@wearekept.co.uk`, the one live mailbox).

## Steps

### 1. Create the table

From the repo root: `pnpm migrate`. Adds `EmailMessage`. Nothing else changes.

### 2. Get a receiving address in Resend

Two options. Start with A; move to B when you want a Kept address.

- **A. Resend's own address (no DNS).** Resend → Emails → Receiving → ⋯ →
  "Receiving address". It looks like `anything@<id>.resend.app`.
- **B. A Kept subdomain.** Resend → Domains → add `reply.wearekept.co.uk` →
  copy the MX record it shows into DNS. Use a **subdomain**: the root
  domain's MX must keep pointing at Google.

### 3. Create the webhook in Resend

- Resend → Webhooks → Add.
- **URL:** `https://<bellwood-api production host>/webhooks/resend/inbound`
- **Events:** tick `email.received`, plus the delivery events:
  `email.sent`, `email.delivered`, `email.delivery_delayed`, `email.bounced`,
  `email.complained`, `email.failed`.
- Leave `email.opened` and `email.clicked` unticked. We do not track opens
  or clicks on seller mail, and the route ignores them anyway.
- **One webhook does both jobs.** Resend's free plan allows one endpoint, so
  replies and delivery status share this URL.
- Copy the **signing secret**.

### 4. Set env vars on Vercel

| Project | Var | Value |
|:---|:---|:---|
| `bellwood-api` | `RESEND_INBOUND_WEBHOOK_SECRET` | the signing secret from step 3 |
| all three | `RESEND_REPLY_TO` | optional; only if replies should go somewhere other than `sam@wearekept.co.uk` |

**Check the API key.** `RESEND_TOKEN` on `bellwood-api` must be a **full
access** key. A sending-only key cannot read received mail: the message
still appears in the Inbox, but with a note in place of its body.

Redeploy `bellwood-api` after setting the vars.

### 5. Forward a copy from Gmail

In the `sam@wearekept.co.uk` Gmail: Settings → Forwarding → add the address
from step 2. Google emails a confirmation code to that address; it shows up
in the dashboard Inbox (and in Resend → Emails → Receiving). Enter the code,
then choose "forward a copy and keep Gmail's copy in the inbox".

### 6. Smoke test

1. Submit a test quote with a personal email address. The welcome email
   appears in `/inbox` under "Sent, no reply yet".
2. Reply to it from that personal address.
3. Within a minute: the reply is in Gmail, the phones buzz, and the seller is
   under "Waiting for you" in `/inbox` and "They got in touch" on Home.
4. Open them and reply. It arrives inside the same email thread, and they
   drop off both lists.

## Delivery status

Resend tells us what happened to each email we sent. The status sits on the
email in the thread:

| Status | Meaning | To-do on Home? |
|:---|:---|:---|
| Sent / Delivered | It left, or it arrived | No |
| Delayed | The receiving server is slow; Resend keeps trying | No |
| **Bounced** | The address rejected it | **Yes** |
| **Failed to send** | Resend could not send it | **Yes** |
| **Marked as spam** | The recipient reported it | **Yes** |

- A conversation with any of the last three shows **Not delivered** in the list.
- Events arrive out of order. A late "delivered" never hides a bounce.
- Only logged emails are tracked. Internal notifications are not logged, so
  their status is ignored.
- Needs no setup beyond ticking the events in step 3.

## Rules the code keeps

- **Nothing is auto-sent.** A reply from `/inbox` is typed and sent by a
  founder. The vendor-email hold (`OutreachHold`) is unchanged.
- **Own notifications are ignored inbound.** Mail from the `RESEND_FROM`
  address is dropped by the webhook, so forwarded app notifications do not
  show up as "replies".
- **Unknown senders do not raise a to-do.** They land in `/inbox` only. A
  to-do needs a sender we have emailed, or the contact on a deal or quote.
- **Sign-in emails are logged without their body** (partner magic links,
  plugin one-time codes): `sensitive: true` on the `sendEmail` call.
- **Inbound HTML is never rendered.** The Inbox shows text only.
- **Internal notifications are not logged.** Sends to `@wearekept.co.uk` or
  `@bellwoodslane.co.uk` are skipped.

## Known limits

- **Attachments** are counted, not stored. Open the email in Gmail.
- **Mail the founder writes from Gmail directly** is not in this log
  (`EmailMessage`). For a seller it still shows in their thread, from the
  Gmail email log (`DealEmail`, `docs/GOOGLE-WORKSPACE.md`), up to half an
  hour later.
- **An agent with two homes shares one conversation.** A seller's thread is
  per card.
- **WhatsApp cannot be read.** The thread shows only that it was opened.
