# Native platform AI (Google + Meta) for very low-budget UK lead gen — late 2026

_Researched 2026-11-29. Context: Kept/Bellwood, ~£1k/month total spend, target £250 per qualified lead, kill above £600, so roughly 2–6 qualified leads/month and maybe 5–15 raw leads/month._

_Method caveat: direct page fetches to support.google.com, facebook.com, developers.facebook.com and searchengineland.com were blocked by this session's network policy. Findings below come from search-result snippets of those pages (titles/URLs are real and cited) plus secondary sources. Exact wording of Google/Meta help pages should be re-checked in a browser before anything is quoted to the founder. No r/PPC threads surfaced in search; practitioner consensus comes from agency blogs, Search Engine Land and PPC Land._

## 1. Minimum conversion volumes, learning phase, and what happens at ~5–15 leads/month

### Takeaway
At 5–15 leads/month, both platforms are below the volumes their bidding AI is designed for. Google's own guidance says under ~15 leads/month you should stay on **Maximise conversions** (no target), and Meta's working figure is ~**50 optimisation events per ad set per week** — Kept will never exit Meta's learning phase on a lead or qualified-lead event. Budget-wise: £1k/month ≈ £33/day, which is "small" even by single-campaign standards.

### Cited Findings
**Google**
- Google's pay-per-lead guidance: campaigns with fewer than ~15 leads a month should stay on Maximise conversions, as a target CPA can restrict delivery — [Google Ads Help: Best practices for pay-per-lead goals for PMax](https://support.google.com/google-ads/answer/17326561) (via search snippet; verify).
- Google's lead-gen guidance: if data is thin, drop the tCPA or start on Maximise conversions and add a target later — [Google Ads Help: PMax best practices for lead generation](https://support.google.com/google-ads/answer/13775965).
- Google's Smart Bidding best-practice PDF lists 15 conversions in 30 days as a minimum for tROAS; it lists no hard minimum for tCPA — [Google Smart Bidding best practices PDF](https://services.google.com/fh/files/misc/smartbiddingbestpractices1s.pdf).
- Google says some Smart Bidding strategies need a minimum of historical conversion data "depending on campaign type", without a number; tCPA recommendations can appear for low-volume campaigns if simulation data is strong — [Google Ads Help: About Target CPA bidding](https://support.google.com/google-ads/answer/6268632?hl=en-GB).
- Google warns that low conversion volume makes ROI and performance hard to measure — [Google Ads Help: Tips on measuring Smart Bidding performance](https://support.google.com/google-ads/answer/6268633?hl=en-GB).
- Low-volume setups may need up to ~6 weeks to exit learning before major changes (per Google lead-gen guidance as summarised in search) — [Google Ads Help 13775965](https://support.google.com/google-ads/answer/13775965).
- **Naming change, June 2026:** "Maximise conversions with a Target CPA" is renamed "Target CPA" — [Google Ads Help 15815830](https://support.google.com/google-ads/answer/15815830). Older articles' labels may not match the UI.
- A practitioner warns a 30-day offline-import delay causes a very long learning period, and ~30 conversions/30 days is near the floor of usable volume — [Medium: advanced bidding with too few conversions](https://medium.com/swlh/how-to-leverage-advanced-bidding-strategies-with-google-ads-when-you-dont-get-enough-conversions-da42a770c801) (older; undated in snippet).
- One agency's 54 lead-gen experiments: tCPA beat Maximise conversions at the same cost, and setting a too-low target did not help — [Search Engine Land: What 54 Google Ads experiments taught me about lead gen](https://searchengineland.com/google-ads-experiments-lead-gen-446088) (single account, anecdotal).

**Meta**
- Working heuristic: ~50 optimisation events per ad set within 7 days of the last significant edit to exit learning — [ExpertBeacon: Meta Advantage+ in 2026](https://expertbeacon.com/meta-advantage-plus/); Meta's own claim (reported) that ad sets under ~50 weekly conversions pay ~28% more per purchase — [PPC Land](https://ppc.land/meta-says-ad-sets-under-50-weekly-conversions-cost-28-more-per-purchase/).
- Some advertisers report a new learning phase needing 10 conversions in 3 days; others still see the old 50/week — [Jon Loomer](https://www.jonloomer.com/updates-to-meta-sales-campaigns/) (sales campaigns, not leads).
- A claim that Meta cut the Advantage+ **Shopping** threshold to 25/week is sourced only to "Shoptalk 2026 update wave, trade reports" — [Coinis blog](https://coinis.com/blog/meta-advantage-plus-shopping-25-conversion-threshold-small-sellers). Unverified; Shopping, not leads.
- Meta reportedly now recommends waiting 7+ days before edits (up from 3–4) — [DEV Community: Meta's 2026 targeting overhaul](https://dev.to/synergistdigitalmedia/metas-2026-ad-targeting-overhaul-the-performance-marketers-survival-guide-4cei) (secondary).

### Inferences
- At £250 target CPQL and ~£1k/month, Kept generates ~4 qualified leads/month. **No platform will "learn" on qualified leads at this volume.** Optimise on the raw lead (form submit / call) for delivery, and use offline imports mainly to (a) teach value differences and (b) give the founder an honest CPQL readout — not in expectation of a tCPA on qualified leads.
- Google: Maximise conversions (or even Maximise clicks / manual CPC with tight exact/phrase keywords in the first month) is the defensible choice. Don't set a tCPA until steady ≥15–30 leads/month; when you do, set it near the max acceptable CPL, not aspirational.
- Meta: one campaign, one ad set, broad (Advantage+ audience), and accept perpetual "Learning limited". Splitting into multiple ad sets at £15/day each would be worse.
- Kill rule (£600/QL) needs a time window long enough to be meaningful: with ~2–6 QLs/month, judge on 6–8 week rolling windows, not weekly.

### Gaps
- Could not read Google's current Target CPA page verbatim (fetch blocked); no official 2026 Google number for tCPA minimums found.
- No official 2026 Meta statement on learning-phase thresholds for **leads** objectives specifically.

## 2. Offline / CRM conversion import (Google ECL / OCI / Data Manager; Meta CAPI for CRM)

### Takeaway
Both platforms now push first-party "lead quality" feedback. Google: **Enhanced Conversions for Leads (ECL) via Data Manager** is the recommended path; legacy GCLID-only offline import is "legacy" and API uploads are moving to the Data Manager API (June 2026). Meta: **Conversions API for CRM** + "Conversion Leads" optimisation, ideally on an event that ~⅓–½ of leads reach, within a 28-day window. For Kept, "qualified lead" (passes founder triage/viewing booked) is the right stage to send; "deal completed" is too rare and too slow for optimisation but worth sending as value for reporting.

### Cited Findings
**Google**
- ECL adds hashed first-party data (email/phone from the form) on top of identifiers like GCLID; Google calls it an upgraded version of offline import — [Google Ads Help: About enhanced conversions for leads](https://support.google.com/google-ads/answer/15713840?hl=en-GB).
- Standard offline conversion import is described as a legacy feature without ECL's durability; new adopters should start with ECL — [Google Ads Help: About offline conversion imports](https://support.google.com/google-ads/answer/2998031).
- Offline imports and ECL uploads are being moved to the **Data Manager API** and blocked in the Google Ads API; page gives 15 June 2026 — [Google Ads Help: Upgrade OCI to ECL](https://support.google.com/google-ads/answer/14274408?hl=en). (Date now passed — check live status.)
- Google still says to keep sending GCLIDs alongside user-provided data; both act as match keys in Data Manager — [Google Ads Help: How to upgrade offline imports](https://support.google.com/google-ads/answer/15479791?hl=en-GB); [Using Data Manager with ECL](https://support.google.com/google-ads/answer/15707550?hl=en).
- As of April 2026, enhanced conversions for web and for leads were merged into one on/off setting — [Google Ads Help 15713840](https://support.google.com/google-ads/answer/15713840?hl=en) (per search summary).
- Google: AI Max/leads work well only when advertisers "define what quality means" for their business — [Google: innovations driving high quality leads](https://business.google.com/us/resources/articles/innovations-driving-high-quality-leads-for-advertisers).
- Lead-gen advertisers who import pipeline/sales values can use value-based bidding — [Search Engine Land: bid strategies](https://searchengineland.com/google-ads-bid-strategy-campaign-success-437448).

**Meta**
- Conversion Leads optimisation uses CRM stage events; vendor-reported results: ~21% lower cost per quality lead (Make), ~21% Instant Forms / 9.5% website forms (Zapier citing Meta), "up to 15%" (Zapier landing) — [Make blog](https://www.make.com/en/blog/meta-make-conversions-api-for-crm); [Zapier: Meta guide to better lead quality](https://www.zapier.com/blog/meta-guide-to-better-lead-quality/); [Click Here Digital](https://www.clickheredigital.com/insights/meta-shift-to-lead-optimization). Vendor figures, not independent.
- **Conflict:** Meta developer docs say the Conversion Leads goal is only compatible with Instant Forms; Meta's FAQ lists both Instant Forms and website forms for the CRM integration — [Meta: CAPI for CRM integration](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration); [FAQ](https://developers.facebook.com/documentation/ads-commerce/conversions-api/conversion-leads-integration/faq).
- Requirements: business ad account; optimisation goal can't be changed on a live campaign (duplicate it); events need `lead_event_source` and `event_source`; Meta estimates 3–4 weeks to set up incl. a 2–4 week learning phase — same Meta docs (via search summary).
- Pick a funnel stage reached by roughly ⅓–½ of leads; Meta's attribution window for quality events is 28 days — [Zapier](https://www.zapier.com/blog/meta-guide-to-better-lead-quality/).
- Lightweight CRMs work: R17 Ventures case used a Sheets-based setup via Make — [Make success story](https://www.make.com/en/success-stories/r-seventeen-ventures-make-success-story); TripleTen improved acquisition cost by optimising on quality leads — [Make: TripleTen](https://www.make.com/en/success-stories/make-helps-tripleten-process-crm-events-with-meta-conversions-api-for-crm).
- Meta's Advantage+ leads tests reported ~10% lower cost per qualified lead vs non-AI campaigns; includes SMS and work-email lead verification — [Search Engine Land: Advantage+ leads setup](https://searchengineland.com/meta-advantage-campaign-setup-leads-campaigns-451713) (2025).
- "Higher intent" Instant Form setting adds a review step; reduces volume (one vendor estimate 20–40%) — [OnePPC Agency](https://oneppcagency.co.uk/facebook-ads/facebook-metas-leads-ads-optimisation-lead-quantity-vs-quality/); UK agency recommends combining Higher Intent + Conversion Leads — same source. Bot-form problem on Meta in 2026 — [Chameleon (31 Jul 2026)](https://www.chameleon.co.uk/how-to-stop-bots-filling-out-your-leads-form-on-meta-ads/).

### Inferences
- **Concrete small-team pipeline for Kept** (the repo already has `ScoutLead`/`Deal` stages): capture GCLID/gbraid/wbraid + fbclid/fbc/fbp and hashed email/phone on the web form → when founder marks a lead "qualified" (and later "offer made"/"completed"), a cron posts to Google Data Manager (ECL) and Meta CAPI (`lead_event_source` = Kept CRM). Assign values (e.g. raw lead £1, qualified £250, offer £1,000, completed £x) so value rules distinguish stages even if volume is tiny.
- Keep the qualified-lead upload fast (same day/48h) — long delays lengthen learning.
- On Meta, Kept's "qualified" rate is likely below ⅓ of raw leads, so Meta may recommend an earlier stage ("contacted"/"answered call") as the optimisation event; send qualified anyway for measurement.
- Primary conversion in Google should be the deepest stage that still has volume; mark raw form submit as secondary once enough qualified imports exist — at Kept volumes this switch may never be justified.

### Gaps
- No source quantified ECL/CAPI-CRM uplift at <20 leads/month; all uplift figures are from larger advertisers/vendors.
- Couldn't verify Meta's current minimum volume for Conversion Leads eligibility.

## 3. UK-specific constraints (Consent Mode v2, Meta Housing category, Google property policies)

### Takeaway
Consent Mode v2 is a Google **platform requirement** for UK traffic (since March 2024) — without it, remarketing/conversion modelling degrade, which matters more when conversions are already scarce. On Meta, a cash buyer advertising to homeowners is very likely inside the **Housing** special ad category (no source addresses "we buy houses" directly), meaning broad-only targeting, no lookalikes, minimum location radius, age 18–65+ fixed. Google's own housing personalised-ad restrictions apply only to the US and Canada.

### Cited Findings
**Consent Mode v2**
- Not a legal requirement under GDPR but a Google platform requirement; Google's EU user consent policy covers the UK and Switzerland — [Cookieinformation](https://cookieinformation.com/blog/3-reasons-you-need-consent-mode-v2/); [CookieScript](https://cookie-script.com/guides/how-consent-mode-v2-affects-non-compliant-ad-accounts).
- Required for EEA/UK conversion tracking and remarketing from March 2024 — [CookieScript](https://cookie-script.com/guides/how-consent-mode-v2-affects-non-compliant-ad-accounts); [WebToffee](https://www.webtoffee.com/docs/gdpr-plugin/dma-consent-mode-v2-google-ads-compliance/).
- **Conflict:** one guide reports Google does not currently expect a verified Consent Mode/TCF signal for UK/Swiss traffic, though the EU user consent policy still applies — reported in [Digital Applied (29 May 2026)](https://www.digitalapplied.com/blog/consent-mode-v2-implementation-2026-seo-tracking-guide). Treat as unresolved.
- From June 2026, *publishers* serving personalised Google ads in EU/EEA/UK/CH need a Google-certified CMP with IAB TCF v2.3 + Consent Mode v2 — [Cookiebot](https://www.cookiebot.com/en/google-certified-cmp-requirement-cookiebot/) (publisher-side, not advertiser-side).
- IP-address-based measurement rollout in EEA/UK/CH reported from August 2026 — [CookieScript](https://cookie-script.com/guides/how-consent-mode-v2-affects-non-compliant-ad-accounts). Unverified against Google.
- Claim that July 2026 ToS changes require Consent Mode v2 for UK advertisers using AI Max — [dev.to](https://dev.to/yositeup/google-ads-consent-mode-v2-and-ai-max-what-advertisers-need-to-implement-before-launching-ai-max-cnp). **Unverified**, low-authority.

**Meta Housing special ad category**
- Advertisers running housing ads must declare `special_ad_categories`; targeting options are restricted; ads may be rejected if the right category isn't chosen — [Meta Marketing API: Special Ad Category](https://developers.facebook.com/docs/marketing-api/audiences/special-ad-category); [Meta: Real Estate Ads](https://developers.facebook.com/docs/marketing-api/real-estate-ads).
- Restrictions (secondary summary): no gender, postcode/ZIP or lookalike targeting; age fixed at 18+; Saved Audiences unavailable; Instant Forms can't ask age, gender, relationship status, location-type questions — [Data Axle](https://www.data-axle.com/resources/blog/meta-special-ad-categories-rules/); [LeadEnforce](https://leadenforce.com/blog/special-ad-category-audience-tips-for-real-estate-credit-and-employment-ads); [Jon Loomer](https://www.jonloomer.com/special-ad-categories-meta-ads/).
- Housing SAC required for advertisers reaching Europe (incl. UK) since 7 Dec 2021 (secondary) — [PPC Land](https://ppc.land/special-ad-category/). UK property marketers confirm housing is a SAC — [BIMA (Oct 2025)](https://bima.co.uk/mastering-property-marketing-why-a-b-testing-and-meta-ads-are-key-to-success/).
- No source found that rules on cash-buyer / "we buy houses" ads specifically; guides advise "contact Meta or select the category anyway" when unsure — [Jon Loomer](https://www.jonloomer.com/special-ad-categories-meta-ads/). The credit category was renamed "Financial products and services" (US mandatory from 14 Jan 2025) — [Meta dev docs](https://developers.facebook.com/documentation/ads-commerce/marketing-api/audiences/special-ad-category).

**Google property policies**
- Google's housing/employment/credit personalised-ads restrictions (no targeting by gender, age, parental/marital status, ZIP) apply to ads serving in the **US and Canada only** — [Google Ads policy update (Oct 2020)](https://support.google.com/adspolicy/answer/9917652?hl=en-GB); [FAQ](https://support.google.com/adspolicy/answer/9997418?hl=en-GB).
- Google's restricted targeting rules in personalised advertising otherwise apply globally (sensitive categories) — [Google Ads policy: Restricted targeting](https://support.google.com/adspolicy/answer/143465?hl=en).

### Inferences
- **Meta: declare Housing.** Mis-declaring risks rejection/account restrictions; with Advantage+ audience being broad anyway, the practical cost is mostly losing lookalikes from past vendors and the ability to exclude younger renters. Instant Form questions must avoid demographics; ask property questions instead (reason for sale, timeline, address).
- **Probate targeting is sensitive by nature.** Meta/Google both bar targeting based on personal hardships/bereavement; Kept can't target "recently bereaved" — creative/keywords must do the selection (e.g. Google keywords like "sell inherited house", "probate property sale"). This is an inference from general sensitive-category policy; not specifically sourced here.
- Implement Consent Mode v2 (advanced mode) with a proper CMP on kept site regardless of the UK ambiguity — at ~10 conversions/month, losing modelled conversions from declined-consent users removes a meaningful share of the signal.
- Google financial-services verification is not triggered by buying houses for cash, but would be if ads mention bridging/equity release/loans (inference; not verified this session).

### Gaps
- Could not fetch Meta's Housing definition page (facebook.com blocked) to confirm whether "buying property from homeowners" is explicitly listed.
- No authoritative Google statement found on whether UK advertisers must send verified Consent Mode signals in late 2026.
- No UK-specific Google real-estate policy page found; UK ASA/CAP code on "fast cash buyer" claims not researched (likely covered elsewhere).

## 4. Native AI features and practitioner consensus (PMax vs Search, AI Max, Gemini/Ads Advisor, Meta Advantage+ and AI agents)

### Takeaway
Practitioner consensus for small lead-gen budgets: **start with one tightly-themed Search campaign** (exact/phrase, Maximise conversions), add PMax/AI Max only once qualified-lead data is flowing back. AI Max broadens queries and Google reports +14% conversions at similar CPA, but independent lead-gen tests show much worse conversion rates and Google is turning it on by default — so check settings. Google's Ads Advisor (Gemini) is a useful free analyst/assistant with approve-before-apply changes. Meta's "fully automated ads by end of 2026" was a reported plan; Advantage+ leads with broad audience is the practical default.

### Cited Findings
**PMax vs Search**
- "$50/day is small and better spent on Search" — [Buzzsprout podcast transcript](https://www.buzzsprout.com/2295853/17403265/transcript).
- SEL: lead-gen accounts moved straight to PMax fail at higher rates; for limited budgets, one Search campaign with a couple of keyword-themed ad groups; PMax may cannibalise Search — [Search Engine Land: Paid search tips for new accounts, limited budgets](https://searchengineland.com/paid-search-lead-gen-tips-new-accounts-limited-budgets-435647).
- Small daily budget spread over 7 channels gives no channel enough data — [NoGood](https://nogood.io/blog/google-pmax/); PMax "burns budget" on small budgets and weak lead signals — [Chatterbuzz](https://www.chatterbuzzmedia.com/blog/performance-max-campaigns/).
- PMax notorious for low-quality/spam leads; SEL has a dedicated guide on reducing them — [Search Engine Land: reduce low-quality leads from PMax](https://searchengineland.com/how-to-reduce-low-quality-leads-from-performance-max-campaigns-468687) (could not fetch content).
- Counterview: consolidating into PMax until it performs; PMax CPC ~10x cheaper than Search in one case ($2.96 vs $20.41) — cost not quality — [Mediagistic case study](https://www.mediagistic.com/blog/unlocking-the-power-of-google-performance-max-a-mediagistic-case-study); SEL B2B piece argues PMax extends reach beyond hand-raisers — [SEL 2026](https://searchengineland.com/why-performance-max-looks-different-for-b2b-in-2026-467876).
- Vendor groas: "Search-only wins" for B2B lead gen without data volume — [groas (Jun 2026)](https://www.groas.com/post/performance-max-vs-search-campaigns-b2b-lead-gen-search-only-wins) (commercial interest).

**AI Max for Search**
- Google: typically +14% conversions/value at similar CPA/ROAS; requires Smart Bidding — [Google blog](https://blog.google/products/ads-commerce/google-ai-max-for-search-campaigns/); [Google Ads Help 15910366](https://support.google.com/google-ads/answer/15910366?hl=en).
- Independent lead-gen test: AI Max converted 0.76% vs 4.67% for exact match (CPC €0.89 vs €1.84); author would avoid it for lead gen without offline qualified-lead imports — [Search Engine Land: 30 days testing AI Max](https://searchengineland.com/googles-ai-max-for-search-30-days-testing-462568).
- Industry tests "meh" — [PPC Land](https://ppc.land/googles-ai-max-for-search-campaigns-deliver-meh-results-industry-tests-reveal/); revenue +13% but CPA +16% — [DesignRush](https://news.designrush.com/google-ai-max-search-ads-budget-oversight).
- Reports that Google is enabling AI Max by default on new Search campaigns / upgrading existing ones (via search summary of SEL/PPC Land coverage) — [SEL: AI Max everything to know](https://searchengineland.com/google-ai-max-search-campaigns-everything-to-know-462923). Verify in-account.

**Google Ads Advisor (Gemini)**
- Announced Nov 2025: Ads Advisor and Analytics Advisor on Gemini, rolling to English-language accounts from Dec 2025; recommends, analyses, can apply changes with advertiser approval and rollback — [Google blog](https://blog.google/products/ads-commerce/ads-advisor-and-analytics-advisor/); [SE Roundtable](https://www.seroundtable.com/google-ads-advisor-analytics-advisor-live-40415.html).
- Aug 2026 Google post: new agentic capabilities in beta for English accounts; "Ask Advisor (beta)" — [Google blog](https://blog.google/products/ads-commerce/google-ads-analytics-ai-updates/); [Google Ads Help 16574983](https://support.google.com/google-ads/answer/16574983).
- Later: safety features incl. proactive policy-violation fixes and 24/7 account security monitoring — [SEL](https://searchengineland.com/google-rolls-out-new-ai-safety-features-in-ads-advisor-474888) (date unclear).

**Meta Advantage+ / AI creative / agents**
- Advantage+ leads: automated optimisation across website and Instant Forms, SMS/work-email verification, ~10% lower cost per qualified lead in tests — [SEL (2025)](https://searchengineland.com/meta-advantage-campaign-setup-leads-campaigns-451713).
- Advantage+ audience explained / when to override — [Linear Design](https://lineardesign.com/blog/metas-advantage-audience/); Advantage+ can "quietly wreck lead quality" without quality signals — [ExpertBeacon](https://expertbeacon.com/meta-advantage-plus/).
- WSJ/Reuters (2025): Meta aims to let brands fully create and target ads with AI by end-2026 (supply image + budget) — [Marketing Dive](https://www.marketingdive.com/news/meta-plans-to-enable-fully-ai-automated-ads-by-2026/749613/). **No 2026 confirmation found** that this has shipped broadly.
- May 2026 Meta AI ad updates summary — [Common Thread Co](https://commonthreadco.com/blogs/coachs-corner/meta-ai-advertising-updates-may-2026-enterprise-brands) (not read in full).

### Inferences
- **Google plan for £~600/month:** one Search campaign, UK geos where Kept buys, exact/phrase on intent terms (probate sale, sell inherited house, chain broken, quick house sale), **AI Max off** (or tested only after ECL feeds qualified leads), broad match off, Search Partners/Display off, Maximise conversions with daily budget cap; ECL on. No PMax at this budget.
- **Meta plan for £~400/month:** Housing SAC, single Advantage+ leads campaign, Instant Form with Higher Intent + qualifying questions (or website form if Conversion Leads isn't available for it), CAPI for CRM sending qualified stage. Use Meta AI creative variations sparingly — brand voice rules (Beth Sims bar, no figures/fast-SLA claims) mean auto-generated text should be disabled or reviewed; Advantage+ creative "enhancements" can rewrite copy.
- Use Ads Advisor as a free analyst, but **don't auto-accept** recommendations that raise budgets, enable broad match/AI Max, or add PMax — Google's assistant is incentivised toward expansion.
- £600 kill threshold vs £1k budget: one Google + one Meta campaign is the maximum split; any more and neither gets signal.

### Gaps
- No r/PPC primary threads retrieved.
- No independent data on Advantage+ leads or Conversion Leads at UK micro-budgets.
- Meta AI agent status (e.g. a Business AI agent in Ads Manager) in late 2026 not confirmed; the facebook_ads MCP available in this workspace suggests agentic API access exists, but that's out of scope here.
- AI Max default-on status and exact opt-out location not verified in-product.
