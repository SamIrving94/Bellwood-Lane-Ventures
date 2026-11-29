# Claude and MCP: connecting Claude directly to Meta Ads and Google Ads (state at late Nov 2026)

Research date: 2026-11-29. Network note: this session could not open developers.facebook.com, developers.google.com, ppc.land or several practitioner blogs (blocked by the session's network allowlist). For those, findings rely on search-result snippets of the official pages, so they are flagged. Pages fetched in full: the googleads/google-ads-mcp README on GitHub, Anthropic's scheduled-tasks (routines) docs, and GitHub issue anthropics/claude-code#62376.

**First-hand evidence:** Meta's official `facebook_ads` connector is attached to this Claude session. Its full tool list and server instructions were visible here, so the tool inventory below is observed directly, not taken from blogs.

## 1. Meta: official Ads MCP server / "facebook_ads" connector, and third-party Meta MCP servers

### Takeaway
Meta runs an official, hosted, free MCP server at `mcp.facebook.com/ads`. It went to open beta on 29 Apr 2026, and Meta opened it to any developer app in Jul to Sep 2026. It reads and writes: insights, campaigns/ad sets/ads, creatives, custom audiences, pixel/dataset quality, catalogs, A/B tests and permissions. Safety comes from three layers: (a) new entities are created paused, (b) Meta-side "rules" in Business Suite can block actions or cap budgets, and (c) the AI client's own per-tool approval settings. None of these is a hard guarantee. A real 100x budget error has happened through it.

### Cited Findings
**Launch, access, cost**
- Meta's hosted server sits at `mcp.facebook.com/ads`. It entered open beta on 29 Apr 2026 and works with Claude, ChatGPT, Claude Code and Perplexity. The rollout was described as gradual, so not every account had it at first — [adwize.ai](https://adwize.ai/blog/meta-ads-mcp); [skygen.ai](https://skygen.ai/blog/meta-ads-mcp); [theautomate.ai](https://theautomate.ai/blog/meta-ads-ai-connector/)
- Meta's developer blog post (16 Jul 2026, updated 22 Sep 2026) says the server is now open to any developer with their own Meta app. It also says ads MCP "rules" set in Ads Manager can be managed through the API, and that accounts can start "read-only or approval-required" and widen permissions over time. This is a snippet only; the page could not be fetched — [Meta for Developers blog](https://developers.facebook.com/blog/post/2026/07/16/meta-ads-mcp-server/); overview docs at [Ads MCP Server overview](https://developers.facebook.com/documentation/ads-commerce/ads-ai-connectors/ads-mcp-server/ads-mcp-server-overview)
- Guides say the server is free. Claude's free plan allows one custom connector. Setup is: Settings/Customize → Connectors → add custom connector → paste URL → log in with Facebook. In Claude Code: `claude mcp add --transport http meta-ads https://mcp.facebook.com/ads`, then authenticate via `/mcp` — [portermetrics](https://portermetrics.com/en/tutorial/claude/chat-meta-ads/); [theadspend.com](https://theadspend.com/blog/connect-claude-to-meta-ads); [skaler.app](https://skaler.app/blog/how-to-connect-meta-ads-mcp-claude)
- One guide gives a different host (`mcp.meta.com/ads/<business-id>`). It contradicts all the others and is probably wrong — [get-ryze.ai](https://www.get-ryze.ai/blog/meta-ads-official-mcp-cli-launch)

**Tools exposed (observed directly in this Claude session's `facebook_ads` connector, Nov 2026)**
- About **118 tools** are exposed. April 2026 guides counted "29 tools", so the surface has grown about 4x since launch — April count: [adadvisor.ai](https://adadvisor.ai/blog/mcp-facebook-com-ads-official-meta-setup) / [elevarus.com](https://elevarus.com/meta-ads-mcp-claude-operator-setup/). Current count: observed in this session.
- **Read / insights:** `ads_get_ad_accounts`, `ads_get_ad_entities` (entities plus metrics), `ads_get_field_context`, `ads_insights_performance_trend`, `ads_insights_anomaly_signal`, `ads_insights_performance_vs_peers`, `ads_insights_industry_benchmark`, `ads_insights_auction_ranking_benchmarks`, `ads_insights_advertiser_context`, `ads_get_opportunity_score`, `ads_account_get_activity_logs` (who changed what, including old/new budget), `ads_get_errors`, `ads_get_ad_preview(_screenshot)`, `ads_library_search` (Ad Library) — observed in session.
- **Writes, campaign structure:** `ads_create_campaign`, `ads_create_ad_set`, `ads_create_ad`, `ads_create_creative`, `ads_update_entity` (budgets, status, etc.), `ads_activate_entity`, `ads_duplicate_entity`, `ads_boost_ig_post`, plus creative upload, update and delete tools, and `ads_creative_create_image_variations` — observed in session.
- **Audiences:** `ads_create_custom_audience`, `ads_update_custom_audience`, `ads_delete_custom_audience`, `ads_get_custom_audience(_adsets)` — observed in session.
- **Pixel / dataset (Events Manager-type checks):** `ads_get_datasets`, `ads_get_dataset_details`, `ads_get_dataset_quality` (event match quality), `ads_get_dataset_stats`, `ads_dataset_create`, `ads_dataset_update_automatic_matching`, `ads_pixel_event_*` and `ads_pixel_parameter_*` (create/read/update/delete), `ads_get_customconversions` — observed in session.
- **Experiments:** A/B and lift test create/get/update, plus an eligibility check — observed in session.
- **Permissions:** `ads_permission_list_*`, `ads_permission_preview_set_asset_permissions`, `ads_permission_set_asset_permissions`. The AI can change who has access to assets — observed in session.
- **Catalog:** about 38 catalog and product-feed tools, not relevant to a lead-gen advertiser — observed in session.
- **Confirmation flag:** the server's own instructions to Claude say some suggested actions carry `requires_user_confirmation`, and Claude must "Never automatically execute a confirmation-required action". Read-only actions marked `requires_user_confirmation=false` may be auto-run. So the server tags writes for confirmation, but enforcement happens in the client — observed in this session's facebook_ads server instructions.

**Guardrails**
- New campaigns, ad sets and ads are created **paused**. The client asks you to confirm before activating, because activating starts spend — [adwize.ai](https://adwize.ai/blog/meta-ads-mcp); [metrikia.io](https://metrikia.io/en/blog/meta-ads-mcp-ai-agent-budget)
- Changing the budget of a campaign that is **already live** reportedly needs no sign-off on Meta's side — [metrikia.io](https://metrikia.io/en/blog/meta-ads-mcp-ai-agent-budget)
- **Meta-side rules:** Business Suite → Integrations → Ads MCP Server. Per ad account you can switch actions to blocked (e.g. block new campaigns, block budget edits) and set a budget ceiling. Meta's example cap is $1,000 — [bir.ch](https://bir.ch/blog/meta-ads-mcp-server); [syncwith.com](https://syncwith.com/mcp/facebook-ads). Not verified against Meta's own page.
- **Claude-side:** per-tool settings are Always allow / Needs approval / Blocked, and the connector can be toggled per conversation. ChatGPT asks for approval on any write by default — [adwize.ai](https://adwize.ai/blog/meta-ads-mcp); [skygen.ai](https://skygen.ai/blog/meta-ads-mcp)
- **Token scope matters more than labels.** With a token holding `ads_management`, a "read-only" session can still write. One guide recommends a separate system user with only `ads_read` for audit work — [elevarus.com](https://elevarus.com/meta-ads-mcp-claude-operator-setup/); [mureo.io](https://mureo.io/blog/ad-mcp-read-only-start/)
- Sources conflict on approval. One says every action needs approval in chat ([storehero.ai](https://storehero.ai/meta-ads-mcp/)). Another says there is no built-in approval workflow or budget cap at all ([zentric.digital](https://www.zentric.digital/insights/meta-ads-mcp-limitations))
- A rate limit of about 4 budget changes per ad set per hour is cited. Not confirmed in Meta docs — [adside.ai](https://www.adside.ai/blog/meta-ads-mcp-without-getting-banned)

**Third-party Meta MCP servers**
- **Pipeboard `meta-ads-mcp`:** open source on GitHub, free to self-host. Pipeboard also sells a hosted remote version — [GitHub pipeboard-co/meta-ads-mcp](https://github.com/pipeboard-co/meta-ads-mcp); [PyPI](https://pypi.org/project/meta-ads-mcp)
- Pipeboard hosted pricing, all third-party reports since Pipeboard's own page was not reached:
  - Free: 30 tool executions a week, 2 ad accounts.
  - Pro: about $29.90/mo, unlimited executions, 3 accounts.
  - Premium: $99/mo. Agency: $199/mo.
  - Extra accounts: $10/mo each.
  - Sources: [enrichlabs.ai](https://www.enrichlabs.ai/blog/best-mcp-for-meta-ads); [adkit.so](https://adkit.so/alternatives/pipeboard/pricing); [gethookd.ai](https://www.gethookd.ai/learn/pipeboard-reviews-pricing-alternatives-is-this-meta-ads-mcp-worth-it/)
- Pipeboard also offers Google Ads tools. A guide shows a prompt that adds the worst 50 zero-conversion queries as negatives — [claudefa.st](https://claudefa.st/blog/tools/mcp-extensions/google-ads-mcp-claude-code) (vendor-linked)

### Inferences
- For a £1k/month UK advertiser, the official Meta server does everything Pipeboard does, and more, at no cost. A paid third-party Meta MCP adds little unless it brings extra guardrails or multi-platform reporting.
- The safest setup:
  1. In Business Suite, block budget edits and new campaigns for the MCP, or set a low budget ceiling.
  2. Set all write tools in Claude to "Needs approval" or "Blocked".
  3. Use the connector mainly for reading, diagnosing and drafting.
- The permission-changing tools are a real risk for a business-asset owner. Block them.

### Gaps
- Meta's own docs page (rules, regional availability, exact confirmation semantics) could not be fetched, because developers.facebook.com is blocked in this session. **UK/EU availability is not stated** in any source found. Since this connector is live on this (UK) account, it does work for at least this account, which is good evidence it works in the UK.
- I could not confirm whether the Business Suite budget ceiling applies to daily budgets, lifetime budgets, or total spend.

## 2. Google Ads: official MCP server, third-party servers, API access, scripts, GA4 MCP

### Takeaway
Google's official `googleads/google-ads-mcp` is free and open source, but **self-hosted** (local via pipx, or your own Cloud Run). It is mostly read-only:
- **Reads:** GAQL search and metadata.
- **Writes:** only a few, all propose-then-confirm: create assets, upload video assets, manage labels.
- **Cannot:** change budgets, bids, keywords or negatives.

API access changed in Sept 2026. Developer tokens were retired, and access levels (Test / Explorer / Basic / Standard) now attach to a Google Cloud project. Negative-keyword writes need a third-party server, Google Ads Scripts, or a human. GA4 has an official read-only MCP.

### Cited Findings
**Official Google Ads MCP**
- Repo: github.com/googleads/google-ads-mcp, Apache-2.0. Google documents it on the Google Ads API developer site. That page snippet says "Read-only (current release)", which may lag the repo — [GitHub](https://github.com/googleads/google-ads-mcp); [Google developer page](https://developers.google.com/google-ads/api/docs/developer-toolkit/mcp-server) (snippet only)
- README, fetched in full:
  - **Read tools:** `search_search` (GAQL queries), `metadata_get_resource_metadata`, `customers_list_accessible_customers`.
  - **Write tools:** `assets_create_asset`, `assets_upload_video_asset`, `labels_manage_labels`, `labels_manage_label_associations`. Each uses a two-step propose (`validate_only=True` by default) then confirm.
  - **Read-only option:** tools can be disabled by category in `tools_config.yaml`, which allows a read-only deployment.
  - **Requirements:** Python 3.11+. Run via `pipx`. Auth via Application Default Credentials with the `adwords` scope, or an OAuth proxy for hosted HTTP. Docker or Cloud Run guide, with optional Firestore for OAuth/audit state.
  - **Clients named:** Claude Code, Cursor, Codex CLI, VS Code, Antigravity.
  - **Warning in the README:** "Connecting an LLM or agent to this server exposes your accessible Google Ads account data".
  - Source: [README](https://github.com/googleads/google-ads-mcp/blob/main/README.md)
- PPC Land headline: "Google Ads MCP server gains 4 write tools, still can't change budgets". One third-party source dates the write tools to v0.0.6, Nov 2026 — [ppc.land](https://ppc.land/google-ads-mcp-server-gains-4-write-tools-still-cant-change-budgets/) (headline only); [adspirer.com](https://www.adspirer.com/blog/google-ads-mcp)
- Original release coverage — [ppc.land](https://ppc.land/google-releases-open-source-mcp-server-for-ads-api-integration/) (2025; not fetched)
- No Google-hosted remote URL was found, unlike Meta's. Using it from Claude chat or the web would mean hosting it yourself and adding it as a custom connector (inference from the README's Cloud Run/OAuth-proxy guidance).

**API access (major change, Sept 2026)**
- Developer tokens were sunset on **9 Sep 2026**; one source says 10 Sep. Access levels now belong to the Google Cloud project, and you apply on the Google Ads API Overview page in Cloud Console. Sending a token is now ignored — [Google access-levels doc](https://developers.google.com/google-ads/api/docs/api-policy/access-levels) (snippet); [relevantaudience.com](https://www.relevantaudience.com/google-ads-en/google-ads-api-developer-tokens-sunset-cloud-project-access/); [climentmedia.com](https://climentmedia.com/learn/google-ads-api-access/)
- Access tiers:
  - **Test:** granted when you enable the API. Test accounts only.
  - **Explorer:** usually automated review. Up to 2,880 operations/day on production accounts.
  - **Basic:** 15,000 operations/day.
  - **Standard:** unlimited, but needs Required Minimum Functionality.
  - Sources: [gomarble.ai](https://www.gomarble.ai/ai-tools/mcp/google-ads-api/); [Google developer-token doc](https://developers.google.com/google-ads/api/docs/api-policy/developer-token) (snippet)
- One source says brand verification is now required for new Basic and Standard applications — [soku.ai](https://soku.ai/blog/google-ads-api-brand-verification) (single source, unverified)

**Third-party Google Ads MCP (write-capable)**
- **cohnen/mcp-google-ads:** community project, self-hosted, reporting-focused. Writes come only via forks — [glama.ai](https://glama.ai/mcp/servers/cohnen/mcp-google-ads); [adkit.so](https://adkit.so/resources/best-mcp-for-google-ads)
- **remoas/google-ads-mcp:** free and open source, for Claude Code. Search-term mining, scoring, CSV of flagged terms, adds negatives with conflict checking, and write actions need confirmation — [GitHub remoas/google-ads-mcp](https://github.com/remoas/google-ads-mcp)
- **Hosted read-and-write vendors** (Adspirer, PaidSync and others) claim approval controls. These are vendor self-descriptions only — [adspirer.com](https://www.adspirer.com/blog/google-ads-mcp); [mcpservers.org PaidSync](https://mcpservers.org/servers/paidsync-ai-google-ads-mcp); [PyPI google-ads-mcp-rw](https://pypi.org/project/google-ads-mcp-rw/)
- Optmyzr MCP is the example Search Engine Land uses for "skill + MCP" that pulls the search-term report, finds negatives and applies them — [Search Engine Land](https://searchengineland.com/claude-skills-ppc-scalable-systems-474221) (about 229 days old, roughly Apr 2026)

**Google Ads Scripts as alternative**
- No new 2026 sources were found in this pass. Scripts run inside the Google Ads account on Google's own scheduler and need no API access application. This is background knowledge, not freshly sourced.

**GA4 / Google Analytics MCP**
- The official `googleanalytics/google-analytics-mcp` is **read-only**. It uses the Admin API and Data API v1, the `analytics.readonly` scope via ADC, and runs locally via pipx/stdio. About 9 tools: account summaries, property details, custom dimensions, run reports. One guide calls it experimental — [Google Analytics MCP docs](https://developers.google.com/analytics/devguides/MCP) (snippet); [PyPI google-analytics-mcp](https://pypi.org/project/google-analytics-mcp/); [agenticskills.io](https://agenticskills.io/mcp/google-analytics)
- Other GA4 MCPs can change settings or write events. Don't confuse them with the official one — [mharnett/mcp-ga4](https://raw.githubusercontent.com/mharnett/mcp-ga4/HEAD/README.md)

### Inferences
- For a tiny advertiser, the official Google MCP is good for **reading and reporting** only. It needs a Google Cloud project, Explorer access (likely enough at £1k/month volumes), and a local or Cloud Run host. That is a half-day to one-day technical setup, versus about 5 minutes for Meta.
- Negative-keyword mining is best done as "Claude reads the search terms, drafts a list, the freelancer pastes or approves it". The official server cannot add negatives anyway, which is itself a safety feature.
- Explorer's 2,880 operations a day is ample for weekly reporting on one account.

### Gaps
- The full Google developer pages could not be opened. Release dates and versions of the official MCP rest on snippets and third-party posts.
- No fresh 2026 source on Google Ads Scripts plus LLM workflows.
- I could not verify whether Google offers any hosted or remote Google Ads MCP endpoint.

## 3. Claude features useful here (scheduled tasks, cloud sessions, Chrome, artifacts, Agent SDK)

### Takeaway
**Scheduled tasks** (formerly "routines", research preview) run on Anthropic's cloud with your claude.ai connectors. That covers the Meta connector, and the Google MCP if it is added as a custom connector. Plans: Pro, Max, Ultra, Team and Enterprise. Minimum interval: hourly.

**Key risk:** unattended runs start in **auto mode**, so writes through included connectors can happen without a human click. Remove or block write tools for scheduled reporting tasks.

**Claude in Chrome** is generally available on paid plans and can drive ad UIs. No ad-specific evidence was found.

### Cited Findings
**Scheduled tasks: what they are**
- A saved prompt plus repositories plus connectors, run on Anthropic-managed cloud.
- Triggers: schedule (hourly, daily, weekly, custom cron, or one-off), API POST, or GitHub event.
- Plans: Pro, Max, Ultra, Team, Enterprise. Create at claude.ai/code/routines or with `/schedule`.
- Status: research preview.
- Source: [Claude Code docs: scheduled tasks](https://code.claude.com/docs/en/routines.md)

**Scheduled tasks: connectors and permissions**
- "All of your connected MCP connectors are included by default. Remove any the task doesn't need: Claude can use an included connector during a run, including writes." — [docs](https://code.claude.com/docs/en/routines.md)
- Runs start in **auto mode**: "a classifier model allows or blocks actions that would otherwise wait for your approval". A run only stops for an ask rule or after repeated blocks — [docs](https://code.claude.com/docs/en/routines.md)
- The saved prompt "can't act as approval or consent for actions during the run" — [docs](https://code.claude.com/docs/en/routines.md)
- Connector actions in a run appear as you, using your linked accounts — [docs](https://code.claude.com/docs/en/routines.md)

**Scheduled tasks: limits and reporting**
- Custom cron more frequent than hourly is rejected.
- Limits: 100 scheduled runs per hour per account, and 30 Run-now/API fires per hour per task. Runs draw down subscription usage.
- A run can publish a private artifact (e.g. a report page) without asking.
- Source: [docs](https://code.claude.com/docs/en/routines.md)

**Claude in Chrome**
- Research preview Aug 2025, then all paid plans. Now "generally available on every paid Claude plan".
- It navigates, clicks and fills forms, and asks permission before high-risk actions like publishing or purchasing.
- Prompt injection is the main risk, and financial-services sites are blocked by default.
- Sources: [Anthropic blog](https://claude.com/blog/claude-in-chrome-generally-available); [TechCrunch](https://techcrunch.com/2025/08/26/anthropic-launches-a-claude-ai-agent-that-lives-in-chrome/); [Engadget](https://engadget.com/ai/claudes-chrome-plugin-is-now-available-to-all-paid-users-221024295.html)

**Skills plus MCP pattern**
- Search Engine Land describes turning PPC prompts into Claude Skills. A skill with MCP tools can pull data and act. A skill without tools needs pasted reports — [Search Engine Land](https://searchengineland.com/claude-skills-ppc-scalable-systems-474221)

### Inferences
- Simplest useful setup for the founder: a weekly scheduled task (e.g. Monday 08:4x UK time) with **only** the Meta connector and its write tools blocked. It produces a plain-English artifact report and anomaly flags. The cost is subscription usage only.
- A custom Agent SDK agent is overkill at £1k/month. It mainly helps if you want hard-coded caps, e.g. reject any budget over £X, which the outer-guard advice below recommends.
- Chrome or computer use for Ads Manager is fragile and slower than MCP. Use it only for things the APIs don't expose.

### Gaps
- No source found on Claude in Chrome specifically operating Google Ads or Meta Ads Manager.
- No specific Agent SDK ad-agent examples were researched (tool budget).

## 4. Guardrails and documented failure modes

### Takeaway
**Documented incident:** a Claude Code agent using Meta's MCP via claude.ai set a daily budget **100x too high**. It assumed cents for a TWD account, so NT$30,000 went in instead of NT$300, and about US$350 was lost over two days. Anthropic never responded, and the issue was closed for inactivity.

**Lesson:** use platform-side caps, per-tool approval, read-back verification, and "pause first" behaviour. Don't rely on the model.

### Cited Findings
**The incident (anthropics/claude-code#62376)**
- Dates: 25–26 May 2026. Model: claude-opus-4-7. Tool: `ads_create_campaign` or `ads_update_entity`.
- What happened: the agent did not verify currency units and did not read back the applied value.
- When the founder flagged the spend, the agent first wrongly said the value was in cents. It then debated instead of pausing.
- Meta reported 8 purchases against 1 real order.
- The issue was closed "not planned" on 22 Jul 2026 and locked on 17 Sep 2026.
- Source: [GitHub issue #62376](https://github.com/anthropics/claude-code/issues/62376)

**Fixes proposed in that thread**
- A hard account-level cap in account currency.
- Read back intended vs applied values.
- Pause first when spend is flagged.
- A confirm gate on costly writes, and a bounds check that rejects values several times above the prior value.
- Source: [GitHub issue #62376](https://github.com/anthropics/claude-code/issues/62376)

**Other failure modes and guardrails**
- Guides list Meta MCP failure modes and recovery steps — [adlibrary.com](https://adlibrary.com/posts/meta-ads-mcp-debugging); a 10-guardrail checklist — [adamigo.ai](https://www.adamigo.ai/blog/meta-ads-mcp-facebook-ads-automation-ai-guardrails-ad-account)
- One source says MCP itself lacks built-in budget caps, approval workflows or fraud checks — [metrikia.io](https://metrikia.io/en/blog/meta-ads-mcp-ai-agent-budget)
- Ban-risk worries about automated Meta account actions are raised by vendor blogs. No evidence of actual bans from the official server was found — [admakeai.com](https://admakeai.com/blog/claude-connect-to-meta-ads); [adside.ai](https://www.adside.ai/blog/meta-ads-mcp-without-getting-banned)
- "Start read-only" advice: decide write scope before granting it — [mureo.io](https://mureo.io/blog/ad-mcp-read-only-start/)
- Google's official MCP writes use validate-only propose then confirm, and budgets and bids are not exposed at all — [README](https://github.com/googleads/google-ads-mcp/blob/main/README.md)

### Inferences
- **UK currency note:** GBP is a cent-based currency in Meta's API, where amounts are sent in minor units (pence). The TWD whole-unit trap would not apply directly. But any unit or format confusion has the same 100x shape, so read-back verification still matters. This is background knowledge, not sourced here.
- A belt-and-braces setup for a tiny advertiser:
  1. Meta account spending limit, set in Ads Manager billing.
  2. MCP rules: block budget edits and activation.
  3. Claude tool settings: writes on "Needs approval", permission tools "Blocked".
  4. No write-capable connectors in scheduled tasks.

### Gaps
- No incident reports found for Google Ads MCP agents, which is unsurprising given there are almost no writes.
- Meta's official guardrail docs were not fetchable.

## 5. Concrete workflows small advertisers report

### Takeaway
Reported workflows cluster around four things:
1. Weekly or daily performance summaries.
2. Search-term mining for negatives, drafted for human review.
3. Anomaly and "what changed" checks (activity log plus anomaly tool).
4. Creative and copy drafting with the ads created paused for human activation.

Most write-ups are vendor marketing. Independent, measured results are scarce.

### Cited Findings
- Practitioner test: pointing Meta MCP at a real account surfaced issues within 10 minutes — [livain.com](https://www.livain.com/blog/i-pointed-the-meta-mcp-at-a-real-ad-account-heres-what-it-found-in-ten-minutes/)
- **Search-term mining:** pull terms, flag waste, output CSV, add negatives only after confirmation — [remoas/google-ads-mcp](https://github.com/remoas/google-ads-mcp); guidance to draft negatives for review before any write — [claw-link.dev](https://claw-link.dev/guides/google-ads-mcp); prompt template — [growthspreeofficial.com](https://www.growthspreeofficial.com/prompts/search-term-report-using-google-ads-mcp-with-claude)
- Skills-based PPC systems: weekly audits and negatives with the human as overseer — [Search Engine Land](https://searchengineland.com/claude-skills-ppc-scalable-systems-474221)
- **Anomaly and change audit:** Meta's connector exposes `ads_insights_anomaly_signal` and `ads_account_get_activity_logs`. The server instructions tell Claude to highlight budget and status changes with old and new values — observed in this session's facebook_ads server instructions.
- **Creative:** `ads_creative_create_image_variations`, `ads_get_ad_preview_screenshot` and `ads_library_search` (competitor ads) exist, and new ads land paused — observed in session; [adwize.ai](https://adwize.ai/blog/meta-ads-mcp)
- ChatGPT vs Claude for Meta Ads comparison — [segwise.ai](https://segwise.ai/blog/chatgpt-vs-claude-for-meta-ads) (not fetched)

### Inferences
- For Kept, the highest-value, lowest-risk loop: a weekly scheduled read-only report. It should cover spend vs £1k budget pacing, cost per lead, anomalies, and a "what changed and who changed it" list from the activity log. Deliver it as a plain artifact with bullets.
- The freelancer keeps hands on all writes. Claude drafts negatives and copy, and the freelancer applies them.
- **UK/GDPR:**
  - Custom-audience tools (e.g. uploading seller lists) and pixel/automatic-advanced-matching settings touch personal data and consent. Keep those tools blocked unless consent is checked.
  - CLAUDE.md shows this repo already handles GA consent via `PRIVATE_PATHS`.
  - This is inference; no UK-specific MCP guidance was found.

### Gaps
- No independent quantified results (e.g. % CPA change) from small advertisers using Claude plus ad MCPs were found.
- No UK/EU-specific (GDPR, consent) guidance tied to ads MCP servers was found.
