# Marketing access

_Written: 2026-12-13_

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
4. Send them the **sign-up link** shown on that page.
5. They sign up with **the same email** and confirm it with the code they
   are emailed. They land on the report.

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
| Its stage now (new, talking, viewing, offer, agreed, lost) | Scout leads, auctions, investors, the Book |
| A spreadsheet of the same list | Settings, or any button that changes or sends anything |

To see exactly what they see: **Marketing report** in the sidebar.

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

### Known gap, older than this feature

Pages under `(authenticated)` are gated by their **layout** only. Next.js
does not re-run a layout on every navigation, so a signed-in account that
is not a founder may be able to request a page's data directly. Sign-up
is open, so this applies to any account, not only a marketer's. Server
actions and API routes are not affected (they check `requireFounder`
themselves). Not yet proven or fixed; the fix is a founder check in
`apps/app/middleware.ts` or in each page.
