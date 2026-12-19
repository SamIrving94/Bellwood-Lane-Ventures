# Third-party AI ad-management tools and bots: fit for a tiny UK advertiser (late 2026)

_Researched 2026-11-29. Context: about £1k/month spend, one freelance ad manager, Google + Meta._

**How to read these notes.** Most pricing comes from third-party listings (G2, Capterra, PricingSaaS, Toolradar) and **competitor-written reviews**: Madgicx, Ryze and SuperScale all publish "reviews" of rival tools. The vendor pricing pages were not fetched. The sandbox could not reach several hosts (bir.ch, ppc.land, syntermedia.ai), so some claims rest on search snippets. **Almost all prices are in USD.** I found no GBP price lists apart from Adzooma's. Before relying on any figure, check it on the vendor's own pricing page.

## 1. What is "ploy.ai" / "Ploy"?

### Takeaway
"Ploy" at **ploy.ai** is a San Francisco AI growth platform built around the customer's website. It was founded by Webflow co-founder Bryant Chou and launched in June 2026 with a $27M seed round. Its ads product ("Ploy Ads") is secondary to the website, SEO and visitor-identification agents, and **may cover Meta only**. It is not a dedicated Google + Meta ad manager. I found no other ad product called "Ploy" in the results, but "Deploy" and similar names were not checked separately.

### Cited Findings
- Ploy launched in June 2026 with a $27M seed round led by First Round Capital and Y Combinator. The founder is Webflow co-founder and ex-CTO Bryant Chou. The listed site is ploy.ai — [Pulse 2.0](https://pulse2.com/ploy-raises-27-million-seed-round-to-launch-ai-growth-platform/); [TMCnet, 17 Jun 2026](https://www.tmcnet.com/news/2026/06/17/10401736.htm); [YC company page](https://www.ycombinator.com/companies/ploy)
- Its agents handle page design, copywriting, campaign execution, performance optimisation and CRM sync. One listing says "swarms" of agents monitor a site and launch campaigns and optimisations **on their own** — [Citybiz](https://www.citybiz.co/article/861774/ploy-launches-with-27m-seed-round-to-automate-website-led-growth/); [Dealroom news](https://dealroom.co/news/135003-ploy-launches-out-of-stealth-with-27m-seed-to-run-your-whole-marketing-s/)
- The product line is Ploy Web, Ploy Grow and **Ploy Ads**. Ploy Ads is described as "creative generation and full-funnel attribution" — [ToolJunction](https://www.tooljunction.io/ai-tools/ploy); [AI Agent Index](https://theaiagentindex.com/agents/ploy)
- A competitor (Synter) says that as of July 2026, Ploy's site listed campaign management **for Meta only**. This is unverified on Ploy's own site, and the source is a competitor — [Synter vs Ploy](https://syntermedia.ai/compare/synter-vs-ploy) (search snippet only; the page could not be fetched)
- Pricing is unclear. One listing says freemium; another lists a free tier plus custom credit-volume plans with Salesforce CRM integration — [ToolJunction](https://www.tooljunction.io/ai-tools/ploy); [moge.ai](https://moge.ai/product/ploy)
- Availability conflicts. The launch announcement says it is generally available, while Dealroom still lists it as waitlist or pre-launch — [Dealroom](https://dealroom.co/companies/ploy/)
- Dealroom places Ploy in YC's P26 batch, and one summary says over 13% of that batch uses it. That suggests a US-startup user base — [Dealroom](https://dealroom.co/companies/ploy/)

### Inferences
- Ploy is built for startups that want an "AI marketing team" running their website and growth. For Kept, it would overlap heavily with the existing Next.js site and in-house tooling.
- Ploy Ads appears weak or absent on Google, the channel likely to matter most for high-intent seller searches. On the evidence found, it is **not a fit** as the ad manager.
- The "agents act on their own" positioning clashes with Kept's "protect thoughts / founder review" philosophy. It is also a risk for any ad copy that must meet the public-promise and tone rules.

### Gaps
- Ploy's own pricing page and the platforms it supports could not be confirmed.
- Whether Ploy is available or priced in GBP for UK customers is unknown.
- "Deploy" and other similar names were not researched separately. If the founder meant a different "Ploy", the name is ambiguous.

## 2. Grok / xAI: X Ads, MCP and brand safety

### Takeaway
Grok is now built into **X Ads Manager**: Prefill with Grok and Analyze Campaign with Grok since 2025, and a rebuilt AI-guided Ads Manager from April 2026. Since 24 Aug 2026, X Ads MCP lets Grok **or Claude** run X campaigns. For Google and Meta ads, Grok adds nothing Claude cannot already do. Its only distinct value is on X ads, which are a doubtful channel for UK distressed-home sellers. There is also a **serious, documented reputational problem**: the deepfake/CSAM scandal (Dec 2025 to 2026), with Ofcom assessing Grok.

### Cited Findings
- X launched "Prefill with Grok" (builds a campaign from a website URL) and "Analyze Campaign with Grok" (analyses performance), built on Grok 3 — [Search Engine Land](https://searchengineland.com/x-grok-prefill-analyze-campaign-452495); [ANA, Feb 2025](https://www.ana.net/magazines/show/id/news-2025-02-26-x-offers-new-ai-ad-tools-grok)
- X launched a rebuilt Ads Manager in April 2026 with AI guidance throughout, then beta-tested a Grok integration inside Ads Manager — [Social Media Today](https://www.socialmediatoday.com/news/x-introduces-rebuilt-ai-powered-ad-platform/819029/); [Social Media Today](https://www.socialmediatoday.com/news/x-adds-grok-powered-insights-to-ads-manager/825497/); [Digiday](https://digiday.com/marketing/x-upgrades-its-ad-platform-in-long-overdue-overhaul/)
- **X Ads MCP** launched on 24 Aug 2026. It is a remote MCP server exposing 23 ad tools, 10 of which write to live accounts. It works with any MCP client, including Grok and Claude Code — [PPC Land](https://ppc.land/x-ads-mcp-gives-grok-and-claude-code-23-tools-to-run-ad-campaigns/) (search snippet only)
- Grok is reportedly used in X's pre-bid and adjacency brand-safety controls — [PPC Land](https://ppc.land/grok-is-now-a-brand-safety-tool/)
- A leaked X deck, reported by Business Insider (late Feb or 2 Mar 2026), claims a "near-100%" brand-safety rating using Grok, citing IAS and DoubleVerify. I found no independent verification — [mezha.ua](https://mezha.ua/en/news/mask-prosuvaye-grok-yak-bezpechniy-shi-pislya-skandalu-z-dipfeykami-309050/amp/); [AIBase](https://news.aibase.com/news/25855)
- The sexual-deepfake scandal began on 28 Dec 2025. Indonesia blocked Grok; **UK Ofcom is assessing compliance**; Australia, India and Malaysia opened probes — [Malwarebytes, Jan 2026](https://www.malwarebytes.com/blog/news/2026/01/regulators-around-the-world-are-scrutinizing-grok-over-sexual-deepfakes); [Fortune, 6 Jan 2026](https://fortune.com/2026/01/06/elon-musks-grok-chatbot-deepfakes-nude-images-women-children/)
- The UK trade press covered "the Grok CSAM scandal" and political pressure on brands to spend with X — [The Media Leader UK](https://uk.themedialeader.com/inside-the-grok-csam-scandal-and-how-brands-have-faced-weaponised-political-pressure-to-spend-with-x/)
- eMarketer says the reputational risk from deepfakes "could outweigh Grok's current technical appeal to marketers" — [eMarketer](https://www.emarketer.com/content/ai-governance-pressure-mounts-following-grok-deepfake-fallout)
- X's ad revenue is forecast at $2.26bn (2025) and $2.46bn (2026). How well the AI rebuild is performing remains vague — [GadgetReview](https://www.gadgetreview.com/xs-ai-ad-comeback-can-grok-save-a-sinking-revenue-ship)

### Inferences
- **Grok does not add anything over Claude for Google or Meta**: it has no Google or Meta ad tools. The X Ads MCP is client-agnostic, so Claude could run X ads too if Kept ever tested X.
- For a trust-led brand selling to bereaved and distressed homeowners, being linked to Grok or X carries reputational risk. Brand-safety controls are only claimed by X itself. **Recommendation-grade inference: skip Grok and X for now.**

### Gaps
- No UK-specific X Ads minimums or X audience data for Kept's segments (probate, older homeowners) were found.
- xAI API pricing and agent features were not researched in detail. They are not relevant unless the team builds its own tools on xAI, which conflicts with the OpenRouter-only decision in CLAUDE.md anyway. OpenRouter does route to Grok models, but no reason was found to prefer them.

## 3. Agentic / AI ad managers: what each does and fit at £1k/month

### Takeaway
At about £1k/month (roughly $1.3k), only a few tools are priced sensibly: **Madgicx (Meta only, about $45/mo)**, **Birch/ex-Revealbot (rules-based automation, $49–99/mo, Meta + Google)**, **Ryze (about $89/mo flat, approval-based agent, Google + Meta)**, **Adzooma (free or £49/mo, Google-centric)** and **AdCreative.ai (creatives only, about $29–39/mo)**. **Optmyzr ($209+/mo)** is pricey at this scale: 15–20% of spend. **Albert.ai** (about $50k+/mo minimum spend) and **Smartly** (% of spend, about $4–5k/mo practical minimum) are **overkill or unavailable**. The free native tools (Google Ads Advisor, Meta Advantage+, and the Meta/Google MCP servers usable from Claude) cover much of the same ground.

### Comparison table

| Tool | What it does | Pricing (USD unless stated) | Google / Meta | Autonomy | Fit at £1k/mo |
|:---|:---|:---|:---|:---|:---|
| **Madgicx** | Meta optimisation, automation, AI audiences and creative; cross-channel reporting | Priced by spend: about $44–45/mo for under $1k spend; $49/mo tracking add-on; 7-day trial | **Meta only** for optimisation; reports on Google | Rules and AI suggestions, plus automation | Plausible if Meta-heavy; tool fee is about 4–5% of spend |
| **Birch (ex-Revealbot)** | Rules engine for bids, budgets and pausing; bulk launch; reporting | Essential $49/mo (no rules?), Pro $99/mo (rules), up to $10k spend; overage above that; 14-day trial | Meta, Google, Snapchat, TikTok | **Auto-acts** on rules that you write | Good safeguard layer (auto-pause or cap rules); about 5–10% of spend |
| **Ryze AI** | "AI media buyer" agent that proposes changes | About $89/mo flat (one Ryze page says % of spend: conflict); 7-day trial | Google (core), Meta, MS, TikTok, LinkedIn, Reddit and more | **Suggests; applied after owner approval** | Matches the founder-review philosophy; evidence is thin and mostly first-party or competitor |
| **Optmyzr** | Mature PPC toolkit: scripts, rule engine, audits, bulk edits | From $209/mo (up to $10k spend), tiers up to $899; EUR in one source | Google, Microsoft (+Amazon); limited Meta/LinkedIn | Suggests, plus rule-based automation | Strong product, but **costly** at £1k (about 15–20%) |
| **Adzooma** | Google/MS/Meta opportunity alerts, reports, one-click fixes | Free tier; G2: Silver £49, Gold £139/mo (conflicting figures elsewhere) | Google, Microsoft, Meta | Suggests, with one-click apply | Cheap and UK-based; fine for monitoring and reporting |
| **AdCreative.ai** | Generates ad creatives and copy and scores them | About $29–39/mo starter; credit-based | Creative for any platform | Generates only; does not buy media | Optional; copy must still pass the brand voice and claims rules |
| **Albert.ai** | Fully autonomous cross-channel media buying | Custom quote; reported **$50k+/mo minimum spend** | Google, Meta and more | **Fully autonomous** | **Not available or overkill** |
| **Smartly** | Enterprise creative automation and social buying | % of spend; reported practical minimum about $4–5k/mo; no public price | Meta, TikTok, Pinterest, Snap and more (social-first) | Automation at scale | **Overkill** |
| **Ploy Ads** | See section 1 | Freemium or custom credits | Possibly Meta only | Autonomous agents | Poor fit |
| **Google Ads Advisor** (native, free) | Gemini agent inside Google Ads | Free | Google | **Gives instructions only; cannot make changes** (SEL test) | Free first stop; "error-prone" |
| **Meta / Google / X official MCP servers** (free) | Let Claude or another AI read and edit accounts | Free | Meta: read/write. Google: read-only, gaining limited writes from Nov 2026. X: read/write | However much you allow | Free; lets Claude act as analyst or assistant to the freelancer |

### Cited Findings
**Madgicx**
- Priced by ad spend: $45/mo under $1K spend, $329/mo for $20–30K; 7-day trial; Cloud Tracking $49/mo — [PricingSaaS](https://pricingsaas.com/companies/madgicx); [Capterra](https://www.capterra.com/p/182983/Madgicx/pricing); [Toolradar ($44 Starter)](https://toolradar.com/tools/madgicx/pricing)
- "Madgicx optimizes Meta ads only; its reporting also covers Google Ads, TikTok, Shopify and Klaviyo." Quarterly or annual commitments lock you in even if spend drops — [Rework](https://resources.rework.com/tools/advertising/best-madgicx-alternatives)
- Madgicx's own blog promotes it for tight budgets (first-party) — [Madgicx](https://madgicx.com/blog/meta-ad-tools-tight-budget)

**Birch (ex-Revealbot)**
- Priced on monthly spend across all connected accounts (Meta, Google, Snapchat, TikTok). Birch says all features are available on every plan; "pricing starts at $99/mo with a 14 day free trial", yet Essential is listed at $49/mo ($540/yr) — [bir.ch/pricing.md](https://bir.ch/pricing.md) (snippet); [G2](https://www.g2.com/products/birch-ex-revealbot/pricing)
- Essential $49 without rules, Pro $99 with rules, both up to $10k of monthly spend; overage or Enterprise above that — [Madgicx review of Birch (competitor)](https://madgicx.com/compare/birch-review); [SuperScale](https://superscale.ai/alternatives/revealbot/pricing)
- A Birch Trustpilot reply describes a customer whose accounts spent over $51k against a $10k plan limit, which is an overage-billing risk — [Trustpilot](https://ca.trustpilot.com/review/revealbot.com)

**Ryze AI**
- Flat $89/mo for a Google Ads and Meta Ads agent; 7-day trial — [Toolradar](https://toolradar.com/tools/ryze-ai); [Gethookd](https://www.gethookd.ai/learn/ryze-ai-reviews-pricing-features-is-this-autonomous-ai-ad-platform-worth-it/)
- Proposals are applied after owner approval, shown as "approval cards" with expected impact; Google Ads is its core — [Madgicx review of Ryze (competitor)](https://madgicx.com/compare/ryze-ai-review)
- A Ryze-published table lists "free trial, then % of spend", which conflicts with the flat fee — [Ryze blog (first-party)](https://www.get-ryze.ai/blog/ai-ad-management-pricing-comparison-2026)

**Optmyzr**
- From $209/mo (Essentials, up to $10K spend); 8 spend tiers from $209 to $899 — [G2](https://www.g2.com/products/optmyzr/pricing); [Toolradar](https://toolradar.com/tools/optmyzr/pricing); [Atria](https://www.tryatria.com/blog/optmyzr-pricing)
- "From EUR 209 a month billed annually"; also some Meta/LinkedIn tools — [Madgicx (competitor)](https://madgicx.com/compare/optmyzr-review)
- Seen as suited to advanced users, and pricey past the entry tier — [Rework](https://resources.rework.com/tools/advertising/best-optmyzr-alternatives); [Dupple](https://dupple.com/learn/best-ai-ppc-tools)

**Adzooma**
- Free plan exists. G2 lists Silver £49/mo and Gold £139/mo; PricingSaaS figures differ and look inconsistent. One Capterra page (May 2026) says "now FREE for all" — [Capterra UK](https://www.capterra.co.uk/software/188236/adzooma); [PricingSaaS](https://pricingsaas.com/companies/adzooma); [Capterra](https://capterra.com/p/188236/Adzooma/)

**AdCreative.ai, Albert.ai, Smartly**
- AdCreative.ai starts at about $39 (Capterra); another source lists $29/$59/$149 — [Capterra](https://www.capterra.com/p/253052/AdCreativeai/pricing/); [G2](https://www.g2.com/products/adcreative-ai/pricing)
- Albert.ai: custom quote, minimum spend about $50K+/mo; "out of reach for SMB" — [Cometly](https://cometly.com/post/ai-ad-optimization-software-pricing); [Omniconvert, Jul 2026](https://www.omniconvert.com/nexus/compare/albert-ai-vs-smartly/)
- Smartly: % of spend, practical minimum about $4–5k/mo (review-reported); no public price — [SuperScale](https://superscale.ai/alternatives/smartly/pricing); [Atria](https://www.tryatria.com/blog/smartly-io-pricing)

**Native and free options**
- Google Ads Advisor and Analytics Advisor (Gemini agents) rolled out to English-language accounts from Dec 2025, pitched at resource-constrained SMBs — [Google blog](https://blog.google/products/ads-commerce/ads-advisor-and-analytics-advisor/); [Marketing Brew](https://www.marketingbrew.com/stories/2025/11/14/google-ai-agents-analytics-ads)
- Search Engine Land's hands-on test: "promising but error-prone", not ready to manage campaigns, and Ads Advisor "can't make changes directly in campaigns, only provide instructions" — [Search Engine Land](https://searchengineland.com/googles-new-ads-advisor-ai-is-put-to-the-test-464663)
- Meta's official Ads MCP server is read/write (launched about 29 Apr 2026, widened in July 2026). Meta's own post advises starting in a read-only or approval-required posture and widening gradually — [Meta developer blog, 16 Jul 2026](https://developers.facebook.com/blog/post/2026/07/16/meta-ads-mcp-server/); [Digital Applied](https://www.digitalapplied.com/blog/official-ads-mcp-servers-meta-google-tiktok-2026-playbook)
- Google's official Ads MCP launched read-only (28 Apr 2026). By Nov 2026 it had gained 4 limited write tools, but "still can't change budgets" — [PPC Land](https://ppc.land/google-ads-mcp-server-gains-4-write-tools-still-cant-change-budgets/); [ppc.io](https://ppc.io/blog/ads-mcp-google-vs-meta)

### Inferences
- At £1k/month, a $50–200/mo tool is **5–20% of media spend**. The freelancer's own time is the real cost, so a tool only pays for itself if it saves hours or prevents waste.
- **Best-value stack for Kept (inference):**
  1. Native tools (Google Ads Advisor, Meta Advantage+) plus Claude reading accounts through the official MCP servers. This is free, and it fits the "suggest, human approves" rule.
  2. Optionally, **Birch Pro** for hard spend-guard rules, such as "pause if spend > X with 0 leads".
  3. Or **Ryze**, if a single approval-based agent across Google and Meta is wanted.
- **Madgicx** only makes sense if Meta becomes the main channel.
- Fully autonomous "AI media buyers" (Albert, Ploy-style swarms) clash with the founder-review safety rails. They also need conversion volume a £1k account will not produce.
- A Meta Ads connector (`facebook_ads` tools) is already in this Claude environment. That makes the "Claude via MCP" option nearly free to try.

### Gaps
- No first-hand r/PPC threads were found on small-budget results for these tools. Search returned roundups and vendor blogs instead.
- No GBP price lists except Adzooma's. USD figures need converting at the current rate.
- UK-specific rules were not checked: for example, whether Meta's Special Ad Category for housing affects property-seller targeting in the UK, and how each tool handles it.

## 4. Reported failures and risks

### Takeaway
I found **no well-documented 2026 case of a third-party AI ad agent running up a budget**. The concrete incidents involve **the platforms' own automation**: Meta's overspend glitch and customer complaints about Meta's AI buying, and Google's AI Max pushing up CPCs. Trade commentary says the main risks are vague goals, no human checkpoint, and daily caps that allow fast burn. Specific risks for a tiny account are overage billing tiers, lock-in contracts, and the platforms' own automation running wild on low data.

### Cited Findings
- Meta's automated systems overspent "by tens of millions of dollars" on overpriced inventory one Sunday morning (date not confirmed as 2026) — [AdExchanger](https://www.adexchanger.com/online-advertising/this-is-what-caused-metas-overspending-glitch/)
- Customers say Meta's automated ad system "devours daily ad budgets", with claims of cost inflation up to 10x and revenue "nearly zero" — [eMarketer](https://www.emarketer.com/content/meta-faces-backlash-automated-ad-system-drains-budgets-with-little-payoff); [Pipedot](https://pipedot.org/6MEEZ)
- One year on, Google's AI Max has pushed up search budgets and CPCs ("CPC pain is real") — [Digiday](https://digiday.com/media-buying/cpc-pain-is-real-one-year-on-googles-ai-max-has-pushed-up-search-budgets-and-costs/)
- AI ad automation raises costs without meaningful engagement gains (industry KPIs) — [eMarketer](https://emarketer.com/content/industry-kpis--ai-ad-automation-raises-costs-without-meaningful-engagement-gains)
- Anecdotes with **unnamed sources**: one agent "burned through a six-figure monthly budget in four hours"; another burned a quarterly budget in eleven hours. Treat both as unverified — [Influencers Time](https://www.influencers-time.com/ai-ad-buying-failures-kill-switches-and-escalation-plans-tha/)
- Commentary names the failure modes: goal misspecification (e.g. "maximise reach" leading to junk inventory) and no mandatory human checkpoint before committing budget. Suggested safeguards are hourly spend ceilings and a risk budget the agent cannot raise — [Influencers Time](https://www.influencers-time.com/agentic-media-buying-compliance-who-owns-the-overspend/)
- Agencies are building audit tools to stop AI agents overcharging — [Digiday](https://digiday.com/media-buying/media-agencies-build-audit-tools-to-prevent-ai-agents-from-overcharging/)
- Write-capable MCPs (X: 10 of 23 tools write to live accounts; Meta: read/write) mean any connected AI can change live spend. Meta recommends starting read-only or with approval required — [PPC Land](https://ppc.land/x-ads-mcp-gives-grok-and-claude-code-23-tools-to-run-ad-campaigns/); [Meta developer blog](https://developers.facebook.com/blog/post/2026/07/16/meta-ads-mcp-server/)
- Billing risk: Birch charges overage when connected spend exceeds the plan tier — [Trustpilot](https://ca.trustpilot.com/review/revealbot.com). Madgicx's quarterly or annual commitments lock you in — [Rework](https://resources.rework.com/tools/advertising/best-madgicx-alternatives)

### Inferences
- **Safeguards for Kept, if any tool or agent gets write access:**
  - Account-level spend limits set in Google and Meta billing, which no tool can override.
  - Give AI tools read-only or approval-required access by default.
  - Use rule-based auto-pause on "spend with no leads".
  - All AI-generated ad copy goes through a human, under the public-promise, no-figures and voice rules.
- Low-budget accounts produce too few conversions for automated bidding and AI optimisers to learn from. This is general practitioner knowledge, not sourced in this research, so verify it. It strengthens the case for suggest-only tools at £1k/month.

### Gaps
- No verified, named incidents of Madgicx, Birch, Ryze, Optmyzr or Adzooma causing runaway spend or policy violations were found.
- Policy-violation risk from AI-generated ad copy, such as Meta or Google disapprovals or UK ASA issues, was not specifically researched.
