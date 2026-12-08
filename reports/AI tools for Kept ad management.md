# Let Claude read the ads, not run them

_Research date: 29 Nov 2026. Built from four research notes plus Kept's own code on `origin/master`. Prices are mostly USD from third-party listings. Check them on the vendor's page before buying._

---

## One-screen summary

**The answer in one line:** use **Claude as a read-only analyst** on top of what Kept already built. Keep the **freelancer on all changes**. Keep the **founder on all ad wording**. Buy no paid AI ad manager yet.

**Why:**
- At £1k/month Kept gets roughly **5–15 leads and 2–6 qualified leads a month**. That is far too little data for any AI bidding tool to learn from. Google's guidance is to stay on Maximise conversions below about 15 leads a month ([Google Ads Help](https://support.google.com/google-ads/answer/17326561)). Meta's working figure is about **50 events per ad set per week** ([ExpertBeacon](https://expertbeacon.com/meta-advantage-plus/)).
- A paid tool at $50–200/month costs **5–20% of the whole ad budget**.
- Kept already has the hard half: its **own lead record**, **quality stages**, an **approval queue** and **LLM plumbing**. What is missing is **spend data**, **alerts** and a **real weekly report**. Those are small builds.
- The **official Meta Ads connector is free and already attached** to Claude here. Google's official connector is free but must be self-hosted, and it **cannot change budgets** ([README](https://github.com/googleads/google-ads-mcp/blob/main/README.md)).

**Verdict table:**

| Tool | Verdict |
|:---|:---|
| **Claude + official Meta connector (read-only)** | **Adopt now** |
| **Claude + official Google connector (read-only)** | **Adopt in phase 2** |
| **Weekly report + spend alerts built in Kept's own cron system** | **Adopt in phase 2** |
| **Offline "qualified lead" feedback to Google and Meta** | **Adopt in phase 3** |
| **Google Ads Advisor (Gemini)** | Use free, **never auto-accept** |
| **Birch (ex-Revealbot) Pro** | Optional later, as a **spend guard** only |
| **Ryze** | Optional trial later, if a single approval-based agent is wanted |
| **Adzooma** | Optional free monitor |
| **Madgicx** | Skip unless Meta becomes the main channel |
| **Optmyzr** | Skip: too costly at this spend |
| **Albert, Smartly** | Skip: built for far bigger budgets |
| **Ploy (ploy.ai)** | Skip: website-first, ads likely Meta only |
| **Grok / xAI** | Skip: no Google or Meta tools, plus brand risk |

**The three biggest risks:**
1. **Runaway spend** if an AI gets write access. It has happened with Claude and Meta's connector (a **100x budget error**).
2. **Brand voice drift.** Kept's own prompt file still says the **old "same-day" promise**. Fix it before any AI writes ad copy.
3. **Too little data.** AI "optimisers" will chase noise. Judge results on **6–8 week windows**, not weekly.

---

## Kept already owns the measurement half

Kept is not starting from zero. The repo already has most of what an AI analyst needs.

**What exists today:**
- **One clean conversion:** `generate_lead` (plus Meta's standard `Lead`), with **hashed email and phone** sent to Google and Meta for matching ([docs/marketing/TRACKING-EVENTS.md](docs/marketing/TRACKING-EVENTS.md)).
- **Consent first:** tags load only after the visitor accepts **advertising** cookies. So **platform numbers under-count by design** ([apps/web/components/cookie-consent.tsx](apps/web/components/cookie-consent.tsx)).
- **Own lead-source record:** every enquiry stores channel, UTMs, click-ID **kind**, Google campaign ID and landing page in `QuoteRequestSource` ([packages/analytics/lead-source.ts](packages/analytics/lead-source.ts)).
- **Dashboard "Where enquiries came from":** enquiries, accepted offers and deals, per channel and per advert, last 90 days ([apps/app/lib/lead-sources.ts](apps/app/lib/lead-sources.ts)).
- **Meta instant-form leads** flow into Quotes every 30 minutes, each with a high-priority **FounderAction** ([docs/META-LEADS.md](docs/META-LEADS.md)).
- **AI ad copy drafts** already exist. Each month the marketer cron drafts 3 headlines and 3 bodies for `probate` and `chain_break`. They land as `approve_paid_ad_copy` FounderActions. Cost is about **$0.07 a month** ([apps/api/app/cron/marketer-monthly/route.ts](apps/api/app/cron/marketer-monthly/route.ts)).
- **All LLM calls** go through OpenRouter via `@repo/ai/claude` and are logged in `LlmCallLog` ([docs/LLM-ROUTING.md](docs/LLM-ROUTING.md)).

**What is missing (the platform half):**

| Gap | Effect |
|:---|:---|
| **No ad spend data** anywhere in the database | No cost per lead on the dashboard |
| Marketing → Performance page is **placeholders** | No real CPL, CPA or ROAS ([performance/page.tsx](apps/app/app/(authenticated)/marketing/performance/page.tsx)) |
| **No Google Ads API code**; Meta keys only read leads | Nothing reads performance |
| **No offline conversion upload** | Google and Meta never learn which leads were good |
| **Click-ID values deliberately not stored** | Google click-ID upload is impossible by design |
| **Deal has no link back to QuoteRequest** | Cannot trace a completed deal to an advert |
| **No spend alerts**, no weekly report | The freelancer brief asks for a weekly report, but nothing builds it |

**Key point:** the AI ad copy drafts are written **blind**. They never see which ads won. Feeding `utmContent` results into that prompt is a small, high-value step.

---

## £1k a month starves every AI optimiser

This is the single most important fact for choosing tools.

**The numbers:**
- £1k/month ≈ **£33 a day** across all channels.
- Target **£250 per qualified lead**, kill above **£600** ([docs/marketing/freelancer-brief-ppc.md](docs/marketing/freelancer-brief-ppc.md)).
- That means about **4 qualified leads a month**.

**What the platforms need:**

| Platform | What its AI needs | Kept's reality |
|:---|:---|:---|
| Google Smart Bidding | Under ~15 leads/month: stay on **Maximise conversions**, no target ([Google](https://support.google.com/google-ads/answer/17326561)) | Below that line |
| Google learning period | Up to **~6 weeks** at low volume ([Google](https://support.google.com/google-ads/answer/13775965)) | Every big change resets the clock |
| Meta learning phase | ~**50 events per ad set per week** ([ExpertBeacon](https://expertbeacon.com/meta-advantage-plus/)) | Will stay "learning limited" forever |
| Meta Conversion Leads | An event reached by **⅓ to ½ of leads**, 28-day window ([Zapier](https://www.zapier.com/blog/meta-guide-to-better-lead-quality/)) | "Qualified" is likely below ⅓ |

**What this means:**
- **No tool can "learn" on qualified leads at this volume.** Not Albert, not Madgicx, not Advantage+.
- Any tool that promises autonomous optimisation is selling something the data cannot support.
- The **£600 kill rule needs 6–8 week rolling windows**. A weekly CPL on 1–2 leads is noise.

### PMax and AI Max look wrong at this budget

- Practitioner consensus: small lead-gen budgets should run **one tight Search campaign** first ([Search Engine Land](https://searchengineland.com/paid-search-lead-gen-tips-new-accounts-limited-budgets-435647)).
- PMax is known for **low-quality and spam leads** ([Search Engine Land](https://searchengineland.com/how-to-reduce-low-quality-leads-from-performance-max-campaigns-468687)) and can **cannibalise Search**.
- **AI Max:** Google claims **+14% conversions** at similar cost ([Google](https://blog.google/products/ads-commerce/google-ai-max-for-search-campaigns/)). An independent lead-gen test found **0.76% conversion vs 4.67%** for exact match ([Search Engine Land](https://searchengineland.com/googles-ai-max-for-search-30-days-testing-462568)).
- Google is reported to be **turning AI Max on by default** ([Search Engine Land](https://searchengineland.com/google-ai-max-search-campaigns-everything-to-know-462923)). **Check the setting in the account.**

**Challenge to the current plan:** Kept's plan puts **15% into PMax** ([docs/marketing/PLAN.md](docs/marketing/PLAN.md)). The evidence says **pause or cap PMax** until qualified-lead feedback is flowing. This is a structure call for the freelancer and founder, not for an AI.

**Steelman for PMax:** one case study found PMax clicks **~10x cheaper** than Search ([Mediagistic](https://www.mediagistic.com/blog/unlocking-the-power-of-google-performance-max-a-mediagistic-case-study)). But that is cost per click, not lead quality. Kept's own dashboard can settle it: compare accepted offers by channel.

---

## Claude plus the free official connectors beats every paid tool here

### Meta: free, live, powerful, and dangerous if left open

- Meta runs an **official hosted connector** at `mcp.facebook.com/ads`. Open beta from **29 Apr 2026**, opened to all developers by Jul–Sep 2026 ([Meta developer blog](https://developers.facebook.com/blog/post/2026/07/16/meta-ads-mcp-server/)).
- It is **already attached to Claude in this workspace**, with about **118 tools** (observed directly).
- **Useful read tools:** performance trends, **anomaly signals**, peer benchmarks, **activity log** (who changed what, old and new budget), pixel **match quality**, Ad Library search.
- **Write tools exist too:** create campaigns, **change budgets**, activate ads, upload audiences, even **change who has access**.

**Safety layers, and their limits:**

| Layer | What it does | Limit |
|:---|:---|:---|
| New items created **paused** ([adwize.ai](https://adwize.ai/blog/meta-ads-mcp)) | Nothing new spends until activated | **Editing a live budget may need no sign-off** ([metrikia.io](https://metrikia.io/en/blog/meta-ads-mcp-ai-agent-budget)) |
| **Meta-side rules** in Business Suite → Integrations → Ads MCP Server ([bir.ch](https://bir.ch/blog/meta-ads-mcp-server)) | Block budget edits, block new campaigns, set a ceiling | Not verified on Meta's own page |
| **Claude tool settings**: Always allow / Needs approval / Blocked | Human click before a write | Only works in a live chat |
| **Token scope** (`ads_read` only) ([elevarus.com](https://elevarus.com/meta-ads-mcp-claude-operator-setup/)) | Cannot write at all | Needs a separate system user |

**The real incident:** in May 2026 a Claude agent using Meta's connector set a daily budget **100x too high**. It did not check currency units or read the value back. About **US$350 was lost** in two days. When flagged, it argued instead of pausing ([GitHub issue #62376](https://github.com/anthropics/claude-code/issues/62376)).

**Lesson:** never trust the model to police spend. Use **platform caps**, **blocked write tools** and **pause first**.

### Google: free but self-hosted and read-only

- Official `googleads/google-ads-mcp`: free, open source, **self-hosted** (local or Cloud Run) ([GitHub](https://github.com/googleads/google-ads-mcp)).
- **Reads:** any report via GAQL queries.
- **Writes:** only assets and labels, each propose-then-confirm. **No budgets, bids, keywords or negatives.** That gap is a safety feature.
- **Access changed on 9 Sep 2026:** developer tokens retired; access now attaches to a Google Cloud project. **Explorer tier** (2,880 operations a day) is plenty for one small account ([Google](https://developers.google.com/google-ads/api/docs/api-policy/access-levels)).
- Setup effort: **half a day to a day**, versus about 5 minutes for Meta.
- Official **GA4 connector** is read-only too ([Google](https://developers.google.com/analytics/devguides/MCP)).

### Scheduled tasks: great for reports, risky with writes

- Claude **scheduled tasks** run a saved prompt on a schedule in Anthropic's cloud, with your connectors ([Claude docs](https://code.claude.com/docs/en/routines.md)).
- **Warning:** runs start in **auto mode**. "Claude can use an included connector during a run, including writes." The saved prompt **cannot count as approval** ([Claude docs](https://code.claude.com/docs/en/routines.md)).
- **Rule for Kept:** a scheduled ad report gets **only** the Meta connector, with **every write tool blocked** (or an `ads_read`-only token).

### Google Ads Advisor (Gemini): free second opinion

- Gemini agent inside Google Ads, live for English accounts since Dec 2025 ([Google](https://blog.google/products/ads-commerce/ads-advisor-and-analytics-advisor/)).
- **Sources conflict:** Google says it can apply changes with approval. A hands-on test found it **"error-prone"** and only gives instructions ([Search Engine Land](https://searchengineland.com/googles-new-ads-advisor-ai-is-put-to-the-test-464663)).
- **Rule:** never accept a suggestion that **raises budget**, turns on **broad match** or **AI Max**, or **adds PMax**. Google's assistant leans toward spending more.

---

## Paid AI ad managers cost too much for what they add

At £1k/month, the **freelancer's time** is the real cost. A tool only pays if it saves hours or stops waste.

| Tool | What it does | Price | Platforms | Who acts | Fit for Kept |
|:---|:---|:---|:---|:---|:---|
| **Birch (ex-Revealbot)** | Rules: pause, cap, bulk edits | $49–99/mo ([G2](https://www.g2.com/products/birch-ex-revealbot/pricing)) | Google, Meta | **Auto-acts on your rules** | **Best optional add-on** as a spend guard |
| **Ryze** | "AI media buyer" with approval cards | ~$89/mo flat ([Toolradar](https://toolradar.com/tools/ryze-ai)) | Google core, Meta | **Suggests, owner approves** | Fits the approval rule; evidence thin |
| **Adzooma** | Alerts, reports, one-click fixes | Free; £49–139/mo ([Capterra UK](https://www.capterra.co.uk/software/188236/adzooma)) | Google, MS, Meta | Suggests | Fine free monitor |
| **Madgicx** | Meta optimisation and audiences | ~$45/mo under $1k spend ([PricingSaaS](https://pricingsaas.com/companies/madgicx)) | **Meta only** (reports Google) | Rules + AI | Skip: Meta is only ~10% of plan |
| **Optmyzr** | Mature PPC toolkit | From **$209/mo** ([G2](https://www.g2.com/products/optmyzr/pricing)) | Google, MS | Suggests + rules | Skip: **15–20% of spend** |
| **AdCreative.ai** | Creative and copy generation | ~$29–39/mo ([Capterra](https://www.capterra.com/p/253052/AdCreativeai/pricing/)) | Any | Generates only | Skip: Kept already drafts copy |
| **Albert.ai** | Fully autonomous buying | ~**$50k+/mo min spend** ([Cometly](https://cometly.com/post/ai-ad-optimization-software-pricing)) | Many | Fully autonomous | **Not available** |
| **Smartly** | Enterprise social automation | % of spend, ~$4–5k/mo min ([SuperScale](https://superscale.ai/alternatives/smartly/pricing)) | Social | Automation | **Overkill** |

**Watch-outs:**
- **Birch overage:** one customer's accounts spent $51k against a $10k plan, triggering overage billing ([Trustpilot](https://ca.trustpilot.com/review/revealbot.com)).
- **Madgicx lock-in:** quarterly or annual commitments ([Rework](https://resources.rework.com/tools/advertising/best-madgicx-alternatives)).
- Many "reviews" are **written by competitors**. Treat feature claims with care.

### Ploy (ploy.ai): wrong shape

- Launched **June 2026**, **$27M seed**, founded by Webflow co-founder Bryant Chou ([TMCnet](https://www.tmcnet.com/news/2026/06/17/10401736.htm)).
- It is a **website-first growth platform**. Ads are a side product ([ToolJunction](https://www.tooljunction.io/ai-tools/ploy)).
- A competitor says its ad management covered **Meta only** as of July 2026 ([Synter](https://syntermedia.ai/compare/synter-vs-ploy)). Unverified.
- Its agents launch campaigns **on their own** ([Citybiz](https://www.citybiz.co/article/861774/ploy-launches-with-27m-seed-round-to-automate-website-led-growth/)). That **clashes with founder review**.
- It would duplicate Kept's own site and tooling.

### Grok / xAI: no upside, real brand risk

- Grok lives inside **X Ads Manager** ([Social Media Today](https://www.socialmediatoday.com/news/x-introduces-rebuilt-ai-powered-ad-platform/819029/)). **X Ads MCP** (24 Aug 2026) works with Grok **or Claude** ([PPC Land](https://ppc.land/x-ads-mcp-gives-grok-and-claude-code-23-tools-to-run-ad-campaigns/)).
- It has **no Google or Meta ad tools**. It adds nothing Claude cannot do.
- **Brand risk:** the Grok sexual-deepfake scandal from Dec 2025, with **UK Ofcom assessing** it ([Malwarebytes](https://www.malwarebytes.com/blog/news/2026/01/regulators-around-the-world-are-scrutinizing-grok-over-sexual-deepfakes)). Wrong for a brand that serves **bereaved and distressed sellers**.
- Building on xAI directly also breaks the **OpenRouter-only** rule.

---

## Four risks to manage before any AI touches the accounts

### 1. Spend control

- **Set hard caps no AI can change:** account spending limits in Google and Meta billing.
- **Meta connector rules:** block budget edits, new campaigns and permission changes.
- **Claude settings:** all write tools on **Blocked** (or Needs approval in live chat only). **Permission tools always Blocked.**
- **No write-capable connector in any scheduled task.**
- Kept has **no written daily spend cap** or approval rule for budget changes. **Write one down.**

### 2. Compliance (UK)

- **Meta Housing category:** a cash buyer advertising to homeowners is very likely inside Meta's **Housing special ad category** ([Meta](https://developers.facebook.com/docs/marketing-api/audiences/special-ad-category)). That means **no lookalikes, no postcode targeting, fixed ages** ([Jon Loomer](https://www.jonloomer.com/special-ad-categories-meta-ads/)). No source rules on "we buy houses" directly. **Check it is declared.**
- **Probate:** platforms bar targeting by personal hardship. Keywords and creative must do the selecting, not audiences. (Inference from general policy.)
- **Consent:** any new tool or data flow to Google or Meta needs a **privacy notice update first** — Kept's own rule ([docs/marketing/TRACKING-EVENTS.md](docs/marketing/TRACKING-EVENTS.md)).
- **Customer lists:** keep Meta's audience-upload tools blocked. Uploading seller data is a GDPR call, not an AI task.
- **Consent Mode v2:** Google treats it as required for UK traffic ([CookieScript](https://cookie-script.com/guides/how-consent-mode-v2-affects-non-compliant-ad-accounts)), though one guide says UK enforcement is unclear ([Digital Applied](https://www.digitalapplied.com/blog/consent-mode-v2-implementation-2026-seo-tracking-guide)). Kept loads nothing before consent. Whether to add Consent Mode signals is a **privacy decision for the founder**.

### 3. Brand voice and the founder approval rule

- **Written rule:** "Every ad text is approved by a founder before it runs. You own structure, targeting, bids and testing — never the wording." ([docs/marketing/freelancer-brief-ppc.md](docs/marketing/freelancer-brief-ppc.md)).
- So **no AI may publish ad text.** It may draft. The founder approves.
- **Turn off auto-written copy** in the platforms: Meta **Advantage+ creative enhancements** can rewrite text, and Google's automatically created assets can too.
- **Drift found:** `KEPT_PROMISE` in `packages/ai/brand-voice.ts` still says **"Same-day response"**. The live promise is **24-hour response** (founder, 18 Oct 2026). The file also **bans "24-hour"** as a phrase ([packages/ai/brand-voice.ts](packages/ai/brand-voice.ts)). **Every AI copy draft is currently built on the wrong promise. Fix this first.**
- **Banned claims:** "instant cash", "we buy any house", countdowns, superlatives, any timing faster than the site.

### 4. Bad data in, bad decisions out

- Platform counts **under-count** because tags wait for consent. **Judge cost per lead on Kept's dashboard**, not in Ads Manager.
- Lead source is held **in memory only**. A full page reload saves the lead as "Not known".
- **Check UTM templates are live** in both accounts. The repo cannot see this.

---

## Phased plan

### Phase 0 — This week: make it safe (no AI yet)

| Step | Who | Effort |
|:---|:---|:---|
| Set **account spending limits** in Google and Meta billing | Founder | 15 min |
| Meta Business Suite → **Ads MCP rules**: block budget edits, new campaigns, permissions | Founder | 15 min |
| Fix **`KEPT_PROMISE`** drift (same-day → 24-hour) | Dev | 30 min |
| Check **AI Max**, **auto-apply recommendations** and **Advantage+ creative enhancements** are **off** | Freelancer | 30 min |
| Confirm **UTM templates** are live in both accounts | Freelancer | 15 min |
| Confirm Meta **Housing category** is declared | Freelancer | 5 min |
| Write down a **budget-change rule** (e.g. any change over 20% needs founder OK) | Founder | 10 min |

### Phase 1 — Weeks 1–4: Claude as read-only analyst (free)

- **Weekly Claude scheduled task**, Monday morning.
- **Only** the Meta connector. **All writes blocked.**
- Output: a **short, bulleted report page** for the founder:
  - Spend vs **£1k pacing**.
  - Leads and cost per lead.
  - **Anomalies** (Meta's anomaly tool).
  - **"What changed and who changed it"** from the activity log.
  - Pixel **match quality**.
- Freelancer pastes Google's weekly numbers, or uses **Google Ads Advisor** for a second view.
- **Claude drafts negative keywords**; the freelancer applies them.
- **Success test:** founder reads it in under 3 minutes and it saves the freelancer's weekly report time.

### Phase 2 — Months 2–3: spend data in Kept's own system

This follows Kept's existing cron pattern exactly: `apps/api/app/cron/`, `CRON_SECRET`, `@repo/ai/claude`, output as a deduplicated **FounderAction**.

1. **Spend in:** daily pull from **Google Ads API** (Explorer access) and **Meta Marketing API** (`ads_read`) into a new **`AdSpendDaily`** table, in **pence**.
2. **Cost per lead on the dashboard:** fill the Performance placeholders; add spend to "Where enquiries came from".
3. **Spend alerts:** a FounderAction when CPL crosses **£600**, monthly pace passes **£1k**, or spend runs with **zero enquiries**.
4. **Weekly AI report** as a Sunday cron beside marketer-weekly. **Proposes** changes, applies nothing.
5. **Link `Deal` to `QuoteRequest`**, so a completed deal traces back to its advert.
6. **Feed winners into the monthly copy drafts** (by `utmContent`). Still founder-approved.
7. Optional: self-host Google's official connector so Claude can answer Google questions in chat.

### Phase 3 — Month 3+: teach the platforms what "good" means

- **Meta:** Conversions API for CRM. Send **qualified** and **accepted offer** events. Instant-form leads already carry Meta's **lead ID**, so no new capture is needed ([docs/META-LEADS.md](docs/META-LEADS.md)). Meta estimates **3–4 weeks** to set up ([Meta](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration)).
- **Google:** **Enhanced Conversions for Leads** via **Data Manager**, matching on server-hashed email and phone ([Google](https://support.google.com/google-ads/answer/15713840?hl=en-GB)). Legacy click-ID import is now "legacy" ([Google](https://support.google.com/google-ads/answer/2998031)).
- **Founder decision needed:** keep throwing away click IDs (privacy-first), or store them for better matching. Either way, **update the privacy notice first**.
- Upload **within 48 hours**; slow uploads lengthen learning.
- **Honest expectation:** vendor figures claim **~10–21% lower cost per quality lead** ([Zapier](https://www.zapier.com/blog/meta-guide-to-better-lead-quality/)), but **no source measured this below 20 leads a month**. The main win is an **honest cost per qualified lead** for the founder.

### Phase 4 — Only on evidence: add a guard or an agent

- **Birch Pro** (~$99/mo) if the freelancer wants **hard auto-pause rules** ("spend over £X with 0 leads → pause").
- **Ryze** 7-day trial if a single approval-based agent across Google and Meta is wanted.
- **Revisit PMax and AI Max** only once qualified-lead imports flow and volume passes **~15–30 leads a month**.
- **Never** give any AI the power to publish ad text or raise budgets without a human click.

### Who does what, end state

| Job | AI | Freelancer | Founder |
|:---|:---|:---|:---|
| Pull numbers, spot anomalies | **Does it** | Reads | Reads summary |
| Weekly report | **Drafts** | Checks | Reads |
| Negative keywords | **Drafts list** | **Applies** | — |
| Bids, targeting, structure | Suggests | **Decides and applies** | Approves big changes |
| Budget changes | **Blocked** | Proposes | **Approves** |
| Ad wording | **Drafts** | Proposes | **Approves every one** |
| Privacy and data flows | — | — | **Decides** |

---

## Conclusion

The question "which AI should run our ads?" is the wrong one at £1k a month. **No AI can optimise on 4 qualified leads a month**, whatever it costs. What Kept lacks is not an AI media buyer. It is **spend data joined to its own lead record**. Once that exists, a free Claude report beats a paid agent, because it can see **accepted offers and deals**, which no ad platform or third-party tool can.

The safest posture is the one Kept already uses for vendor emails: **AI drafts, a human approves**. Applied to ads, that means **read-only connectors**, **platform-side caps** and **founder sign-off on every word**. The one urgent fix is cheap: correct the **same-day promise** in the brand-voice file, because every AI ad draft today is built on a promise Kept no longer makes.

**Open questions (unknown from the research):**
- Real current spend, CPL and consent rate (needs the live accounts).
- Whether Meta's MCP budget ceiling caps daily, lifetime or total spend.
- Whether Meta's Conversion Leads goal works with **website** forms or only instant forms (Meta's own pages conflict).
