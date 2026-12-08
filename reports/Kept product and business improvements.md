# Fix the handover before buying clicks

_Research report for the founder. Written 8 Dec 2026._
_Built from the six note files in `research_notes/Kept product and business improvements/`._
_Read-only research. Nothing was changed in the code, the database, PostHog, Vercel or any ad account._
_This is research, not legal, tax or financial advice._

---

## The short version

- **The biggest gains are fixes, not new features.** Kept is paying for clicks it cannot measure. It may also be slow to answer the sellers it wins.
- **About £776 of ads in two weeks bought between 8 and 11 enquiries.** The count depends on whose numbers you trust. Some are tests. Nobody has counted how many are real sellers.
- **Both ad platforms are bidding blind.** Google Ads counts no conversion at all. Meta's website ad set chases an event the site never sends.
- **A website enquiry seems to land in "Talking", not "New".** It sends no "call now" alert. The public promise is a reply in 24 hours.
- **The site is fast and honest, but it shows no proof.** No reviews. No membership numbers. No phone number.
- **The market's top fear is a price cut after survey.** Kept's way (view first, then one written offer that holds) answers that fear. No rival publishes proof that they hold. Kept could.
- **The strategy papers describe a business Kept no longer runs.** The model, the funding and several legal items are still open.
- **Every number here is small.** 406 visits, 24 form starts, 14 form sends, 7 Meta leads. Treat every rate as a pointer, not a result.

### How sure each finding is

Every finding below carries one of these tags.

| Tag | What it means |
|:--|:--|
| **[Measured]** | Read on 8 Dec 2026 from PostHog, the Meta ad account, the Google Ads tables synced into PostHog, or Vercel logs. |
| **[Tiny sample]** | Measured, but on so few cases that chance could explain it. |
| **[Code only]** | Read in the repo. Not checked against the live site or the database. |
| **[Docs]** | What Kept's own docs and pull requests say. Some are stale. |
| **[Web, unchecked]** | From a search-result summary. The page itself was not opened. `gov.uk`, `sra.org.uk`, `tpos.co.uk` and `asa.org.uk` were blocked. **All web findings in this report carry this limit.** |
| **[View]** | My reading. Not a finding. |

**One thing could not be checked at all:** the database. The `bellwood` connector failed. So real counts of enquiries, calls, viewings, offers and completions are **not in this report**.

---

## What to do first

### This week: stop the leaks (no new strategy needed)

| Rank | Do this | Why | How sure | Size |
|:--|:--|:--|:--|:--|
| **1** | **Google Ads:** switch on one counted conversion. Fix the link that lands on `/sell#how`. Find which ad lands on the privacy page. Add negative keywords. Cap daily spend until done. | £516.84 for 1 enquiry. All 8 conversion actions are switched out of the count. Spend hit £198.73 in one day. | Measured. The 1 enquiry is a tiny sample. | Hours, in the ad account |
| **2** | **Meta:** point the Website ad set at `Lead`. Remove Audience Network. Check each ad's link tags. | It optimises for `CompleteRegistration`: 0 events in 27 days. Audience Network sent 49 visits that stayed about 2 seconds. | Measured | Hours, in the ad account |
| **3** | **Meta ad wording:** add the exceptions to "No renegotiation". Swap "Get quote" for "Learn more" or "Contact us". | The site states three exceptions. The ad states none. "Get quote" promises a figure Kept does not give before viewing. | Ad text measured. Ad rules are web, unchecked. | Minutes |
| **4** | **Website enquiries:** start them at **New**. Send the "call now" email to both founders. Check at 24 working hours, not 2 days. | Today they start at "Talking" with no timer and no alert. Only Meta leads raise an alert. | Code only. Check live cards first. | Small code change with a test |
| **5** | **Label every enquiry so far by hand:** real, test, qualified. Then finish and merge the two open measurement drafts (PR #186, PR #202). | 14 site sends and 7 Meta leads. Nobody knows how many are real sellers. Every ad decision depends on this. | Gap | 20 minutes of founder time |
| **6** | **Form:** show why a send failed, with an email link. Add an event for "address refused". Add phone-keyboard basics. | One seller was refused three times and shown no reason. 93% of `/sell` visitors never get an address accepted, and nobody can see why. | Measured (1 seller). Code only for the fix. | Days |

### This month: make every claim true, then finish what the site promises

| Rank | Do this | Why | How sure | Size |
|:--|:--|:--|:--|:--|
| **7** | **Check the redress and AML registrations are in place.** Publish the numbers and links. Pay the ICO fee. Fix the regulatory page. Get the offer letter read by a solicitor. | The ICO claim sat on the site for months and was untrue. The same kind of claim is made for PRS and HMRC with no number shown. The offer letter says 14 days. The site says a week. | Docs and code only. Not a finding that the claims are false. | Founder and solicitor time |
| **8** | **Seller offer step:** letter drafted by the system, approved and sent by a person. The seller's timeline moves when the card moves. | The offer step is where the promise is most exact and the tooling is thinnest. | Code only | 1 to 2 weeks |
| **9** | **A second way in:** a phone number, a link to the founder's own WhatsApp, or "ask us to call you". | The only routes in are the form and one email address. | Code only. The benefit is my view. | Days, plus someone to answer |
| **10** | **Write the model down.** Who completes if no investor takes a pack? Get the stamp duty advice and the funding line. | Three models, none ranked. Funding was an open task in August and nothing since records it done. | Docs | Founder decisions |
| **11** | **Record "offer made" against "price paid" from deal one.** | It is the one proof no rival publishes. It costs nothing to start. | Web, unchecked. View. | Minutes per deal |
| **12** | **One Meta test at a time.** First add a postcode to the instant form. | £20 a day cannot feed two tests. With no postcode, every lead needs a call before anything is known. | Tiny sample | Weeks per test |

**On rank 9:** a `wa.me` link opens your own WhatsApp. It is not the unofficial client you removed on 23 Nov. A public phone number only helps if someone answers it.

### Needs your second yes (strategy-shaped)

Your rule is **challenge before building**. So each idea comes with its strongest case against. Each should ship dark until one real user proves it.

| Idea | Case for | Strongest case against |
|:--|:--|:--|
| **New situation pages** (arrears and repossession, short lease, a move into care, landlords) | The form, the plugin and the guides already know these situations. No page serves them. | No search numbers were gathered. `/probate` drew 44 landings and 1 form start, so a page alone does not convert. Distress copy needs a legal read. |
| **Solicitors and advisers name Kept as one option of three** (agent, auction, cash) | Referrals are lawful when disclosed. No cash buyer was found publishing terms. | Keyhole met this wall in August: executors are personally liable for under-selling. Payback is slow. The compliance opinion is still open. |
| **Agent chain rescue: "we protect your fee"** | 38% of fall-throughs happen in the first four weeks. The agent hears first. | You hid the agent side on 11 Oct. There is no relist workflow. It ties up capital. |
| **Publish the price-hold record** | Nobody else does. It answers the top seller fear. | There are no completions to publish yet. One bad deal on a tiny base looks terrible. A published claim is one the CMA can test. |
| **Join the trade body (NAPB)** | Consumer guides tell sellers to look for it. | It needs The Property Ombudsman. Kept is in the Property Redress Scheme. Cost and entry rules were not found. |
| **List the plugin in the ChatGPT and Claude directories** | Assistant visitors are few but high intent. | Kept has had 0 assistant visits and 0 plugin events. No source shows a listing brings enquiries. |

### Leave alone for now

- **Speed claims and on-screen figures.** Rivals lead with both. Your rules forbid both, and the evidence backs your rules.
- **Letters to executors from probate records.** Lawful in principle, hard to justify for the newly bereaved, and cold mail answers at about 0.9%.
- **Head-term SEO** ("sell house fast"). A links-and-spend contest.
- **More valuation work** before the backtest has a reading.
- **Meta "quality lead" optimisation.** About 12 leads a month is far too few.

---

## Ads: £776 bought 8 to 11 enquiries, and both platforms bid blind

### What the money bought

| Channel | Dates | Spend | Enquiries | Cost each | How sure |
|:--|:--|--:|--:|--:|:--|
| **Google Ads** | 26 Nov to 8 Dec | £516.84 | 1 site send | about £517 | Measured. Tiny sample. |
| **Meta, instant form** | 25 Nov to 7 Dec | £131.00 | 5 leads | £26.20 | Measured. Tiny sample. |
| **Meta, website ad set** | 25 Nov to 7 Dec | £128.31 | 2 (Meta's count) or 5 (PostHog's count) | £64 or £26 | The two counts disagree. |

Sources: Google Ads and Meta tables in PostHog ([PostHog SQL](https://eu.posthog.com/project/235869/sql)); the Meta ad account, read 8 Dec 2026.

- **By the marketing plan's own rule, Meta passes and Google is unproven.** The plan says scale under £250 per form send, and kill over £600 (`docs/marketing/PLAN.md:180-181`). **[Docs]**
- **Spend is running ahead of the plan.** The plan's Phase 1 budget is £1,000 a month. Meta alone runs at about £600 a month, on cold prospecting. The plan pencilled Meta at 10%, for retargeting only. **[Measured]** against **[Docs]**
- **Quality is unknown.** No one has labelled which leads were real owners who took the call.

### Google Ads

- **No conversion counts.** There are 8 conversion actions. Every one is excluded from the conversions metric. The campaign shows 0 conversions, so bidding has no target ([PostHog inbox report](https://eu.posthog.com/project/235869/inbox/2bc5e122-7328-5e2f-bcd4-165a095dc31f)). **[Measured]**
- **Clicks cost about £10.77 each.** 48 clicks for £516.84. Daily cost rose from £6.65 to **£198.73** on 6 Dec. **[Measured]**
- **Nine mobile clicks (£112.14) landed on `/sell#how`.** That section is about five screens below the form. **[Measured]**
- **Seven paid visits landed on the privacy page.** **[Measured]**
- **About a third of the search terms look wrong.** Examples: "how to calculate cgt on inherited property", "sell house privately", "how does springbok properties work", "buy probate property uk". **[Measured]** The "third" is my estimate. **[View]**
- **Google visitors read but rarely start.** 54 visits, 2 form starts, 1 send. Typical time on page is 19 to 31 seconds. At the site's usual rate, 3 or 4 starts were expected. This is a warning, not a verdict. **[Tiny sample]**

### Meta

- **The Website ad set optimises on nothing.** Its goal is `CompleteRegistration`. That event fired **0 times in 27 days**. `Lead` fired 18 times. **[Measured]**
- **Audience Network buys accidental taps.** It took £8.61 and gave 41 of the ad set's 59 link clicks. On the site: 49 visits, 0 form starts, a typical stay of 2.3 seconds. **[Measured]**
- **Facebook and Instagram clicks are the best traffic Kept buys.** 19 visits, 5 form starts, 5 sends. One send was flagged as an internal test. **[Tiny sample]**
- **The ad that names the situation wins.** "We buy inherited property" gave 4 of the 5 form leads at £21.50 each. "Every promise, kept." tells a stranger nothing. **[Tiny sample]**
- **Leads have slowed.** Six in the first seven days. One in the next six. £71.57 was spent from 4 to 8 Dec with no lead. Chance, a creative swap on 4 Dec, or early wear-out cannot be told apart yet. **[Tiny sample]**
- **Age and interest targeting are not available.** Kept's ads sit under Meta's housing category. Location and the words in the ad are the only dials. **[Measured]** from Kept's own set-up. Meta's rule page was not opened. **[Web, unchecked]**
- **The instant form asks no postcode.** So there is no valuation, and a founder must phone every lead first. The code already accepts a postcode and street address (`docs/META-LEADS.md`). **[Docs]**
- **Meta sees about a quarter of real clickers.** Its pixel only fires after cookie consent: 5 landing-page views from 18 Facebook and Instagram clicks. That is a privacy choice Kept made on purpose. It should stay. **[Measured]**

### Where the two data sources disagree

- **Link tags.** The Meta tool showed no tags on any ad. PostHog shows 68 visits tagged `fb`, `ig` or `an`. So at least some ads are tagged. Another 50 Meta visits carried no tag, and only 4 of those were from the UK. **Check each ad by hand.**
- **Website leads.** Meta credits both of its website leads to Audience Network on 27 Nov. PostHog shows no Audience Network visit ever starting the form. The Enquiry log is the only thing that can settle it.
- **So do not pause the Website ad set on Meta's count alone.** Fix the event, drop Audience Network, then label the enquiries. **[View]**

### What rivals run on Meta

Read from Meta's Ad Library on 8 Dec 2026. It shows headlines and dates only. No body text, images or spend. **[Measured]**

- **The category is crowded.** About 1,629 active UK housing ads match "sell your house fast". Only 21 match "probate property".
- **Rivals lead with speed and an instant figure.** "Cash Offer Within 24 Hours" (Sold by Sunday). "Sold in as little as 7 days" (Bettermove). "Get A Cash Offer For Your House > Enter Postcode" (Springbok).
- **Nobody leads with a price that holds.** Only Bettermove's "A firm offer and a date in the diary" comes near. Nobody says who they are wrong for.
- **A local buyer is advertising in Kent** (Swale Homes).

### Rules on what an ad can say

- The advertising regulator has ruled against quick-sale ads for **absolute claims**, such as "Cash in Bank in 7 Days 'Guaranteed'" ([ASA, Rapid Sale](https://www.asa.org.uk/rulings/rapid-sale-a15-304018.html)), and for keeping a key condition in small print ([ASA, BDW Trading](https://www.asa.org.uk/rulings/bdw-trading-ltd-a13-242103.html)). **[Web, unchecked]**
- **Kept's ads say "No renegotiation." flat.** The site says the same, then lists three exceptions and says the seller can walk away at no cost (`apps/web/app/sell/page.tsx:152`). `docs/brand/KEPT.md` says the exceptions are "always stated". **[Measured]** ad text, **[Code only]** site text
- **"No fees to the estate"** should be checked against "sellers pay their own legal costs". **[View]**

---

## The site: nine in ten visitors never get an address accepted

### Traffic is tiny and almost all paid

- **406 real visits in 64 days.** 276 were from the UK. A "visit" is a PostHog session, and a page reload counts as a new one. PostHog only has data from 5 Oct 2026 ([PostHog SQL](https://eu.posthog.com/project/235869/sql)). **[Measured]**
- **About 115 visits a week now**, since ads began on 25 Nov. **[Measured]**
- **Search brings almost nothing.** 6 organic visits in the whole window. **[Measured]**
- **AI assistants bring nothing yet.** 0 visits from ChatGPT, Claude or others. 0 plugin events. **[Measured]**
- **The team's own visits pollute the numbers.** One desktop opened `/sell` 48 times in two weeks. The fix is an open draft (PR #186). October's "conversions" are probably partly tests. **[Docs]**

### Where people drop

| Step on `/sell` | Visits | Kept from the step before |
|:--|--:|--:|
| Landed | 320 | |
| Address accepted | 21 | 6.6% |
| Reached condition step | 20 | 95% |
| Reached situation step | 18 | 90% |
| Reached contact step | 16 | 89% |
| Sent | 11 | 69% |

**[Measured]**, **[Tiny sample]**

- **The big loss is before the form.** About 93% never get an address accepted. The first event only fires **after** the postcode check passes. So "ignored the form" and "typed an address and was refused" look the same. **[Measured]**
- **Once started, most finish.** 14 of 24 sent, across both forms. The one real leak is the contact step: 4 of 18 stopped there. **[Tiny sample]**
- **Phones do worse.** Mobile: 3.9% start, 2.0% send. Desktop: 7.0% and 3.7%. Paid traffic is over 75% mobile. **[Tiny sample]**
- **About half never scroll past the first screen.** 42% on phones, 57% on desktop. On phones the form sits below a tall photograph (`apps/web/app/sell/page.tsx:284-296`). **[Measured]**, **[Code only]**
- **Speed is not the problem.** The main content loads in about 1.0 second on UK phones. **[Measured]**
- **`/probate` gets visits but few starts.** 44 landings, 32 of them paid, 1 form start. **[Tiny sample]**
- **One seller hit a dead end.** Three sends were refused. The page said "That didn't go through" with no reason and no email link. The seller then sent through another page's form. It is still unfixed ([PostHog inbox report](https://eu.posthog.com/project/235869/inbox/c0a26c54-53ba-5b0e-b24d-3e72bbede913)). **[Measured]**, one case

### What cannot be seen today

- Whether anyone **tried and failed** the address box.
- **Errors on a seller's phone.** No JavaScript error tracking exists.
- **The cookie consent rate.** So the gap between site counts and ad-platform counts cannot be sized.
- **Session recordings.** They are off on purpose, as part of the privacy position.

### Cheap form fixes

All **[Code only]**.

- **Show the failing field.** The server already returns it. The form never reads it.
- **Put an email link in the error message.** It says "email us" and shows no address (`apps/web/components/home/offer-form.tsx:211-215`).
- **Add `autoComplete`, a number keypad and a real `<form>`.** Both seller forms have none.
- **Tell the seller an email is on its way**, and show the track link the server already returns.
- **Ask for a phone number more firmly.** It is optional, yet the next step is a call.

### Trust: strong on honesty, thin on proof

**What is good**

- "When we're probably not the right answer" on `/sell`, and a whole page on what Kept won't buy. **[Code only]**
- The "about 1 in 4" fall-through figure matches the measured rate: **23.7%** in the first quarter of 2026 ([Mortgage Solutions](https://www.mortgagesolutions.co.uk/mortgage-news/2026/04/15/fall-through-rates-decline-but-london-completions-wobble/)). **[Web, unchecked]**

**What is missing**

- **No reviews, testimonials or case studies.** `/about` says there are none to show yet. **[Code only]**
- **`/sell` promises "independent verification links".** The regulatory page has no outside link and no membership number (`apps/web/app/legal/fca-disclosure/page.tsx:70-90`). **[Code only]**
- **The regulatory page contradicts itself.** "72 hours" in one line and "seven days" in another. It names an address lookup that was retired in October. "Last updated" prints today's date on every visit. **[Code only]**
- **No complaints route.** The page gives an email address only. **[Code only]**
- **No phone number anywhere.** **[Code only]**
- **Proof of funds is promised and not offered.** The button exists and no page uses it. **[Code only]**

---

## After the enquiry: the wrong column, no alarm, and a thin offer step

All findings here are **[Code only]** unless tagged. Confirm against live cards before changing anything.

### The first 24 hours

- **A website enquiry starts at "Talking".** The form saves it as `processing`. The pipeline maps `processing` to `contacted` (`packages/database/pipeline.ts:68-80`). The release note told you every enquiry lands at "New".
- **So the speed timer never shows.** It only runs on "New" cards.
- **No "call now" email.** That alert has one caller: the Meta lead code (`apps/api/app/cron/_lib/meta-leads.ts:651`).
- **No action card either**, unless the offer needs review.
- **The lateness check does not match the promise.** It allows 2 days for "New" and 5 days for "Talking". It runs once a day at 09:00 and ignores weekends (`apps/api/app/cron/sla-alerts/route.ts:9-16`). The promise is 24 hours, Monday to Friday.
- **A booked call can vanish.** A booking under a different email from the enquiry is ignored. A booking that is logged does not set the card's next step (`docs/BOOKING.md:41-44`).

### The seller's view

- **The "live timeline" does not move when the card moves.** Thirteen kinds of update have email copy written and nothing sends them. The site promises "Regular updates on a live timeline".
- **The first email's subject is "Your cash offer is being prepared".** Its label is "Quote received". The body then says no figure comes before viewing.
- **Meta leads get nothing**: no acknowledgement, no booking link, no track page. That is the current design.

### The offer

- **"Generate offer" stops at a number.** No letter, no email draft, no timeline event (`apps/app/app/actions/deals/generate-offer.ts:125-155`).
- **The signed-letter and "Approve & Send" flow exists.** It only runs for the hidden agent form.
- **A seller cannot accept on the site.** The accept route exists. No live page calls it.
- **Every email to a seller starts blank.** A drafting function already exists.

### What the server logs show

- **No enquiry was lost to a server fault in 14 days.** 0 errors on the public site. Both enquiries read in full were saved and emailed ([Vercel logs](https://vercel.com/samjlirving-gmailcoms-projects/bellwood-web/logs)). **[Measured]**, two enquiries read in full
- **Both enquiries read ran a degraded background valuation.** Land Registry feeds were refused. One PropertyData call failed both times on a bad radius value. The model step had no key on the web project. **[Measured]**, two enquiries
- **One log line reads "live fetch failed … using synthetic".** Your rule says the valuation never runs without a real sale. Nobody has traced whether that synthetic data can reach a stored valuation. **Worth checking soon.** **[Measured]**, not traced

### The pattern behind this

- Kept's own review says: **"The response loop, not the pipeline, is where leads die"** (`docs/LLM-LEVERAGE-REVIEW.md:177`). **[Docs]**
- An earlier check found **24 founder actions pending and 0 resolved in 7 days** (`docs/LEARNINGS.md:400-403`). **[Docs]**
- Seven recorded incidents share one shape: a step fails quietly, a green light hides it, and it is found weeks later. **[Docs]**

---

## Strategy: the papers describe a business Kept no longer runs

All **[Docs]**. No doc records live totals for viewings, offers, completions or profit.

### Three models, none ranked

- **Buy, refurbish, resell.** The implied core.
- **Back-to-back investor packs** (your decision, 10 Oct). Investors take a deal at the agreed price plus Kept's fee.
- **A London prime refurbishment book**, backed deal by deal.
- **A capital partner pack** is an open draft. It may count as a collective investment scheme or a financial promotion (PR #175).
- **The open question:** if no investor takes a pack inside two weeks, who completes? The public promise assumes Kept always can. **[View]**

### The margin sums are thin

- **Offers sit 15% to 25% below the valuation**, by seller type. The floor is 60% (`packages/valuation/src/offer-config.ts:54-75`).
- **The valuation's best measured typical error is 12.3%**, on 209 real sales (`docs/AVM-BACKTEST.md:99-101`).
- **Refurbishment contingency is 0%.** An outside review filed in the repo calls that "unacceptable". It also says the seller-type margins have no UK evidence (`docs/research/scout-appraisal-review-2026-09.md`).
- **Two written profit figures disagree about five-fold:** £50,000 a deal and £8,500 to £12,000 a deal.

### Stale papers

| Paper says | Reality |
|:--|:--|
| Bet 1 is the estate-agent channel | Agent side hidden since 11 Oct |
| "Not doing Meta / Instagram ads" | Meta ads live since 25 Nov |
| Run `prisma db push` | CLAUDE.md forbids it after three near-misses |
| The AI marketer's promise is "Same-day response" | The promise has been 24 hours since 18 Oct |
| Scout target: 50+ real leads a week | 262 leads, 82% with no house number, 21 of 24 rated 1 or 2 stars, 2 deals (3 Dec) |

### Where the effort went

- **About 90 pull requests from 7 Sep to 5 Dec.**
- **September and October** went mostly on valuation accuracy, data plumbing and the plugin.
- **Enquiry handling only began after 22 Nov.** Until 5 Dec an enquiry was not in the pipeline until the seller said yes.
- **Building is cheap. Your time to test, set up and use each feature is not.** Several features wait on a founder step. **[View]**

### What nobody measures yet

- Time from enquiry to first contact.
- Share of enquiries answered inside 24 hours.
- Time from viewing to written offer.
- Cost per **qualified** enquiry.
- Offer price against price paid.
- Profit, hold time and finance cost per deal.

The first two would come from the open "Numbers" draft (PR #202).

### Eggs in one basket

- **PropertyData** supplies every stored scout lead, sale comparisons and property IDs.
- **One AI gateway** (OpenRouter) for every AI feature.
- **One live database** shared by every code branch.
- **One mailbox and one calendar.**
- **Two ad accounts** now carry the only live channel. A property-category restriction would stop it. **[View]**

### Legal items still open

- **Kept is not registered with the ICO** (founder, 29 Nov). The fee is a legal duty for most firms holding personal data (`docs/mcp/06-go-live.md:197`).
- **No compliance opinion yet**, commissioned in August.
- **The offer letter has not been read by a lawyer** (PR #153, open since 17 Nov).
- **The site claims Property Redress Scheme membership and HMRC AML registration.** No number or certificate is in the repo. This is an absence of evidence, **not** a finding that either is false.
- **"Counsel reviews every piece" has no owner.** Counsel was an AI agent role that has been retired. No solicitor is named anywhere.

---

## The market: sellers fear the second number, not the first

Everything in this section is **[Web, unchecked]**.

### How rivals work

- **Three models hide under one name:** real buyers, brokers who pass you to an investor, and lead sellers. That was the regulator's own finding in 2013 ([OFT1499](https://assets.publishing.service.gov.uk/media/555de48540f0b669c400014b/oft1499.pdf)).
- **Review scores do not separate good from bad.** The leaders sit at 4.1 to 4.8 on Trustpilot with 1,200 to 5,700 reviews ([We Buy Any Home](https://nl-be.trustpilot.com/review/webuyanyhome.com), [Good Move](https://uk.trustpilot.com/review/goodmove.co.uk?page=2), [Springbok](https://ca.trustpilot.com/review/springbokproperties.co.uk)). The same complaint appears under all of them.
- **Most "best buyer" lists are written by the buyers.**
- **Many rivals say they pay the seller's legal fees** ([Springbok fees guide](https://www.springbokproperties.co.uk/blog/we-buy-any-house-fees)). That source is a rival's marketing. Kept's rule is that sellers pay their own (`docs/brand/KEPT.md`).

### Price

- **Every source lands on 75% to 85% of market value.** The only independent measure is from 2013: sellers gave up 10% to 25% ([MoneySavingExpert, 2013](https://blog.moneysavingexpert.com/news/2013/08/quick-house-sale-firms-warned-on-shoddy-practice)).
- **Nobody has published prices actually paid since.**

### The fear

- **The top complaint is a price cut after survey, or days before exchange** ([HomeOwners Alliance](https://hoa.org.uk/advice/guides-for-homeowners/i-am-selling/quick-sale-firms-what-to-watch-for/)).
- One seller's price was cut after the survey, then cut again the day before exchange ([Mumsnet, Aug 2025](https://www.mumsnet.com/talk/property/5400305-home-buying-companies)).
- **Promises that a price "won't be cut" are common and not believed.** One seller heard it from two firms and still chose an estate agent ([MSE forum, Mar 2025](https://forums.moneysavingexpert.com/discussion/6596826/cash-buying-companies)).
- **Forums tell sellers to try a local agent first.** A buyer who says so first matches what the seller has already read. **[View]**

### Rules

- **There is still no law made for this sector.** Protection is voluntary: a trade body (NAPB) and an ombudsman code ([TPO, 2014](https://www.tpos.co.uk/2014/05/the-property-ombudsman-launches-code-of-practice-for-the-newly-formed-national-association-of-property-buyers/)).
- **Since 6 April 2025 the competition regulator can fine directly**, up to 10% of turnover, for misleading claims, hidden fees, and fake or paid-for reviews ([Propertymark](https://www.propertymark.co.uk/resource/the-cma-takes-up-the-reins-of-consumer-enforcement-on-6-april-but-what-does-it-mean-for-property-agents.html), [A&L Goodbody](https://www.algoodbody.com/insights-publications/a-new-era-for-consumer-protection-is-your-business-ready)).
- **No action against a quick-sale firm in 2024 to 2026 was found.** That is not proof there was none.
- **Home-buying reform is coming slowly.** A roadmap was published on 19 June 2026. Nothing is mandatory yet ([GOV.UK roadmap](https://www.gov.uk/government/consultations/home-buying-and-selling-reform/outcome/home-buying-and-selling-reform-roadmap)).
- **The site says Kept "voluntarily follows The Property Ombudsman code".** That code asks for a record of every offer, and fees in writing with the offer ([TPO code](https://www.tpos.co.uk/images/Codes_2019_a5/TPOE7-4_Code_of_Practice_for_Residential_Property_Buying_Companies_A5_-_Effective_1_June_2019.pdf)). Check Kept does both. **[View]**

### Who needs a certain sale

| Pool, England and Wales | Size | Source |
|:--|:--|:--|
| Sales that fell through, 2025 | 303,538 | [Today's Conveyancer](https://todaysconveyancer.co.uk/property-market-weathered-storm-brighter-days-ahead/) |
| Probate grants, 2025 | 239,091 | [Today's Wills and Probate](https://todayswillsandprobate.co.uk/?p=70863) |
| Divorces, 2025 | 105,002 | [ONS](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/divorce/bulletins/divorcesinenglandandwales/2024and2025) |
| Repossessions, 2025 (UK) | 5,160 | [Express & Star](https://www.expressandstar.com/uk-news/near-40-annual-jump-in-homeowner-mortgaged-properties-being-repossessed-5636147) |
| Homes a mainstream lender will not lend on (UK) | about 1.5 million | [The Intermediary](https://theintermediary.co.uk/2026/07/more-than-1-5-million-homes-remain-unmortgageable-together-finds/), a lender's own research |

- **Probate itself is no longer the delay.** Grants take about 5 weeks ([Ministry of Justice](https://www.gov.uk/government/statistics/family-court-statistics-quarterly-april-to-june-2026/family-court-statistics-quarterly-april-to-june-2026)). The delay is the sale: about 4.4 months from sale agreed to exchange ([Mortgage Solutions](https://www.mortgagesolutions.co.uk/mortgage-news/2026/04/16/households-wait-4-4-months-to-exchange-contracts-as-buying-a-house-gets-slower/)).
- **Landlords have a new reason to want certainty.** If a landlord's sale falls through after a notice to sell, they cannot re-let for 12 months ([Hamptons](https://www.hamptons.co.uk/articles/landlord-sales-slow-following-the-renters-rights-act)). Landlords were 21% of one buyer's deals ([Landlord Today](https://www.landlordtoday.co.uk/breaking-news/2026/04/landlord-property-accounts-for-one-in-five-quick-sales/)).
- **None of these counts say how many involve a home that must be sold.**

### What this means for Kept

**[View]**

- **Kept's slower, firmer way is the right answer to the real fear.** It should not be traded for speed claims.
- **The promise needs a mechanism, not more words.** The cheapest one is a kept record: offer made, price paid, for every deal.
- **Cheap promises that go beyond the voluntary code:** no lock-in or option agreement, no restriction on the title, proof of funds before the seller spends anything, written reasons if a price ever changes, never paying for a review.

---

## Growth and money: search is slow, partners are unproven, margins are thin

All web findings here are **[Web, unchecked]**. Much of the data is from the US.

### Search

- **Head terms are crowded** by national buyers and their own "best of" lists. No UK search-volume data was found.
- **Google's AI answers cut clicks.** A randomised test found 38% fewer organic clicks on affected searches ([Search Engine Journal](https://www.searchenginejournal.com/ai-overviews-cut-organic-clicks-38-field-study-finds/573145/)).
- **Situation questions are the opening.** "House sale fell through, what now" suits a neutral guide. Kept's weekly guides aim there. **[View]**
- **Kept's own plan says 6 to 18 months** before search matters (`docs/marketing/PLAN.md:229-268`). **[Docs]**

### AI assistants

- **Small but growing.** ChatGPT sent about 0.14% of visits to UK sites in early 2026 ([SE Ranking](https://seranking.com/blog/chatgpt-referral-traffic-may-2026/)).
- **An `llms.txt` file does not get a site quoted.** A study of 300,000 sites found no effect ([SE Ranking](https://seranking.com/blog/llms-txt/)).
- **Being named on other sites does matter**: press, YouTube, forums ([Contently](https://contently.com/2026/04/29/top-sources-llms-cite/)). That is correlation, not proof.
- **Both directories take submissions.** OpenAI asks for a verified organisation and a privacy policy ([OpenAI](https://developers.openai.com/apps-sdk/app-submission-guidelines)). Claude lists a server as a "Community" connector by default ([Claude docs](https://claude.com/docs/connectors/building/submission)).
- **Kept today: no assistant visits and no plugin events.** **[Measured]**

### Partners

- **Referral fees are lawful in probate and property work, if disclosed.** Solicitors must tell the client ([SRA Code](https://www.sra.org.uk/solicitors/standards-regulations/code-conduct-solicitors/)). Agents must state the amount ([Business Companion](https://www.businesscompanion.info/focus/ntseat-advice-for-estate-agents/transparency-of-fees-involving-property-sales)).
- **No cash buyer was found publishing its referral terms.** So the channel is under-documented, not proven.
- **About 38% of failed sales fail within four weeks of being agreed** ([Property Industry Eye](https://propertyindustryeye.com/fall-through-rates-edge-down-across-most-regions-year-on-year/)). The agent hears first.
- **A rival now buys a stalled home and hands it back to the first agent to resell** ([Property Industry Eye](https://propertyindustryeye.com/?p=162534)). The agent keeps the fee.
- **A trap:** if a home is on an agent's books, the seller can still owe that agent a fee after selling to Kept ([Property Redress Scheme](https://www.propertyredress.co.uk/resources/dual-fee---guide-to-decision-making)). Check the seller's agency contract before exchange. Otherwise "the price we agree is what you receive" can break.

### Post

- **Letters can rest on "legitimate interests"**, with a written balancing test ([ICO](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/a-guide-to-lawful-basis/legitimate-interests/)).
- **A person found in public records must be told where you got their details**, within a month ([ICO](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/direct-marketing-guidance/collect-information-and-generate-leads)).
- **Cold mail gets about 0.9% response** across all sectors ([DMA](https://dma.org.uk/article/jicmails-2025-response-rate-tracker-update-reveals-growing-performance-of-customer-acquisition-mail-campaigns)). No property figure exists.
- **For the newly bereaved the balancing test is hard to pass**, and the letter clashes with Kept's voice. **[View]**
- **From 19 June 2026 every organisation needs a data-protection complaints procedure** ([ICO](https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2026/06/new-data-protection-complaints-law-now-in-force/)).

### Press and reviews

- **Rivals win trade press by publishing their own numbers every quarter** ([Property Investor Today](https://www.propertyinvestortoday.co.uk/article/2026/11/new-report-reveals-buyers-changing-their-minds-is-now-the-biggest-cause-of-failed-uk-house-sales/)).
- **Reviews need completed deals.** They will lag every other channel.

### Funding and tax

- **Bridging loans average 0.77% a month**, at 59% loan-to-value, and take **41 days** to complete ([Mortgage Solutions](https://www.mortgagesolutions.co.uk/specialist-lending/bridging/2026/11/10/bridging-lending-rises-as-landlords-target-investment-purchases/)).
- **A two-week completion therefore needs cash, or a line agreed in advance.** **[View]**
- **A company buying a home pays stamp duty with a 5-point surcharge** ([GOV.UK](https://www.gov.uk/government/publications/changes-to-the-higher-rates-of-stamp-duty-land-tax-for-additional-dwellings)). On a £200,000 purchase that is about £11,500. That sum is my working, not a quoted figure. **[View]**
- **A relief exists for firms that buy from executors, or from a seller whose chain has broken** ([HMRC manual](https://www.gov.uk/hmrc-internal-manuals/stamp-duty-land-tax-manual/sdltm21030)). It caps refurbishment at £20,000 and forbids letting the home ([HMRC manual](https://www.gov.uk/hmrc-internal-manuals/stamp-duty-land-tax-manual/sdltm21010)).
- **This fits Kept's two lead groups and clashes with heavy refurbishment.** Kept's deal model charges full stamp duty today, and a founder note asks about it (`docs/SOURCING-PLAYBOOK.md:98-103`). **Take specialist tax advice before relying on it.** **[View]**

### Lessons from firms that bought at scale

- **Zillow lost $881 million in its last full year of buying homes** ([NPR](https://www.npr.org/2021/11/03/1051941654/zillow-will-stop-buying-and-renovating-homes-and-cut-25-of-its-workforce)).
- **The cause was adverse selection:** owners of weaker homes are keenest to take an offer made without a visit ([Stanford GSB](https://www.gsb.stanford.edu/insights/flip-flop-why-zillows-algorithmic-home-buying-venture-imploded)).
- **The survivor, Opendoor, aims for a 5% to 7% margin** and made 3.3% in its latest quarter ([Nasdaq](https://nasdaq.com/articles/opendoor-open-q3-2026-earnings-call-transcript)).
- **Viewing every home before a written offer is the direct defence.** Your no-figure rule is that defence. **[View]**
- **Kept's net margin is likely mid-single digits of resale value** once tax, finance, legal costs, resale fees and works come out. No UK firm publishes this. **[View]**

---

## Where the evidence pulls against your decisions

None of these should be reversed on this evidence. Each is flagged so you can see the cost.

| Your decision | Where the tension is | What I suggest |
|:--|:--|:--|
| **No figure on screen or before viewing** | Rivals lead with instant figures, so Kept likely wins fewer clicks. Kept's own wording slips: the "Get quote" button, the email subject "Your cash offer is being prepared", and a hidden agent path that still emails an "indicative cash offer". | **Keep the rule.** The seller-fear and Zillow evidence both back it. Fix the wording that contradicts it. An "Accept" button on the track page sits close to the line: your call. |
| **Vendor emails never auto-sent** | Meta leads get no acknowledgement. Every email starts blank. The seller's timeline does not move. | **Keep the rule.** Prepare drafts and let a person press Send. Whether Meta leads get the same automatic acknowledgement that website enquirers already get is your decision. |
| **Valuation method frozen until the backtest reads** | Data feeds are failing. A log line says "using synthetic". An outside review says the seller-type margins and 0% contingency are not evidenced. | **Do not change the method.** Repairing a broken feed is plumbing, not method. Trace the synthetic line. Hold margin changes for a reading, or measure first as you did twice before. |
| **Public promise wording** | Meta ads drop the exceptions. The offer letter says 14 days. The regulatory page says 72 hours. The AI marketer says "same-day". The lateness alert allows 2 days. Average bridging takes 41 days against "as little as two weeks". | **The live site wins.** Bring each of these into line with it. |
| **Challenge before building** | Six ideas in this report are strategy-shaped. | Each is listed with its case against. None should start on a first yes. |
| **Plugin hands over a link only** (28 Nov) | The seller starts the form again from step one. | Do not carry details through without a new decision. |
| **Privacy-first analytics** | No recordings. No stored visitor ID. Meta and Google see a fraction of conversions. | **Keep it.** Add events that hold no personal data: address refused, button clicked, consent choice. |
| **Agent side hidden** (11 Oct) | Chain-break sellers reach agents first. | Not a reason to reverse. Do write down why it was hidden. The papers do not say. |

---

## What is still unknown

- **How many of the 14 site sends and 7 Meta leads are real, qualified sellers.**
- **How fast Kept actually replies.**
- **Whether any purchase has completed**, and at what margin.
- **Whether the redress scheme and HMRC registrations are in place.**
- **Whether the public plugin is live.** The docs said not on 29 Nov. A "Kept" connector was visible in this session.
- **UK search volumes** for any situation term.
- **Every web fact above.** Open the page before quoting one.

---

## Conclusion

**Kept's apparent weakness is its strongest asset.** It is slower than rivals and shows no instant figure. That is exactly what protects sellers from the late price cut they fear most, and what protected no one at Zillow. But today the promise is only words, on a site with no proof. The gap is not a feature. It is a **record**: how fast Kept replied, how soon the offer came, and whether the price held.

**The limit on growth is founder response time, not code.** Ninety pull requests shipped in three months. The first numbers on reply speed are still a draft. The next ten enquiries are worth more as labelled evidence than as traffic. So, in order: stop the two ad leaks, make sure every new seller raises an alert at once, and write down what happens to each one. Then decide what to build.
