# Marketing access

_Written: 2026-12-13. Updated 2026-12-27: new page names; a founder keeps the menu on this page; our own words on the sign-in pages; what sign-in still needs._

A login for the person running the Google and Meta ads. They see **one
page**, the Marketing report. They cannot open the rest of the dashboard
and cannot change or send anything.

---

## For the founder

### Give someone access

1. **Get the paperwork signed first.** An NDA and data processing terms.
   The page shows sellers' contact details to someone outside Kept.
2. Open **Settings → Marketing access**.
3. Type their email. Press **Give access**.
4. **Invite them in Clerk.** Clerk dashboard → Users → Invitations →
   Invite, with **the same email**. Sign-ups are invite-only, so our
   sign-up page says "You need an invitation" to anyone without one. (The
   first marketer was sent the plain link on 13 Dec 2026, and got stuck
   there.)
5. They make their account from the **invitation email**. They land on the
   report. After that they sign in at the dashboard's sign-in page; a lost
   password is reset with **Forgot password?** there.

The list shows whether each person has signed up yet.

### Take access away

- **Settings → Marketing access → Remove.** It works on their next page
  load. No deploy.
- Do it the day the work ends.

### What they see

| They can see | They cannot see |
|:---|:---|
| Every enquiry: name, phone, email, address | Offers, valuations, asking prices |
| The advert, campaign and keyword it came from | Sellers' notes and chats, the deal email log |
| Its stage now (New, Talking, Viewing, Offer sent, Agreed, Lost, Spam) | Scouted homes, auctions, investors, homes we bought |
| A spreadsheet of the same list | Settings, or any button that changes or sends anything |

To see the same page: **Marketing report** in the menu, under Marketing. You
keep the menu down the side; they get the page on its own.

### Things to know

- **It is every enquiry**, not only the ones from ads. Unpaid search,
  direct visits and agent enquiries are listed too, each with its source.
- **"Stage now" is where the card is today.** A lost card does not say how
  far it got first.
- **Spam and duplicates are counted apart** from real sellers who were
  lost, so a bad ad shows up as a bad ad.
- **Each spreadsheet download is logged** (who, how many rows) in the
  Vercel logs for `bellwood-app`.
- **The page asks them not to contact sellers.** It has no call or email
  links. That is a request, not a lock: they can read the numbers.

---

## For engineers

Two roles (`apps/app/lib/dashboard-role.ts`):

| Role | Decided by | Can open |
|:---|:---|:---|
| `founder` | `requireFounder` (env allowlist), unchanged | Everything |
| `marketer` | A **verified** Clerk email on the `Setting` list `access.marketing` | `(marketing-view)` only |

Rules:

1. **A marketer never passes `requireFounder` / `isFounder`.** Every server
   action and API route gates on those. Do not loosen one to make
   something work for a marketer.
2. **Marketer pages live in `apps/app/app/(marketing-view)/`** and each
   page and route there calls `getDashboardRole()` itself. A layout is not
   re-run on every navigation, so a layout check alone is not enough.
3. **`(authenticated)` stays founder-only.** Its layout redirects a
   marketer to `/reports/marketing`.
4. **Fail closed.** A damaged setting, a failed read, or an unverified
   email means no access.
5. **The `select` in `apps/app/lib/marketing-report-queries.ts` is the
   privacy rule.** The founder cleared contact details only. Adding
   offers, valuations, notes or chats needs a founder decision, and a test
   (`marketing-report.test.ts`, "carries only the fields the founder
   cleared") fails if a field is added to the row.

Files:

| What | Where |
|:---|:---|
| Access list rules (pure) | `apps/app/lib/marketing-access.ts` |
| Role lookup | `apps/app/lib/dashboard-role.ts` |
| Report shaping, counts, CSV (pure) | `apps/app/lib/marketing-report.ts` |
| The one database read | `apps/app/lib/marketing-report-queries.ts` |
| Report page and CSV route | `apps/app/app/(marketing-view)/reports/marketing/` |
| Settings screen and actions | `apps/app/app/(authenticated)/settings/marketing-access/` |

### Founder pages are checked on every request (closed 13 Dec 2026)

Pages under `(authenticated)` used to be gated by their **layout** only.
Next.js does not re-run a layout on every navigation, and a request can ask
for just a page's data, so the layout check could be stepped round, by a
signed-in account that is not a founder and by a signed-out visitor too.

Now `apps/app/middleware.ts` checks every page request. Every path is
founder-only unless `apps/app/lib/founder-gate.ts` lists it as open
(sign-in, sign-up, `/api`, the Marketing report). A signed-out visitor goes
to sign-in; a signed-in account that is not a founder goes to the Marketing
report, which says "You are not on the list" unless they are. The
founder rule is shared with `requireFounder()` (`packages/auth/founder-rule.ts`),
so the two cannot disagree. Server actions and API routes still check
`requireFounder` themselves, and the layout keeps its own check.

Since 27 Dec 2026 there is a second lock as well: every page and layout asks
"is anybody signed in?" itself, first (`apps/app/lib/signed-in.ts`). If a
request ever gets round the middleware, the answer has nothing in it. What
happened that day is in `docs/LEARNINGS.md`.

If the founder list is by email (`FOUNDER_EMAIL_ALLOWLIST`), the middleware
looks the email up in Clerk and remembers it for a minute per server
instance. Setting `FOUNDER_USER_IDS` avoids that lookup.

### A founder sees "You are not on the list"

The page names the account they are on. Most often it is the wrong one, and
**Use another account** on that page fixes it. If it is the right one, the
founder list on Vercel does not have it: `FOUNDER_USER_IDS` on `bellwood-app`
holds each founder's Clerk user id (Clerk dashboard → Users → copy the
`user_...` id). The logs say which rule turned them away. The setting's name
is not on the screen on purpose: an ads person can land there too.

### Sign-in still runs on Clerk's development setting

Seen on the live app, 26 Dec 2026: its key starts `pk_test_`, and the sign-in
box says "Development mode". It works, and it is not where a finished app
should stay. Clerk's own words for a development setting are "a more relaxed
security posture" and "not suitable for production workloads", and it stops at
100 people.

What moving takes ([Clerk's guide](https://clerk.com/docs/guides/development/deployment/production),
read 27 Dec 2026):

1. **A web address of our own for the app**, such as `app.wearekept.co.uk`.
   Clerk does not take a `vercel.app` address for the real thing.
2. A few DNS records at the domain's company. They can take up to two days.
3. New keys (`pk_live_`, `sk_live_`) on `bellwood-app`.
4. Our own Google sign-in details, if "Continue with Google" stays.
5. **Everybody is new there.** People do not move over by themselves, so each
   founder signs up again, and `FOUNDER_USER_IDS` gets the new ids in the same
   go, or nobody gets in. Marketers are invited again.
6. Check that sign-up is still "invite only" there before anybody is given
   the address.
