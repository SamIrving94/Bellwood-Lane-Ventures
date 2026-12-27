# Bellwood Lane — Marketing Plan

_Last verified against the live site: 2026-12-27 (§3.1's timing and landing
lines only; the tracking paragraph in §4.2 on 2026-11-27; the rest was last
checked 2026-10-24)._

> **Hidden for now (founder decision, 11 Oct 2026):** the agent side
> (`/agents`, `/agents/score`, `/save-the-sale`, `/partners/signup`, the
> partner brief) and the methodology page (`/instant-offer/methodology`)
> return 404 and are unlinked. Every channel below that lands on them is
> paused until they come back, and no copy may say the methodology "is
> published". The switch is `apps/web/lib/public-sections.ts`.

> **Voice is governed by `docs/brand/KEPT.md` § Voice, not by §2 below.**
> The Aug 2026 Beth Sims pass superseded the May 2026 voice table. In
> code, the single source is `packages/ai/brand-voice.ts`
> (`KEPT_VOICE_RULES`), which every marketer prompt imports. Where §2 and
> KEPT.md disagree, KEPT.md wins. Two specific retirements: "numbers +
> specifics" no longer applies to probate copy (no numbers at all there),
> and no service level faster than the public promise may appear anywhere.

**Status:** May 2026 (v1).
**Audience:** CEO, Marketer, Liaison, Designer, Counsel.
**Companion docs:** `HANDOVER.md`, `PAPERCLIP-SYNC-BRIEF.md` §5.6.

---

## §1 The frame — two customers, one brand

Bellwood markets to **two distinct customers** that need entirely different
content, channels, and tone. Same brand, same promises, different surface
area.

| | **Estate agents** | **Vendors (sellers)** |
|---|---|---|
| Frequency | Repeat (~5 viable moments/year) | One-time |
| State of mind | Time-pressured but professional | Distressed, often embarrassed |
| What they search for | Trust + reliability + revenue | Help + speed + privacy |
| Time horizon | Weeks/months (relationship) | Hours (panic) |
| Where they look | LinkedIn, email, IG (lurking), word-of-mouth | Google search, Meta retargeting, solicitors |
| Trust threshold | Medium (peer-to-peer) | Very high (fear of being ripped off) |
| Volume potential | 200/yr long-term | 50–80/yr long-term |
| Cost per acquisition | High — pays back many times | High — pays back once, bigger margin |
| Approval rule | Held draft, CEO approves, auto-send permitted | **Always held, CEO approves, never auto-send** |

**Key insight:** vendors don't follow Instagram. They Google in private at
11pm, on a phone, after a difficult day. Agents don't read distress-blog
posts; they network on LinkedIn and reply to peer-style emails.

**Strategic principle:** authenticity over volume. *"We won't buy any home"*
is positioning, not a tagline. Volume claims look desperate; selectivity
reads as confidence. This rule shapes every piece of marketing.

---

## §2 Brand voice — the one rule that binds both audiences

| Don't | Do |
|---|---|
| Adjectives, superlatives | Numbers + specifics |
| "Get cash today!" | "Some questions about how this works" |
| "We buy any house" | "Here's what we won't buy" |
| Stock smiling families | Anonymised real transactions |
| Countdown-timer urgency | The one-week offer lock is enough |
| "UK's most trusted" | "We're a small UK firm. Here are our credentials." |
| Jargon | Plain English |

The voice that emerges: **professional, specific, slightly dry,
unapologetic about being selective.** Closer to a chartered surveyor than
a property influencer. Agents read it as confidence; vendors read it as
trustworthy. Designer + Counsel review every page to catch tone drift.

---

## §3 Vendor segments (5)

In priority order for Bellwood's economics:

### 3.1 Probate executors (highest priority)

- **Why:** underserved, and speed genuinely helps. The price can be
  agreed early, and the sale completes once the grant arrives. Never promise
  the grant date itself (founder, 27 Dec 2026).
- **Framing (binding, Aug 2026):** do NOT sell on the IHT clock or carrying
  costs. No numbers. The message is closure and getting back to what matters.
  See `docs/brand/KEPT.md` copy-truth rules.
- **Channel:** Google search, solicitor referrals, local press in target
  postcodes
- **Landing:** `/probate` (search). Meta ads go to **`/inherited`** (13 Dec
  2026): the same probate copy, noindex and not in the site map, with a form
  that saves name, phone and email first, then asks the property and three
  questions (relationship to the home, probate stage, on the market), all
  required, and ends on the Google Calendar booking page.
  Since 15 Dec 2026 every seller form (homepage, `/sell`, every situation
  page) works the same way: contact details first, saved at once, every
  field required, booking page last.
- **Content:** probate-specific blog posts, anonymised executor case studies

### 3.2 Chain break vendors going direct

- **Why:** Most go via their agent (we capture them via the agent flow). A
  slice search direct out of frustration.
- **Channel:** Google search ads on chain-break terms
- **Landing:** `/save-the-sale`
- **Content:** "what happens when your buyer pulls out" guide

### 3.3 Mortgage-refused / survey down-valued vendors

- **Why:** Mostly the agent's job. Some search direct, especially weekends.
- **Channel:** Google search, lower volume
- **Landing:** `/save-the-sale`
- **Content:** rolled into chain-break library

### 3.4 Distressed sellers (divorce, repossession, financial)

- **Why:** Highest sensitivity. Done badly = vulture. Done well = trusted.
- **Channel:** Carefully — Google search with empathetic copy
- **Landing:** `/your-situation` (live from 12 Sep 2026): the "Something
  else?" catch-all the founder chose over a money-specific door (quickly,
  quietly, discreetly, a tailored process). Records as `other`. Its honest
  version signposts StepChange and Citizens Advice, as does the won't-buy
  page. A distress-specific page is not built; if one is, it carries the
  same signpost, and Counsel reads every word before paid traffic points
  at either.
- **Front door:** the `/sell` reason index row "Something else?" links to it.
- **Content:** **don't run paid here until Counsel has reviewed every word.**
  Reputational damage is permanent.

### 3.5 Problem property vendors

- **Why:** Niche, highest margin. Knotweed, short lease, cladding, structural.
- **Channel:** Long-tail SEO does most of the work
- **Landing:** `/problem-property` (live from 12 Sep 2026): major
  refurbishments, structural issues, knotweed, a short lease, a lender that
  says no. Records as `problem_property`. The won't-buy page's "Problem
  property" route points here too.
- **Front door:** the `/sell` reason index row "My property has a problem or
  needs work" links to it.
- **Content:** frank — what we'll buy, what we won't, typical discount

---

## §4 Channel mix

### 4.1 Estate agents

| Channel | Use | Cadence |
|---|---|---|
| **LinkedIn (org + founder personal accounts)** | Education, case studies, organic reach to peers | 5×/week target |
| **Email outreach** | Targeted to firms surfaced by Monday prospecting cron | Weekly batch |
| **Instagram (lurking proof)** | "Houses we've offered" / "Houses we've sold" — agents scroll, not engage | 3–5/week (deal-rate dependent) |
| **WhatsApp** | Direct to existing contacts, no broadcast | Per-contact |

### 4.2 Vendors

| Channel | Use | Spend share |
|---|---|---|
| **Google Search** | Distress keywords, postcode-targeted | 50% |
| **Google Performance Max** | Broader intent, retargeting | 15% |
| **SEO content** | Long-tail organic — slower but compounds | (Time, not money) |
| **Meta retargeting** | Visitors who hit `/sell` but didn't submit | 10% |
| **Local press + direct mail** | Probate-specific in target postcodes | 10% |
| **Solicitor partnerships** | Probate + divorce lawyer referrals | 10% |
| **TikTok** | Younger probate executors — test only | 5% |

**Tracking is consent-gated (Oct 2026).** The Google Ads tag and Meta Pixel
load only for visitors who accept *advertising* cookies in the site banner;
Google Analytics only for those who accept *analytics*. Retargeting audiences
and conversion counts therefore cover consenting visitors only — expect them
to under-count, and judge CPA on enquiries in the dashboard, not ad-platform
numbers alone. Private pages (offer, timeline, viewing, `/save-the-sale`)
never send their own URL; they count under a stand-in (`/journey/offer-letter`
etc.) so they can still feed audiences and exclusions. Every funnel step and
form submission is sent as an event, and a submission with advertising consent
carries hashed contact details (Google enhanced conversions, Meta advanced
matching). Event names for the ad manager: `docs/marketing/TRACKING-EVENTS.md`.
**The dashboard is the complete count (Nov 2026):** every form sent from the
site saves which advert, search or site brought the person, consent or not,
and the Marketing report (`/reports/marketing`) shows enquiries per source and
per advert, with the stage each one is at now. The platform is known with nothing changed in the ad
accounts; naming the advert needs UTM tags on the ad's link (same doc).
Setup as it is live (checked 26 Nov 2026): GA and the GTM container are set in
code (`apps/web/lib/consent-tags.ts`); the Google Ads conversion tags and the
Meta Pixel run inside that GTM container, and `NEXT_PUBLIC_GOOGLE_ADS_ID` and
`NEXT_PUBLIC_META_PIXEL_ID` are unset. Leave them unset while that is so, or
each event counts twice. Settings the privacy notice relies on are listed in
`apps/web/app/legal/privacy/page.tsx`.

**Phase 1 budget:** £1,000/month on paid acquisition. Track cost-per-form-
submission tightly. If a segment is <£250 CPA, scale. If >£600 CPA, kill.

**What's NOT in either mix:** X (Twitter) — neither audience is there. No
billboards. No radio.

---

## §5 The four content streams

### Stream 1 — Instagram: "Houses we've offered"

- **Audience:** mixed (agents lurking, vendors searching, investors)
- **Content:** every signed binding offer becomes a post. Anonymised
  exterior, postcode area only (e.g. "M14"), trigger, offer figure,
  completion days
- **Cadence:** every offer issued (5–10/week at scale, 1–2/week at start)
- **Owner:** Marketer drafts, CEO approves, Liaison posts

### Stream 2 — Instagram: "Houses we've sold"

- **Audience:** investors + agents (resale signal) + vendors (success proof)
- **Content:** every completed resale. Story arc: bought from chain break
  in N weeks (use the real number — never claim faster than the deal
  actually completed) → refurbished → resold via [agent name] in N weeks
- **Cadence:** every completion (1–2/month → builds gradually)
- **Owner:** Marketer + Counsel draft, CEO approves, Liaison posts

### Stream 3 — LinkedIn: estate agent education

- **Audience:** branch managers + partners at independent agents in our 16
  target postcodes
- **Content:** chain-break stats, anonymised case studies, "what to do
  before you re-list" angle, tagging working partners (with permission)
- **Cadence:** 5×/week target by Day 90
- **Owner:** Marketer drafts, CEO approves, Liaison or founder posts

### Stream 4 — Vendor SEO + paid

- **Audience:** vendors in distress
- **Content:** distress-question blog library (~30 posts in 90 days),
  anonymised vendor case studies, the 5 trust artefacts (§7), paid ad
  variants per segment
- **Cadence:** 2 SEO posts/week, ad copy review monthly
- **Owner:** Marketer drafts, **Counsel reviews every piece** (CPR 2008,
  NTSELAT, ICO, AML), CEO approves

---

## §5a Guides — the evergreen question library (17 Sep 2026)

_Founder decisions, 17 Sep 2026: evergreen questions are what we publish;
news reaction is LinkedIn's job; one guide a week, not two; Reddit is the
listening source worth having, X is not._

**What it is.** A short library at `/guides` on the public site. Each guide
answers ONE question a seller, executor or agent types into Google in March
and again in September. The list lives in code
(`apps/api/app/cron/_lib/guides/evergreen-questions.ts`, ~23 questions, one
per week for a year before it repeats). The answer does not change with the
news; the opening hook does.

**How a guide is made.**

1. **Listen** (Saturday 06:00). `/cron/guide-research` reads the last seven
   days of UK property trade feeds (Property Industry Eye, The Negotiator,
   HM Land Registry news) and, when a Reddit script app is configured,
   r/HousingUK, r/LegalAdviceUK and r/UKPersonalFinance. A dead source is a
   line on the card, never a missed week.
2. **Pick.** The model ranks the unwritten questions against those signals
   and returns three candidates, each with a hook and the signal indices
   that justify it. It can only cite what it was shown.
3. **Draft.** The top pick goes through `/agents/marketer/draft-blog` in
   Kept voice with the hook and only those sources, then the compliance
   audit. A `GuidePost` row (status `draft`) and one queue card land in
   /marketing.
4. **Review and publish.** The founder reads the card, Approves (keeps it)
   or Publishes (live at `/guides/<slug>` within five minutes, in the
   sitemap, indexable). Nothing in the cron path can publish.

**What we do not do.** No news-reaction posts. No second guide because the
cron can. No X search (no free API; the audience is on LinkedIn and Google).
No figure, band or percentage in a guide, ever. Every guide ends "an honest
steer, not advice" with the StepChange and Citizens Advice line.

**Honest expectation.** A new domain ranks slowly. Six to eighteen months of
weekly guides and a handful of referring links before search traffic is
material. The guides also serve as the answers we link to from outreach and
from the situation pages, which is value from week one.

---

## §6 Internal workflow — who does what

| Workflow | Owner | Approval | Cadence | Cron route |
|---|---|---|---|---|
| Post-offer IG copy + photo selection | **Marketer** | CEO | After every signed offer | `/cron/marketer-daily` |
| Post-resale IG copy + photo | **Marketer** | CEO | After every completion | `/cron/marketer-daily` |
| Weekly LinkedIn educational content | **Marketer** | CEO | Sun evening for week ahead | `/cron/marketer-weekly` |
| Monday prospecting → first-touch DMs/emails | **Marketer** | CEO | Mondays after `/cron/agent-prospecting` fires | `/cron/agent-prospecting` (already existed) |
| LinkedIn comments + DM reply drafts | **Liaison** | CEO | Within 4h of inbound | `/cron/event-poller` |
| Evergreen guide — listen, pick, draft (see §5a) | **Marketer** (`/cron/guide-research`) | **CEO** publishes from /marketing/guides | 1/week | `/cron/guide-research` (Sat 06:00) |
| Anonymised vendor case study | **Marketer + Counsel** | CEO | After every completion | `/cron/marketer-daily` |
| Paid ad copy variants | **Marketer** | CEO | Monthly | `/cron/marketer-monthly` |
| Inbound vendor reply | **Liaison** | CEO (always) | Within 2h | `/cron/event-poller` |
| Solicitor outreach (probate + divorce) | **Marketer** | CEO | Monthly batch | `/cron/marketer-monthly` |
| Distress-page compliance audit | **Counsel** | — | Quarterly | manual (no cron yet) |
| Founder LinkedIn personal posts | Founders draft, **Marketer suggests** topics | None — your voice | 1–2/week | manual (founder's voice, not automated) |
| Weekly performance digest to CEO | **Marketer** | CEO read-only | Sunday evenings | `/cron/weekly-patterns` (already existed) |

Each cron creates `FounderAction` records that surface in `/marketing/queue`
for approval. No vendor-facing content is sent without explicit CEO
approval per §11.

**Iron rule:** no public-facing content goes live without CEO approval.
The platform's existing "vendor comms always held" extends to **all
external content**.

---

## §7 Trust artefacts (one-time builds, priority order)

These pages earn trust and stay live forever:

1. **`/why-we-wont-buy-any-home`** — biggest single brand differentiator
2. **Founder bios with real photos + credentials** — humans build trust
3. **3 short founder videos** (60–90 sec each), phone-shot, raw:
   - *"Why we started Bellwood"*
   - *"Our promise to vendors"*
   - *"What we won't buy"*
4. **`/live` quarterly completion-rate page** — published per our promise
5. **`/probate`** — dedicated probate-executor landing (LIVE)
6. **`/sell/distress`** — divorce/repos with charity signposting
7. **`/sell/problem-property`** — knotweed, short lease, cladding
8. **Press kit page** for journalists/bloggers writing about cash buyers
9. **Methodology page review** — already exists at `/instant-offer/methodology`,
   verify vendor-friendly

Items 1–3 + 5–7 are full pages, deliverable inside 2 weeks if Marketer +
Counsel write the copy and Engineer + Designer ship the build.

---

## §8 The "We won't buy any home" page (anchor asset)

This is the **single most differentiating asset** for both audiences.

**Voice:** confident, specific, slightly contrarian. Disarms the
"vulture cash buyer" suspicion in 30 seconds.

**Structure:**

1. The headline claim — *"Some companies will buy any home. We won't."*
2. The four trigger situations we DO buy (chain break, mortgage refused,
   survey down-valued, probate, problem property)
3. The four situations we DON'T buy + what we recommend instead:
   - Working chain — high-street agent
   - Testing the market for an aspirational price — we can't help
   - In family mediation / social services — legal advice first, not a buyer
   - Where a faster sale leaves untenable debt — StepChange link
4. Two short paragraphs on why selectivity is in the vendor's interest
5. CTA — `/save-the-sale` form for genuine fall-throughs

**SEO bonus:** earns inbound links from money-advice sites (StepChange,
MSE, Citizens Advice). Huge domain authority lift over 12 months.

---

## §9 The 30/60/90 plan (combined)

### Days 1–30 — foundations on both sides

- Engineer: scaffold `/why-we-wont-buy-any-home`, `/probate`,
  `/sell/distress`, `/sell/problem-property` routes
- Marketer: 8 distress-question blog posts (vendor) + 5 LinkedIn templates
  + 5 email outreach templates (agent)
- Counsel: review every piece of copy
- Designer: 4 Canva master templates (offered / sold / education / case
  study) + the trust artefact wireframes
- CEO: open IG + LinkedIn business accounts; record 3 founder videos
- Founders: identify 5 probate solicitors in patch for Marketer to outreach

### Days 30–60 — first acquisition

- Vendor paid launch: £1k/month split per the channel mix
- SEO publishing: 2 posts/week, CEO + Counsel review
- LinkedIn cadence to 3×/week (organic agent side)
- Solicitor outreach: first batch out
- Engineer: image-gen API for Stream 1 + 2 IG posts
- Liaison: inbound pipeline working — CEO approves replies within 2h

### Days 60–90 — segment optimisation

- Identify winning vendor segment (likely probate); double its budget
- Halve the losing segments
- 3 anonymised vendor case studies live
- Quarterly completion-rate page launches
- LinkedIn cadence to 5×/week
- IG cadence matches deal volume (3–5/week)
- UTM tracking everywhere — measure which channel feeds which deals
- Marketer's weekly digest reports the 4 numbers that matter (§10)

---

## §10 Measurement — only 4 numbers per side

### Vendors

1. **Cost per form submission**, by channel + segment. Target: <£250.
2. **Form-to-accepted-offer conversion**. Target: 30%+.
3. **Accepted-to-completed conversion**. Target: 80%+.
4. **Cost per completed deal** all-in. Target: <£1,500 in Phase 1, <£800 in
   Phase 2.

### Agents

1. **Outreach-to-reply rate**, by channel. Target: 15%+ on personalised LinkedIn DM, 5%+ on cold email.
2. **Reply-to-deal-submitted rate**. Target: 20%+.
3. **Submitted-to-completed conversion**. Target: 50%+ (with Phase 1 high
   variance).
4. **Cost per completed deal from agent acquisition**. Target: <£500 in Phase 1.

If Marketer's weekly digest reports these 8 numbers, CEO can run the whole
funnel from a 2-minute Sunday read.

---

## §11 Compliance + reputational guardrails

These are **non-negotiable**. Counsel enforces.

### Vendor side

- Every blog post + landing page reviewed for Consumer Protection from
  Unfair Trading Regulations 2008 (CPR)
- NTSELAT material information guidance — fee disclosures must be in
  writing before the vendor signs
- ICO + UK GDPR — minimum data, proper retention, opt-out on every email
- ASA / CAP codes — every claim substantiated with linked source
- No emotional manipulation. No countdown timers. No false urgency.
- Distress-targeted ads must signpost free debt advice (StepChange,
  Citizens Advice)

### Agent side

- PECR — opt-out on every email (B2B exemption applies for corporate addresses
  but opt-out still required)
- LinkedIn outreach must be relevant + non-spammy (LinkedIn's TOS + good practice)
- Honest claims — completion rates published quarterly, including failures

### Anonymisation rules (both sides)

For every IG post, case study, or any content referencing a real property:

- Postcode **area** only (M14, not M14 5AB)
- No exterior photo showing street numbers, distinguishing features, neighbour
  identification
- No vendor names, executor names, or solicitor names without explicit
  written consent
- No mention of family circumstance specifics (illness, death cause,
  divorce details)
- 30-day delay between completion and any post that could identify the property
  via timing

---

## §12 What this plan does NOT do

Things the board may want eventually but aren't in scope here:

- ❌ Billboards / outdoor advertising
- ❌ TV or radio
- ❌ X (Twitter) — neither audience is there meaningfully
- ❌ Pinterest, Reddit, Discord
- ❌ B2C influencer marketing
- ❌ Affiliate programmes
- ❌ White-labelled lead generation
- ❌ Multi-language (UK English-speaking only for Phase 1+2)

If the board wants any of these, raise as a `general` priority `medium`
FounderAction with a P&L proposal. Don't ship without explicit approval.

---

## Changelog

### 2026-05-08 (v1)

- Initial consolidated marketing plan covering both customers
- Replaces ad-hoc marketing notes scattered across HANDOVER.md and chat
- Companion to PAPERCLIP-SYNC-BRIEF.md §5.6 (Paperclip workflow detail)
