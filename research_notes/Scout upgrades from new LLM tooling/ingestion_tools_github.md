# Data acquisition and ingestion tooling for LLMs: open-source GitHub projects, state at 2 December 2026

**How to read these notes**

- **All checks made 2 Dec 2026.**
- **"GitHub page"** = I opened the repository page itself that day. Star counts, licences and README claims marked this way are first-hand.
- **"via search"** = the vendor site could not be opened from this session (network allow-list blocked `firecrawl.dev`, `browserbase.com`, `mistral.ai`, `openrouter.ai`, `jina.ai`, `trendshift.io`, `dev.to`, `feedbagel.com`, `mhclgdigital.blog.gov.uk`; the GitHub API was also blocked). Those figures come from search-result extracts of the linked page. **Treat every "via search" price as needing one manual check before budgeting.**
- GitHub pages did not render release tags or creation dates, so **latest-release versions and repo creation dates are mostly unverified** and are listed under Gaps.
- The stack being judged: TypeScript, Next.js 15 on Vercel serverless (300 s cap in this project), Neon + Prisma, Vercel AI SDK, OpenRouter as the only LLM vendor, two founders.

---

## 1. LLM-oriented crawlers and scrapers: current state, capabilities, TypeScript and serverless fit

### Takeaway
The category has consolidated around **Firecrawl** (214.9k stars, hosted API with a first-class Node SDK, now with scheduled `/monitor`) and **Crawl4AI** (88.4k stars, Python library that now also has a hosted cloud API); **Scrapling** (107.6k) is the year's breakout but is Python-only and built around stealth. For a TypeScript-on-Vercel shop the realistic options are a hosted HTTP API (Firecrawl, Crawl4AI Cloud, Jina Reader, Cloudflare `/crawl`) or a small TS library (`llm-scraper`, Crawlee) driving a remote browser; nothing Python-based runs inside a Vercel function.

### Cited Findings

**Comparison table (stars and licences first-hand from GitHub pages, 2 Dec 2026)**

| Project | Stars | Licence | Language | Hosting model | TS / serverless | Notes |
|:---|:---|:---|:---|:---|:---|:---|
| Firecrawl | 214.9k | AGPL-3.0 server; SDKs MIT | TS server | Hosted API + self-host (Docker: Redis, Postgres, browser service) | Node SDK; plain HTTPS, works from serverless | Search, Scrape, Interact, Crawl, Map, Batch, Agent, Monitor |
| Scrapling | 107.6k | BSD-3 | Python | Library + MCP server | No TS; needs Python runtime | Adaptive selectors, StealthyFetcher, Turnstile bypass |
| Crawl4AI | 88.4k | Apache-2.0 | Python | Library; self-host Docker; Crawl4AI Cloud | Cloud API callable over HTTP | v0.9.6 (20 Nov 2026); LLM extraction with any provider |
| ScrapeGraphAI | 33.0k | MIT | Python | Library + managed cloud API | `scrapegraph-js` JS/TS SDK | Graph/prompt-driven extraction |
| Crawlee | 26.6k | Apache-2.0 | TypeScript | Library (Node) | TS-native, but needs a long-lived process for queues/browsers | Proxy rotation, sessions, Playwright/Puppeteer |
| Jina Reader | 12.3k | Apache-2.0 | TS | Hosted (`r.jina.ai`) + stateless self-host | One GET request; trivially serverless | URL to Markdown; now part of Elastic |
| llm-scraper | 7.0k | MIT | TypeScript | Library | TS-native; needs a Playwright `page` (remote browser on Vercel) | Zod schema + AI SDK 6; code-generation mode |
| AnyCrawl | 3.6k | MIT | Node/TS | Self-host (Docker, Redis) + hosted API | TS, but self-host needs Redis + workers | SERP + scrape + crawl + JSON extraction |
| Spider | 2.9k | MIT | Rust | Library + Spider Cloud | HTTP API | PAYG; "Unlimited from $40 a month" |

- Firecrawl: 214.9k stars, 11.4k forks, AGPL-3.0 with MIT SDKs; SDKs for Python, Node.js, Go, Java, Rust, Ruby, .NET, PHP, Elixir; feature list is Search, Scrape, Interact, Crawl, Map, Batch Scrape, Agent, Monitor, plus "Alexandria" (a library of data providers, cloud only). Self-host is Docker Compose with Redis, PostgreSQL and a browser service; the README recommends "Firecrawl Local" as the easier way to run it yourself — [GitHub page](https://github.com/firecrawl/firecrawl)
- Firecrawl pricing (via search): Hobby $19/month (5,000 credits), Standard $99/month (100,000 credits); credits do not roll over. A third-party teardown lists Hobby at 3,000 credits, which conflicts with the official page — [Firecrawl pricing](https://www.firecrawl.dev/pricing); conflicting figure in [dev.to teardown](https://dev.to/beton/firecrawl-pricing-teardown-2026-2eh8)
- Crawl4AI: 88.4k stars, 9.2k forks, Apache-2.0, latest release v0.9.6 dated 20 Nov 2026. `LLMExtractionStrategy` takes a typed schema and "any LLM provider"; `AdaptiveCrawler` stops once it has enough information; `enable_stealth` and an undetected-browser adapter exist. **Crawl4AI Cloud** exposes `/scrape`, `/extract`, `/search`, `/serp`, `/answer`; "Free API key, 1,000 credits a month, no card", paid plans from $10 — [GitHub page](https://github.com/unclecode/crawl4ai)
- Crawl4AI was reported as GitHub-trending in Aug/Sep 2026, with one post claiming over 6,100 stars gained in a single month — [aitoolly report](https://aitoolly.com/ai-news/article/2026-09-01-crawl4ai-the-emerging-open-source-web-crawler-designed-specifically-for-large-language-model-integra)
- Scrapling: 107.6k stars, 11.3k forks, BSD-3-Clause, "a Python Web Scraping framework". Features: "Smart Element Tracking: Relocate elements after website changes using intelligent similarity algorithms"; `StealthyFetcher` with fingerprint spoofing that "can easily bypass all types of Cloudflare's Turnstile/Interstitial"; an MCP server and Agent Skill — [GitHub page](https://github.com/D4Vinci/Scrapling)
- ScrapeGraphAI: 33.0k stars, MIT, Python, with a Node SDK (`scrapegraph-js`) and a managed cloud API — [GitHub page](https://github.com/ScrapeGraphAI/Scrapegraph-ai)
- Crawlee: 26.6k stars, Apache-2.0, "Written in TypeScript with generics"; unified HTTP + headless-browser crawling, persistent URL queue, proxy rotation and session management, browser-like TLS fingerprints — [GitHub page](https://github.com/apify/crawlee)
- Jina Reader: 12.3k stars, Apache-2.0; README says "It is free, stable and scalable"; the open-source branch is stateless and omits the SaaS storage layer — [GitHub page](https://github.com/jina-ai/reader). Jina's own contact page refers to data terms "now that Jina is part of Elastic" — [Jina contact-sales](https://jina.ai/contact-sales) (via search). Rate limits reported as 20 requests/min with no key, 500 with a key, 5,000 premium — [Parallel comparison, 24 Nov 2026](https://parallel.ai/articles/jina-ai-reader-vs-parallel) (third-party, competitor)
- Spider: 2.9k stars, MIT, Rust; Spider Cloud is pay-as-you-go with "Unlimited from $40 a month" and a hosted MCP server — [GitHub page](https://github.com/spider-rs/spider)
- llm-scraper: 7.0k stars, MIT, "a TypeScript library", v2.0 supports Vercel AI SDK 6 and uses `Output.object` with a Zod or JSON schema. It runs on a Playwright `page` you supply. `scraper.generate(page, Output.object({ schema }))` **returns reusable Playwright extraction code** which you then run with `page.evaluate(code)` and validate with `schema.parse` — [GitHub page](https://github.com/mishushakov/llm-scraper)
- AnyCrawl: 3.6k stars, MIT, Node.js/TypeScript, Redis-backed; SERP, scrape (cheerio/playwright/puppeteer engines), crawl, batch, schema-driven JSON extraction; Docker self-host — [GitHub page](https://github.com/any4ai/AnyCrawl)
- Cloudflare added a `/crawl` endpoint to Browser Rendering (now "Browser Run") on 10 Mar 2026: async jobs, returns HTML, Markdown or JSON, accepts `jsonOptions` (prompt + response format). It **respects robots.txt and AI Crawl Control by default, cannot bypass Cloudflare bot detection or captchas, and self-identifies as a bot**. Free-plan limits: 5 crawl jobs/day, 100 pages per crawl — [Cloudflare changelog](https://developers.cloudflare.com/changelog/post/2026-03-10-br-crawl-endpoint), [crawl endpoint docs](https://developers.cloudflare.com/browser-run/quick-actions/crawl-endpoint/) (via search)
- Search APIs (via search, third-party comparisons): Tavily has 1,000 free credits/month then about $0.008/credit, and was acquired by Nebius in Feb 2026; Exa is about $7 per 1,000 searches; Exa's free allowance is reported inconsistently ($10/month credit vs 20,000 requests) — [costbench comparison](https://costbench.com/compare/exa-vs-tavily/), [you.com comparison](https://you.com/resources/tavily-vs-exa)
- Anti-bot success figures are all vendor-run and contradict each other: Firecrawl's own scrape-evals give Firecrawl 80.9 coverage vs Crawl4AI 58.0 — [firecrawl/scrape-evals](https://github.com/firecrawl/scrape-evals); a Spider-run benchmark gives Firecrawl about 88% and Crawl4AI about 72% on anti-bot sites — [Morph summary](https://www.morphllm.com/ai-web-scraping); a ZenRows test (Aug 2026) gives Jina 99.33% vs Firecrawl 66.67% on protected targets — [ZenRows](https://www.zenrows.com/blog/best-firecrawl-alternative-for-anti-bot-bypass); the most independent source (Proxyway, late 2025, reported second-hand) put Firecrawl at 33.69% on 15 protected sites — same ZenRows page

### Inferences
- **Best fit for this stack: Firecrawl hosted API**, called from the existing cron routes with its Node SDK. It covers JS rendering, schema-driven JSON extraction and scheduled change monitoring in one HTTPS call, so it fits the 300 s cap and adds no infrastructure. AGPL only matters if the server is self-hosted and modified; using the hosted API with the MIT SDK does not trigger it.
- **Cheapest fallback: Jina Reader** (one GET, free tier) for "give me this page as Markdown", then extract with the existing `@repo/ai` OpenRouter call. No schema extraction or monitoring of its own.
- **Crawl4AI Cloud** is the new option to watch: same capability class as Firecrawl, 1,000 free credits/month, but the hosted product is young and I found no production reports for it.
- **Scrapling, Crawl4AI (library), ScrapeGraphAI (library)** are Python. They need a second runtime, which fails the "low-maintenance, no Python cluster" test.
- **Crawlee** is TS-native but designed for long-lived crawler processes with a persistent queue; it is a poor match for Vercel functions unless run on Apify's platform.
- **`llm-scraper`'s code-generation mode is the interesting pattern for the auction-house scrapers**: have the model write the extraction code once per site, store it, run it deterministically, and regenerate only when validation fails. It needs a remote browser (see section 2).
- The Gazette, Companies House, HMLR and EPC all have APIs or feeds. None of the tools above improves on calling those APIs directly; the tools only earn their place on the sources with no API (planning portals, auction sites).

### Gaps
- **Firecrawl free tier size, per-feature credit multipliers (JSON mode, stealth proxy, agent)** not confirmed first-hand; `firecrawl.dev` was unreachable.
- **Latest release versions** for Firecrawl, Scrapling, Crawlee, ScrapeGraphAI: GitHub pages did not render the Releases panel.
- **No independent 2026 benchmark** tests Firecrawl, Crawl4AI and Jina together on protected sites. Every number found was run by a competitor.
- **Jina Reader pricing after the Elastic acquisition** could not be read from `jina.ai`; third-party sources disagree on free tokens (1M vs 10M).
- **Whether OpenRouter can be used as the LLM for Firecrawl's hosted extraction**: not applicable (Firecrawl runs its own models and charges credits), but not confirmed.

---

## 2. Browser agents: reliability, cost per task, and when they beat a deterministic scraper

### Takeaway
Browser agents are mature as libraries (Browser Use 122.5k, Chrome DevTools MCP 60.2k, agent-browser 55.0k, Playwright MCP 40.4k, Stagehand 26.2k, Skyvern 23.6k) but practitioner reports in 2026 still describe them as slower, costlier and prone to silent wrong answers compared with a scraper, so the pattern that people actually run is "agent discovers the path once, cache it, replay deterministically". **Stagehand** is the only major one that is TypeScript-first, MIT, has built-in action caching, and can take any Vercel AI SDK model, which makes it the natural fit here; it still needs a remote browser because Chrome cannot comfortably live in a Vercel function.

### Cited Findings

| Project | Stars | Licence | Language | Hosting | OpenRouter / AI SDK | Notes |
|:---|:---|:---|:---|:---|:---|:---|
| Browser Use | 122.5k | MIT | Python (README says "Python and TypeScript") | Library + Browser Use Cloud | Built-in OpenAI, Anthropic, Google, own model; any Pydantic AI model string; OpenAI client with custom `base_url` | Largest community; cloud billed per step |
| Chrome DevTools MCP | 60.2k | Apache-2.0 | TS/JS | MCP server (local process) | n/a (tool for coding agents) | Debugging/inspection, not a pipeline component |
| agent-browser (Vercel Labs) | 55.0k | Apache-2.0 | Rust CLI | CLI + daemon; documented for Vercel Sandbox | n/a (the calling agent supplies the model) | Accessibility-tree snapshots with element refs |
| Lightpanda | 42.8k | AGPL-3.0 | Zig | Headless browser binary, nightly builds | n/a | Not Chromium; CDP-compatible; vendor claims 9x faster, 16x less memory |
| Playwright MCP | 40.4k | Apache-2.0 | TS/JS | MCP server | n/a | Same category as Chrome DevTools MCP |
| page-agent (Alibaba) | 29.8k | MIT | JS/TS | In-page script; optional extension; MCP (beta) | Bring-your-own LLM | Runs inside the page being controlled, not a scraper |
| Stagehand (Browserbase) | 26.2k | MIT | TS (also Python, Go) | Library; runs local Chrome or Browserbase | Vercel AI SDK models; custom `baseURL` | `act` / `extract` / `observe`; action caching; self-heal |
| Skyvern | 23.6k | AGPL-3.0 | Python | Self-host or Skyvern Cloud | Not checked | Playwright-compatible SDK; workflows; anti-bot is cloud-only |
| Steel Browser | 8.0k | Apache-2.0 | TS | Self-host browser API or Steel Cloud | n/a | "Public beta"; sessions, proxies, stealth plugins |

- Browser Use: 122.5k stars, 13.7k forks, MIT; README pins `browser-use==1.0.11` as an example; providers are `ChatOpenAI`, `ChatAnthropic`, `ChatGoogle`, `ChatBrowserUse`, plus any Pydantic AI model string; local/other models go through `ChatOpenAI` with a custom `base_url`; OpenRouter is not named. README quotes cloud browsers at "$0.06 per browser-hour" with stealth, CAPTCHA solving and residential proxies — [GitHub page](https://github.com/browser-use/browser-use)
- Browser Use Cloud pricing (via search): $0.01 per started task plus a per-step charge; "Browser Use 2.0" model $0.006/step, "Browser Use LLM" $0.002/step; the pricing page separately lists browser time at $0.02 per browser-hour, which conflicts with the README's $0.06 — [Browser Use cloud pricing docs](https://docs.browser-use.com/cloud/pricing), [pricing page](https://browser-use.com/pricing.md)
- Stagehand: 26.2k stars, 1.8k forks, MIT, "a TypeScript, Python, and Go monorepo"; `act`, `extract`, `observe`; README says those methods "refresh how an action happens when the site changes underneath it"; local runs only need Chrome installed — [GitHub page](https://github.com/browserbase/stagehand)
- Stagehand caching (via search of the docs): set `cacheDir`; "The first time an action runs, it's cached. Subsequent runs reuse the cached action without LLM calls." Cached replays run deterministically and "If the recorded selector no longer resolves, Stagehand falls back to full inference." `selfHeal` defaults to true. Server-side caching "requires a Browserbase browser and a Browserbase API key" — [Stagehand caching docs](https://docs.stagehand.dev/v3/best-practices/caching), [deterministic agent docs](https://docs.stagehand.dev/v3/best-practices/deterministic-agent), [Browserbase blog on caching](https://browserbase.com/blog/stagehand-caching)
- Stagehand model support (via search): docs say any Vercel AI SDK model is supported; model config accepts `baseURL` and `apiKey` for OpenAI-compatible APIs; a v4 docs tree exists in which unsupported providers are handled by "bring your own LLM". A pull request reports the `baseURL` option being forwarded inconsistently in some versions. No source shows an OpenRouter example — [Stagehand model docs](https://docs.stagehand.dev/v3/configuration/models), [v4 model docs](https://docs.stagehand.dev/v4/configuration/models), [PR 1297](https://github.com/browserbase/stagehand/pull/1297)
- Browserbase pricing (via search): Free = 1 browser hour; Developer $20/month with 100 browser hours, then $0.12/hour, 25 concurrent browsers, proxies $12/GB after 1 GB; Startup $99/month with 500 hours, then $0.10/hour — [Browserbase plans docs](https://docs.browserbase.com/account/billing/plans), [pricing page](https://browserbase.com/pricing)
- Skyvern: 23.6k stars, AGPL-3.0; Playwright-compatible SDK with `act`, `extract`, `validate`, `prompt`; no-code workflow builder; the licence explicitly excludes "anti-bot measures available in our managed cloud offering" — [GitHub page](https://github.com/Skyvern-AI/skyvern). Skyvern moved from $0.05 per step to credit tiers — [Skyvern blog](https://www.skyvern.com/blog/launch-week-day-5-simpler-pricing-model/) (via search)
- agent-browser: 55.0k stars, 3.8k forks, Apache-2.0, "a native Rust CLI" with a background daemon; returns accessibility-tree snapshots with refs like `@e1`; supports CDP attachment and several cloud browser providers; README links docs for running in Vercel Sandbox — [GitHub page](https://github.com/vercel-labs/agent-browser). The Sandbox docs describe a Linux VM that spins up on demand, with "no binary size limits, no Chromium bundling complexity" — [agent-browser Vercel Sandbox skill](https://tessl.io/registry/skills/github/vercel-labs/agent-browser/vercel-sandbox) (via search)
- Playwright MCP: 40.4k stars, Apache-2.0 — [GitHub page](https://github.com/microsoft/playwright-mcp). Chrome DevTools MCP: 60.2k stars, Apache-2.0 — [GitHub page](https://github.com/ChromeDevTools/chrome-devtools-mcp)
- Lightpanda: 42.8k stars, AGPL-3.0, written in Zig, "Not a Chromium fork"; ships nightly builds only; vendor benchmark of 933 pages: 123 MB vs 2 GB peak memory and 5 s vs 46 s per 100 pages against headless Chrome; layout "still improving" — [GitHub page](https://github.com/lightpanda-io/browser)
- Steel Browser: 8.0k stars, Apache-2.0, "public beta" — [GitHub page](https://github.com/steel-dev/steel-browser). page-agent: 29.8k stars, MIT, "The GUI Agent Living in Your Webpage" — [GitHub page](https://github.com/alibaba/page-agent)
- Running Chrome inside a Vercel function (via search): `@sparticuz/chromium` recommends 1,600 MB or more of memory; the function bundle limit is 250 MB uncompressed; Vercel suggests `@sparticuz/chromium-min` with a self-hosted Chromium archive if you exceed it — [Vercel functions limitations](https://vercel.com/docs/functions/limitations)
- Cost per task (third-party estimates, not like-for-like): Stagehand about $0.002 to $0.02 per action depending on model and cache hit rate; Browser Use about $0.02 to $0.30 per task — [dev.to framework comparison](https://dev.to/stevengonsalvez/browser-tools-for-ai-agents-part-2-the-framework-wars-browser-use-stagehand-skyvern-4gn), [noqta.tn guide](https://noqta.tn/blog/ai-browser-agents-browser-use-stagehand-web-automation-2026) (via search)
- A practitioner comparison of a traditional scraper (Scrapling) against a browser agent (agent-browser) over 6 sources and 59 daily articles found the agent about 7.5x more expensive with a slightly lower success rate (95.0%), and recommended routing roughly 80% of sources (static) to the scraper and 20% (JS-heavy) to the browser — [dev.to, Scrapling vs Agent Browser](https://dev.to/kenxuho/scrapling-vs-agent-browser-a-quantitative-comparison-for-web-scraping-in-2026-3h2d) (via search; single author, small sample)
- Benchmarks: Browser Use reports 89.1% on WebVoyager; Skyvern 2.0's 64.4% is on a benchmark Skyvern co-authored; denominators differ between tools — [Skyvern Web Bench post](https://www.skyvern.com/blog/web-bench-a-new-way-to-compare-ai-browser-agents) (via search). Browser Use's own leaderboard counts model tokens only and excludes browser and runner costs — [Browser Use benchmarks](https://browser-use.com/benchmarks/agents) (via search)
- Computer-use models on Online-Mind2Web (300 tasks, 136 sites): the Princeton HAL leaderboard lists Claude Sonnet 4 at 40.00% for $1,577 total, GPT-4.1 at 36.33% for $237, Gemini 2.0 Flash at 29.00% for $8.83. These are 2025 models — [HAL Online Mind2Web](https://hal.cs.princeton.edu/online_mind2web) (via search)
- An April 2026 paper argues agent reliability "cannot be inferred from the ability to solve a task once" and must be measured across repeated runs — [arXiv 2604.17849](https://arxiv.org/pdf/2604.17849v1). A production-builder paper argues reliable browser agents need "better architectural decisions instead of better LLMs" — [arXiv 2511.19477](https://arxiv.org/html/2511.19477v1)
- Practitioner write-ups in 2026: browser agents are "expensive, slow, and will fail in ways that traditional automation never would"; a wrong model decision can "fail silently"; they should be a "tool of last resort" where an API exists — [pdpspectra](https://pdpspectra.com/blog/browser-using-agents-state-of-art), [tallyfy](https://tallyfy.com/browser-agents-fail-in-production/), [dev.to](https://dev.to/alexcloudstar/ai-browser-agents-in-2026-stagehand-vs-browser-use-vs-playwright-38ob) (via search)
- UK planning portals specifically: the government's digital-land project notes that scrapers for local-authority planning portals are "both fragile and costly to maintain" — [digital-land single register of planning](https://digital-land.github.io/project/single-register-of-planning/alpha); existing open-source per-vendor scrapers exist — [UKPlanning](https://github.com/aspeakman/UKPlanning), [uk_planning_scraper](https://github.com/adrianshort/uk_planning_scraper) (via search)

### Inferences
- **Dividing HAL totals by 300 tasks** gives roughly $5 per task (Sonnet 4), under $1 (GPT-4.1) and about $0.03 (Gemini 2.0 Flash). This is my arithmetic on 2025 models; it shows the spread, not a late-2026 price.
- **Planning portals are a "few templates, many hosts" problem.** Idox and Northgate sites share page structure across councils, so one deterministic scraper per vendor template covers most of them. An agent per council would pay the 7.5x cost for no benefit; the agent's place is the long tail of councils that fit no template, and discovering selectors once.
- **Auction sites are three stable targets.** A cached-action approach (Stagehand `cacheDir`, or `llm-scraper` generated code) turns "site redesigned, scraper broke" into "cache miss, one LLM run, carry on". That is the self-healing benefit without paying per run.
- **Stagehand + Browserbase Developer plan ($20/month, 100 browser hours)** is the lowest-maintenance way to get a real browser from a Vercel function: the function holds only a WebSocket to a remote browser. Stagehand's cache directory must live somewhere durable (Vercel functions have no persistent disk), so the cached actions would need storing in Postgres or Blob; I found no documented recipe for that.
- **OpenRouter with Stagehand is plausible but unproven.** The documented route is an AI SDK provider or an OpenAI-compatible `baseURL`; nobody documents OpenRouter itself, and one PR reports `baseURL` handling bugs. Budget a spike before committing.
- **Browser Use and Skyvern** are Python; self-hosting either is the kind of cluster this company wants to avoid. Their clouds are usable over HTTP but lock model choice to the vendor, which breaks the OpenRouter-only rule.
- **agent-browser, Playwright MCP and Chrome DevTools MCP** are tools for a coding agent at a desk, not pipeline components. They are useful for a human-plus-Claude session writing a new scraper, not for a cron.

### Gaps
- **No neutral late-2026 benchmark** of Stagehand vs Browser Use vs Skyvern on cost per completed task was found.
- **Late-2026 computer-use model results** (current Claude, Gemini, OpenAI) on Online-Mind2Web or similar were not found; the HAL figures retrieved are for 2025 models.
- **Measured savings from Stagehand caching** (percent cost or latency reduction) were not found in any source I could open.
- **Stagehand's current major version** (v3 vs v4) and whether `AISdkClient` is still the supported extension point: docs site unreachable.
- **A first-hand production report of an agent run across UK council planning portals** was not found. A post titled "Developer scrapes 241 UK council planning portals, collects 2.6 million planning decisions" exists at [feedbagel](https://feedbagel.com/post/developer-scrapes-241-uk-council-planning-portals-collects-26-million-planning-d) but could not be opened, so its method and costs are unknown.

---

## 3. Document parsing and OCR: best for scanned UK legal/probate PDFs and auction catalogues, versus a vision LLM

### Takeaway
On the OmniDocBench leaderboard (updated 26 Nov 2026) small specialised OCR models now score 94 to 97 and beat general vision LLMs (Gemini 3 Pro 92.91, GPT-5.2 86.59), but almost all of the leaders are self-hosted GPU models with no hosted API, so they are out of reach for this stack. The practical choice is between **Mistral OCR through OpenRouter's PDF plugin** (already inside the one-vendor rule, about $2 per 1,000 pages) and **sending the page to a vision LLM**, with the caveat that every model is weakest on old scans and that vision LLMs have been caught inventing plausible identifiers.

### Cited Findings

| Project | Stars | Licence | Type | Hosted API from TS? | Notes |
|:---|:---|:---|:---|:---|:---|
| PaddleOCR (+ PaddleOCR-VL-1.6) | 93.6k | Apache-2.0 | Python, 0.9B VLM | paddleocr.com APIs (pricing not shown) | 96.34 on OmniDocBench |
| MinerU | 84.6k | Custom ("based on Apache 2.0 with additional conditions") | Python, 4.x line | Opt-in remote API via `--remote`; mineru.net | MinerU2.5-Pro 95.75 |
| Docling (IBM) | 71.3k | MIT | Python | No hosted API; self-host `docling-serve` | Granite-Docling VLM option |
| Marker (Datalab) | 41.2k | Code Apache-2.0; weights restricted | Python | Datalab API | Last on OmniDocBench (78.44) |
| DeepSeek-OCR | 24.2k | MIT | Python | No | DeepSeek-OCR2 released 27 Jan 2026 |
| olmOCR (Allen AI) | 19.9k | Apache-2.0 | Python, GPU | No | Latest news item v0.4.0, Oct 2025 |
| Unstructured | 15.8k | Apache-2.0 | Python | Vendor platform (not checked) | ETL-style partitioning |
| Chandra (Datalab) | 12.8k | Code Apache-2.0; weights restricted | Python, GPU | Datalab API | Chandra 2 (Mar 2026) tops olmOCR-Bench |
| Zerox | 12.3k | MIT | Node/TS + Python | Library, calls a vision LLM | Needs graphicsmagick + ghostscript |
| dots.ocr / dots.mocr | 9.3k | MIT + separate licence agreement file | Python, 3B | No | Renamed dots.mocr 19 Mar 2026 |
| Mistral OCR | closed | n/a | Hosted API | Yes; also via OpenRouter PDF plugin | OCR 3 then OCR 4.1 |
| LlamaParse | closed | n/a | Hosted API | Yes (SDK not checked) | Credit-priced tiers |
| Reducto | closed | n/a | Hosted API | Yes (SDK not checked) | Vendor-run accuracy claims only |

- **OmniDocBench leaderboard, last updated 26 Nov 2026** (header reads v1.6_full): 1 Sangfor-OCR 97.12 (1.2B); 2 Youtu-Parsing-Omni 97.11; 3 OXR-1.0 97.03; 4 TeleOCR 96.91; 5 OvisOCR3 96.69; 6 OvisOCR2 96.47; 7 MiniCPM-OCR 1.0 96.44; 8 PaddleOCR-VL-1.6 96.34; 9 MinerU2.5-Pro 95.75; 10 GLM-OCR 95.22; 13 Unlimited-OCR 94.00. General VLMs: Gemini 3 Pro 92.91 (rank 21), Gemini 3 Flash 92.62 (22), Qwen3-VL-235B 89.78 (28), GPT-5.2 86.59 (32). Others: dots.ocr 90.77 (24), olmOCR 85.74 (35), **Mistral OCR 85.66 (36)**, Marker 78.44 (41, last). Chandra and Docling are not listed — [OmniDocBench GitHub page](https://github.com/opendatalab/OmniDocBench)
- A 2026 paper argues OmniDocBench is saturating, with top models above 90% and gaps of 1 to 2%, and reports a harder benchmark where the best model scores about 74% — [arXiv 2605.07492](https://arxiv.org/html/2605.07492) (via search)
- **olmOCR-Bench** (as published in the Chandra README; Datalab's own runs for its models): Datalab API 86.7; Chandra 2 85.8; dots.ocr 1.5 83.9; Chandra 1 83.1; olmOCR 2 82.4; Marker 1.10 76.5; DeepSeek OCR 75.4; Mistral OCR API 72.0; GPT-4o (anchored) 69.9; Gemini Flash 2 (anchored) 63.8. **The "Old scans" column is the lowest for every model: best is 54.6 (Datalab API), Chandra 2 51.1, olmOCR 47.7, Mistral OCR API 29.3** — [Chandra GitHub page](https://github.com/datalab-to/chandra)
- olmOCR's own table matches on the shared rows (olmOCR v0.4.0 82.4; PaddleOCR-VL 80.0; Mistral OCR API 72.0). Local inference needs a recent NVIDIA GPU with at least 12 GB — [olmOCR GitHub page](https://github.com/allenai/olmocr)
- Chandra: 12.8k stars; "Chandra 2 is here" (3/2026); weights are "free for research, personal use, and startups under $2M funding/revenue, cannot be used competitively with our API"; throughput 1.44 pages/s on an H100 — [Chandra GitHub page](https://github.com/datalab-to/chandra)
- Marker: 41.2k stars; weights free for startups under $5M funding/revenue; Datalab's hosted platform offers "about 5,000 free convert pages every month" with a work email — [Marker GitHub page](https://github.com/datalab-to/marker). Datalab API pricing reported as $4 per 1,000 pages on Fast and Balanced modes with a $25 monthly credit — [Datalab billing docs](https://documentation.datalab.to/platform/billing) (via search; the figure came through a proxy copy of the pricing page)
- Docling: 71.3k stars, MIT, Python 3.10+, "Extensive OCR support for scanned PDFs and images", Granite-Docling VLM option; no hosted API, only self-hosted `docling-serve` — [Docling GitHub page](https://github.com/docling-project/docling)
- MinerU: 84.6k stars; "MinerU Open Source License" based on Apache 2.0 with additional conditions; 4.x release line with tiers `flash`, `basic`, `standard`, `advanced`; remote parsing is opt-in via `--remote` — [MinerU GitHub page](https://github.com/opendatalab/MinerU)
- PaddleOCR: 93.6k stars, Apache-2.0; PaddleOCR 3.7.0 dated 11 Jun 2026; PaddleOCR-VL-1.6 (0.9B) "96.3% accuracy on OmniDocBench v1.6"; HPD-Parsing announced 22 Jul 2026; paddleocr.com offers APIs — [PaddleOCR GitHub page](https://github.com/PaddlePaddle/PaddleOCR)
- dots.ocr: 9.3k stars; repo now under `studio-dots-ai`; dots.ocr-1.5 renamed dots.mocr on 19 Mar 2026; authors' own Elo table puts Gemini 3 Pro above dots.mocr (average 1210.7 vs 1124.7) — [dots.ocr GitHub page](https://github.com/rednote-hilab/dots.ocr)
- DeepSeek-OCR: 24.2k stars, MIT; DeepSeek-OCR2 announced 27 Jan 2026 in a separate repo — [GitHub page](https://github.com/deepseek-ai/DeepSeek-OCR). Unstructured: 15.8k stars, Apache-2.0 — [GitHub page](https://github.com/Unstructured-IO/unstructured)
- Zerox: 12.3k stars, MIT, Node/TypeScript and Python SDKs; converts each page to an image and asks a vision model for Markdown; Node providers are OpenAI, Azure OpenAI, Bedrock, Gemini with no generic base-URL option; "uses graphicsmagick and ghostscript for the PDF => image processing step" — [Zerox GitHub page](https://github.com/getomni-ai/zerox)
- Mistral OCR pricing (via search): OCR 3 (released 18 Dec 2025) was $2 per 1,000 pages, $3 with annotations, and half price on the Batch API; Mistral's model card says OCR 3 has been replaced by **OCR 4.1**, and the current pricing page is reported as $4 per 1,000 pages for OCR 4.1 and $5 for Document AI. Sources conflict on the live figure — [Mistral OCR 3 model card](https://docs.mistral.ai/models/model-cards/ocr-3-25-12), [Mistral API pricing](https://mistral.ai/pricing/api/)
- **OpenRouter PDF handling** (via search): any model can take a PDF through the file-parser plugin; engines are `mistral-ocr` ("Best for scanned documents or PDFs with images", announced at $2 per 1,000 pages), `pdf-text` (free, text-only, no OCR), a free Cloudflare engine, and native file input where the model supports it — [OpenRouter PDF docs](https://openrouter.ai/docs/features/multimodal/pdfs), [OpenRouter announcement](https://openrouter.ai/blog/announcements/universal-pdf-support/)
- **OpenRouter's own OCR test** (8 scanned pages, 264 key values, catalogue as of 8 Oct 2026; via search): most accurate was Claude Opus 5.5 with 262 of 264 at $16.42 per 1,000 pages; "Mistral OCR was the best value: 258 of 264 for $2.02"; cheapest good result was `inclusionai/ling-3.0-flash-vl` with reasoning off, 254 of 264 at $0.04 per 1,000 pages. The post warns "Our eight pages aren't your documents" — [OpenRouter blog](https://openrouter.ai/blog/insights/best-ocr-model/). I could not open the post or verify those model names first-hand.
- Vision-LLM failure mode: one test found vision LLMs "invented Mat.No codes that look plausible but do not match the source" — [LinkedIn post, C. Schillmeier](https://cy.linkedin.com/in/christoph-schillmeier) (via search). A hybrid OCR-text-then-LLM pipeline was costed at about $0.002 per document against $0.009 to $0.023 for vision-only — [dev.to](https://dev.to/aiengine/extract-pdf-tables-in-2026-hybrid-ocr-llm-beats-gpt-4o-vision-1dgm) (via search)
- Gemini 3 Flash was measured at about $0.004 per page on a two-column maths PDF — [I. Rivin blog](https://igorrivin.github.io/blog/ocr-benchmark) (via search)
- LlamaParse (via search): $1.25 per 1,000 credits; parse tiers at 1, 3, 10 or 45 credits per page; free tier of 10K credits/month; LlamaIndex's own docs list different per-mode figures — [LlamaParse pricing docs](https://developers.llamaindex.ai/llamaparse/general/pricing/). Reducto claims its r-1 mini beats LlamaParse Agentic at $1 vs $12.50 per 1,000 pages; this is Reducto's own commissioned comparison — [Reducto comparison](https://reducto.ai/compare/reducto-vs-llamaparse)

### Inferences
- **The leaderboard winners are not options here.** Sangfor-OCR, OvisOCR, PaddleOCR-VL, MinerU2.5-Pro, Chandra, olmOCR and dots.ocr are all "run a GPU model in Python". A two-founder TypeScript shop on Vercel cannot adopt them without the cluster it wants to avoid.
- **Lowest-friction path: OpenRouter's file-parser plugin with the `mistral-ocr` engine**, then extract from the returned text with the existing `@repo/ai` call. It keeps one bill, needs no new vendor, and the OCR text gives something to quote back to the founder. Check the live per-page price first; it may have moved from $2 to about $4 with OCR 4.1.
- **Mistral OCR's weak spot is exactly this use case.** It scores 29.3 on olmOCR-Bench "old scans" and ranks 36th on OmniDocBench, yet did well (258/264) on OpenRouter's scanned-page test. Those three results measure different versions and different documents, so **the only reliable answer is a 20-document test on real probate PDFs**.
- **For born-digital PDFs (most auction catalogues), `pdf-text` is free** and OCR is unnecessary. OCR spend should be reserved for scans.
- **Sending the page image straight to a vision LLM** is competitive on accuracy (Gemini 3 Pro 92.91 on OmniDocBench) and simplest to build, but the identifier-invention failure matters for this company's "never fabricate identifiers" rule. Names, dates of death and addresses pulled from a scan should be checked against OCR text or shown with the source snippet.
- **Datalab's API (Chandra)** is the strongest hosted option on the hardest column (old scans 54.6) and has a free 5,000 pages/month, but it is a second vendor and a second bill.
- **Zerox** looks TS-friendly but needs graphicsmagick and ghostscript binaries and has no OpenRouter route, so it is a poor fit for a Vercel function.

### Gaps
- **No benchmark covers UK legal or probate documents.** Every figure above is on academic, English/Chinese mixed or small ad-hoc sets.
- **Live Mistral OCR price and current version** (OCR 3 vs 4.1) and **OpenRouter's current per-page rate** for `mistral-ocr`: both sites were unreachable; search extracts conflict.
- **Whether OpenRouter's `@openrouter/ai-sdk-provider` exposes the file-parser plugin and PDF file parts**: its README documents only image and video parts — [provider README](https://github.com/OpenRouterTeam/ai-sdk-provider). It may need a raw request body or provider options; untested.
- **TypeScript SDK availability and quality for LlamaParse, Reducto, Datalab and PaddleOCR's hosted API** were not checked.
- **Hosted availability of the top OmniDocBench models through OpenRouter** (for example PaddleOCR-VL or GLM-OCR as routable models) was not checked.
- **LlamaIndex "OCRia-1"** appeared only as a page banner ("Introducing OCRia-1: SOTA 4B Model for Document Parsing") on [llamaindex.ai](https://www.llamaindex.ai/compare/llamaparse-vs-reducto); no details verified.

---

## 4. Structured extraction libraries: reliability plus source grounding

### Takeaway
**LangExtract (Google, 39.4k stars) is the only mainstream library whose core feature is character-offset grounding**, but it is Python-only and its TypeScript ports are immature (the one I opened has 1 star and 1 commit). For this stack the reliable path is the Vercel AI SDK's `generateText` + `Output.object` with Zod through the OpenRouter provider, plus a small home-built "quote and locate" step to get the same grounding.

### Cited Findings

| Project | Stars | Licence | Language | OpenRouter route | Grounding |
|:---|:---|:---|:---|:---|:---|
| LangExtract (Google) | 39.4k | Apache-2.0 | Python | OpenAI-compatible `base_url` | Yes: `char_interval` per extraction |
| Vercel AI SDK | 28.3k | not shown on page | TypeScript | `@openrouter/ai-sdk-provider` | None built in |
| Outlines | 16.0k | Apache-2.0 | Python | n/a (constrained decoding for self-run models) | None |
| Instructor | 14.2k | MIT | Python (+ JS port) | OpenAI-compatible | None built in |
| BAML | 9.6k | Apache-2.0 | Own language; callable from TS, Py, Go, C#, Java | Not confirmed | None built in |
| instructor-js | 805 | not checked | TypeScript | Any OpenAI-compatible API | None built in |
| lightfeed/extractor | about 318 | Apache-2.0 | TypeScript | Not checked | Not checked |

- LangExtract: 39.4k stars, 2.8k forks, Apache-2.0, "A Python library", version 1.6.0 in the citation block. It "Maps every extraction to its exact location in the source text"; extractions that cannot be located get `char_interval = None` and can be filtered out. README states "This is not an officially supported Google product" — [GitHub page](https://github.com/google/langextract)
- LangExtract with an OpenAI-compatible endpoint: use `ModelConfig` with `provider="openai"` and put `base_url` and `api_key` in `provider_kwargs`; `provider` must be explicit for non-GPT model ids. Long documents are chunked, processed in parallel and run through multiple passes (`extraction_passes=3`, `max_workers=20`, `max_char_buffer=1000` in the example). `lx.visualize` writes an interactive HTML file for reviewing each extraction in its original context — [LangExtract README](https://raw.githubusercontent.com/google/langextract/main/README.md)
- TypeScript ports of LangExtract: `Divinci-AI/langextract-ts` has **1 star, 1 commit, no releases**, supports Gemini and Cloudflare Workers AI only, and implements `charInterval` with `startPos`/`endPos` and an `alignmentStatus` — [GitHub page](https://github.com/Divinci-AI/langextract-ts). An npm package `langextract` (v1.2.0 on one listing) describes itself as a TypeScript translation — [socket.dev listing](https://socket.dev/npm/package/langextract) (via search). The Elixir port's docs warn that its offsets are bytes, not characters — [hexdocs](https://lang-extract.hexdocs.pm/alignment.html) (via search)
- Vercel AI SDK: 28.3k stars; structured output is done with `generateText` plus `output: Output.object({ schema })`, and the README does not mention `generateObject`; requires Node.js 22+; defaults to the Vercel AI Gateway — [GitHub page](https://github.com/vercel/ai)
- OpenRouter AI SDK provider: 698 stars; current line supports `ai@^7.0.144`, Node 22+, ESM-only; AI SDK v6 pins provider 2.9.1, v5 pins 1.5.4. A **response-healing plugin** (`{ id: 'response-healing' }`) repairs malformed JSON (missing brackets, trailing commas, markdown wrappers) and "only works with non-streaming requests" — [GitHub page](https://github.com/OpenRouterTeam/ai-sdk-provider)
- OpenRouter structured outputs: supported on compatible models; set `require_parameters: true` in provider preferences so requests only route to endpoints that honour the schema — [OpenRouter structured outputs docs](https://openrouter.ai/docs/features/structured-outputs) (via search)
- Instructor: 14.2k stars, MIT; README mentions "Instructor 1.18 adds classification and scoring" — [GitHub page](https://github.com/567-labs/instructor). instructor-js: 805 stars, 226 commits, works with any OpenAI-compatible API, modes TOOLS, JSON, MD_JSON, JSON_SCHEMA — [GitHub page](https://github.com/567-labs/instructor-js)
- BAML: 9.6k stars, 528 forks, Apache-2.0, default branch `canary`; README says functions can be called from "TS, Py, Go, C#, Java, etc." and installs a CLI (`brew install baml`, `baml init`); the current README does not mention schema-aligned parsing or OpenRouter — [GitHub page](https://github.com/BoundaryML/baml), [README](https://raw.githubusercontent.com/BoundaryML/baml/canary/README.md)
- Outlines: 16.0k stars, Apache-2.0, Python — [GitHub page](https://github.com/dottxt-ai/outlines)
- lightfeed/extractor ("Robust LLM extractor for websites in TypeScript"): Show HN item 47526486; about 318 stars as of March 2026; Apache-2.0; described as handling the pipeline from raw HTML to validated structured data with JSON recovery — [lightfeed/extractor](https://github.com/lightfeed/extractor), [HN thread mirror](https://hn.svelte.dev/item/47526486) (via search; star count from aggregators)

### Inferences
- **The stack already has the right primitive.** AI SDK + Zod through OpenRouter, with `require_parameters: true` and the response-healing plugin, covers reliability without adding a library. Instructor-js, BAML and Outlines add little on top: Instructor-js duplicates what the AI SDK does, BAML adds a build step and its own language, Outlines only helps when you run the model yourself.
- **Grounding can be built in about a day without LangExtract.** Ask the model to return, for each field, the value plus a **verbatim quote** from the source; then find that quote in the source text in code (exact match, then whitespace-normalised match) and store start/end offsets. A field whose quote cannot be found is flagged, exactly as LangExtract's `char_interval = None`. This is my design suggestion drawn from how LangExtract describes its own behaviour, not a documented recipe.
- **That check directly serves this repo's "never fabricate identifiers" rule**: an extracted name, date or postcode that does not appear in the source text is rejected or held for review, and the dashboard can highlight the snippet the fact came from.
- **JavaScript offsets are UTF-16 code units.** The Elixir port's byte-vs-character warning is a reminder to pick one unit and store it with the text it indexes; mixing units breaks highlighting on any text with non-ASCII characters.
- **LangExtract itself would only be usable as a separate Python service**, which fails the maintenance test. It is worth copying its ideas (multi-pass for recall, few-shot examples, grounding filter) rather than its code.

### Gaps
- **No head-to-head reliability benchmark** of AI SDK vs Instructor vs BAML vs LangExtract on extraction accuracy was found.
- **BAML's current TypeScript and OpenRouter support** and whether it still ships schema-aligned parsing: not confirmable from the README; docs not opened.
- **How `Output.object` maps onto OpenRouter's JSON-schema response format** in the v7 provider is not documented on the provider page.
- **Maturity of the npm `langextract` package** (maintainer, last publish, offset unit) was not verified.
- **Whether any model on OpenRouter returns native citations/offsets** (for example a provider citations feature passed through) was not researched.

---

## 5. Change monitoring: "tell me when this page or list has new entries"

### Takeaway
Two credible options exist: **Firecrawl `/monitor`** (launched 26 May 2026; scheduled checks down to 5 minutes, signed webhooks, an AI "judge" that suppresses cosmetic changes, JSON-field diffs) and **changedetection.io** (36.2k stars, Apache-2.0, $8.99/month hosted, REST API, webhooks, optional LLM rules). Both push to a webhook, which suits a serverless stack because nothing has to stay running.

### Cited Findings
- Firecrawl change tracking: add `changeTracking` to `formats` (with `markdown`); works on `/scrape`, `/crawl`, `/batch/scrape`. `changeStatus` is `new`, `same`, `changed` or `removed`. Modes: `git-diff` (line-level, no extra credits) and `json` (per-field `previous`/`current` against a schema; **5 credits per page**). Snapshots are scoped to your team and matched on exact URL, format and optional `tag` — [Firecrawl docs source](https://raw.githubusercontent.com/firecrawl/firecrawl-docs/main/features/change-tracking.mdx)
- Firecrawl `/monitor`: 1 to 50 targets per monitor, of type `scrape` (named URLs), `crawl` (every page a crawl finds) or `search` (new web results for a query). Schedules are cron or plain text ("hourly", "daily at 9am"); **minimum interval 5 minutes**. An optional plain-language `goal` turns on an AI judge returning `meaningful`, `confidence`, `reason`. Webhook events `monitor.page` and `monitor.check.completed`; endpoint must return 2xx within 10 seconds; three retries at 1, 5 and 15 minutes. Email and (dashboard-only) Slack notifications. **Cost per check: 1 credit per URL, 1 credit per discovered page for crawls, 2 credits per 10 search results, plus 1 credit per changed page judged.** The create call returns `estimatedCreditsPerMonth` — [Firecrawl docs source](https://raw.githubusercontent.com/firecrawl/firecrawl-docs/main/features/monitoring.mdx)
- `/monitor` launch dated 26 May 2026; a "web-scale" search-monitor mode followed on 1 Jul 2026 — [Firecrawl changelog](https://www.firecrawl.dev/changelog/monitoring.md), [web-scale changelog](https://www.firecrawl.dev/changelog/web-monitoring-launch.md) (via search)
- changedetection.io: 36.2k stars, 2.3k forks, Apache-2.0; hosted subscription "$8.99/month"; browser steps (log in, click, fill forms); XPath 1 and 2, CSS selectors, JSONPath and jq filters; optional AI change rules and summaries via "any LLM (OpenAI, Gemini, Anthropic, Ollama and more)" through LiteLLM; notifications to Discord, email, Slack, Telegram, webhooks and more via apprise; "Full REST API"; MCP support — [GitHub page](https://github.com/dgtlmoon/changedetection.io)
- Cloudflare's `/crawl` and Jina Reader have no built-in change detection in the sources read — [Cloudflare crawl docs](https://developers.cloudflare.com/browser-run/quick-actions/crawl-endpoint/), [Jina Reader GitHub page](https://github.com/jina-ai/reader)

### Inferences
- **Credit maths for Firecrawl `/monitor` on Hobby (5,000 credits/month):** one URL checked hourly is about 720 credits/month before judging; daily is about 30. Three auction-house listing pages checked hourly would use about 2,200 credits; 300 planning portals checked daily would use about 9,000 and need the Standard plan. This is my arithmetic from the published per-check costs.
- **JSON-mode change tracking is the closest match to "new entries in a list"**: define the list as a schema field and diff `previous` vs `current`. At 5 credits per page it costs five times a plain check.
- **changedetection.io hosted at $8.99/month is the cheapest fixed-price route** and handles "page behind a search form" via browser steps, which matters for planning portals. Its LLM features go through LiteLLM, which can point at OpenRouter; that pairing is plausible but I did not see it documented.
- **A home-built alternative is small**: the existing cron scrapes the list, hashes each row, and inserts unseen hashes into Postgres. For API-backed sources (Gazette, Companies House streaming) that is already how change detection works; a monitoring product only earns its fee on HTML sources.
- Webhooks from either service would land on a new route in `apps/api`. They need signature verification, the same as the existing Calendly and Meta webhooks.

### Gaps
- **Plan limits for `/monitor`** (how many monitors per plan, whether 5-minute checks are available on Hobby) are not in the docs page read.
- **changedetection.io hosted plan limits** (number of watches, check frequency, proxy/browser minutes) were not checked.
- **Other 2026 entrants in change monitoring** were not surfaced by search; I found no new open-source competitor to changedetection.io.
- **Reliability reports** for Firecrawl `/monitor` in production (false positives from the judge, missed changes) were not found.

---

## 6. Genuinely new repositories (created or launched in 2026) that are trending

### Takeaway
The clearest new-in-2026 entrant is **Vercel Labs' agent-browser** (tracked from Jan 2026, 39.5k stars by late July, 55.0k now). Most other 2026 momentum is older projects surging (**Scrapling**, driven by the OpenClaw agent ecosystem) or new products inside established repos (Firecrawl `/monitor`, Crawl4AI Cloud, Chandra 2, a wave of sub-2B OCR models). Small new TypeScript libraries exist but have hundreds to low thousands of stars and no production reports.

### Cited Findings
- **agent-browser** (vercel-labs): Star History tracks it "since Jan 2026" and listed 39.5k stars on 29 Jul 2026 — [Star History](https://www.star-history.com/vercel-labs/agent-browser) (via search); it first reached #2 on GitHub Trending on 15 Mar 2026 — [Trendshift](https://trendshift.io/repositories/21845) (via search; which Trendshift entry this is was not confirmed); 55.0k stars on 2 Dec 2026 — [GitHub page](https://github.com/vercel-labs/agent-browser). A companion repo `vercel-labs/remote-agent-browser` (runs it in a Vercel Sandbox) had 155 stars — [GitHub](https://github.com/vercel-labs/remote-agent-browser) (via search)
- **Scrapling** (not new, but the year's biggest riser in this category): first reached #1 on GitHub Trending on 25 Feb 2026 — [Trendshift](https://trendshift.io/repositories/14244) (via search). A March 2026 QbitAI article says it became a "strongest plugin" for OpenClaw almost overnight and gained about 23,000 stars — [QbitAI](https://www.qbitai.com/2026/03/384786.html) (via search). It gained +8,372 stars in one week in early November 2026 — [shareuhack weekly trending](https://www.shareuhack.com/en/posts/github-trending-weekly-2026-11-07) (via search). 107.6k on 2 Dec 2026 — [GitHub page](https://github.com/D4Vinci/Scrapling)
- **Firecrawl** growth: a 2026 roundup listed it at 142k stars with Browser Use at 101,706 — [pasqualepillitteri.it roundup](https://pasqualepillitteri.it/en/news/6939/10-github-repos-scraping-internet-2026) (via search; roundup date not confirmed); 214.9k and 122.5k respectively on 2 Dec 2026 — [Firecrawl](https://github.com/firecrawl/firecrawl), [Browser Use](https://github.com/browser-use/browser-use)
- **New products inside existing repos in 2026**: Firecrawl `/monitor` (26 May 2026) and web-scale monitors (1 Jul 2026) — [Firecrawl changelog](https://www.firecrawl.dev/changelog/monitoring.md); Firecrawl Local and Alexandria — [Firecrawl README](https://github.com/firecrawl/firecrawl); Cloudflare `/crawl` (10 Mar 2026) — [Cloudflare changelog](https://developers.cloudflare.com/changelog/post/2026-03-10-br-crawl-endpoint); Crawl4AI Cloud — [Crawl4AI README](https://github.com/unclecode/crawl4ai); Chandra 2 (March 2026) — [Chandra README](https://github.com/datalab-to/chandra); DeepSeek-OCR2 (27 Jan 2026) — [DeepSeek-OCR README](https://github.com/deepseek-ai/DeepSeek-OCR); dots.mocr rename (19 Mar 2026) — [dots.ocr README](https://github.com/rednote-hilab/dots.ocr); MinerU2.5-Pro paper (arXiv 2604.04771) and MinerU 4.x — [MinerU README](https://github.com/opendatalab/MinerU); PaddleOCR 3.7.0 (11 Jun 2026) and HPD-Parsing (22 Jul 2026) — [PaddleOCR README](https://github.com/PaddlePaddle/PaddleOCR); Mistral OCR 4.1 replacing OCR 3 — [Mistral model card](https://docs.mistral.ai/models/model-cards/ocr-3-25-12) (via search)
- **New 2026 OCR models on the OmniDocBench leaderboard**: Sangfor-OCR (added 26 Nov 2026), OXR-1.0, TeleOCR, OvisOCR3, OvisOCR2, MiniCPM-OCR 1.0, GLM-OCR, Unlimited-OCR — [OmniDocBench GitHub page](https://github.com/opendatalab/OmniDocBench); OvisOCR2 technical report — [arXiv 2607.13639](https://arxiv.org/pdf/2607.13639); a survey "OCR in the Foundation Model Era" — [arXiv 2611.04874](https://arxiv.org/pdf/2611.04874) (via search)
- **Smaller TypeScript entrants** (via search unless marked): AnyCrawl, 3.6k stars, MIT, covered by AlphaSignal in June 2026 — [GitHub page](https://github.com/any4ai/AnyCrawl), [AlphaSignal](https://alphasignal.ai/news/anycrawl-gives-ai-agents-live-web-access-without-breaking-on-modern-sites.md); lightfeed/extractor, about 318 stars, Show HN — [GitHub](https://github.com/lightfeed/extractor); TheCrawler, AGPL-3.0, adaptive Cheerio-to-Playwright fetch with CLI, npm, REST and MCP — [ecosyste.ms listing](https://awesome.ecosyste.ms/projects/github.com%2Fmanchittlab%2FTheCrawler); Veil, a TypeScript MCP-native stealth browser, Show HN dated 9 Jun 2026 — [dev.to feed](https://dev.to/feed/natalie_chen); Linkloom, a TS/Bun URL-to-Markdown toolkit — [dev.to](https://dev.to/boris9027/linkloom-aiwebreader-7gl)
- **page-agent** (Alibaba): 29.8k stars, MIT, in-page GUI agent — [GitHub page](https://github.com/alibaba/page-agent)
- Weekly GitHub-trending write-ups in November 2026 describe the theme as agents moving "into workspaces, browsers, and security checks" — [shareuhack, 11 Nov 2026](https://www.shareuhack.com/en/posts/github-trending-weekly-2026-11-11) (via search)

### Inferences
- **Hype vs production evidence.** Real usage evidence exists for Firecrawl (paid product, wide SDK coverage), Crawl4AI, Browser Use, Stagehand, changedetection.io, Docling, MinerU, PaddleOCR and Datalab (README claims 1B+ pages in a day at peak). I found **no production reports** for agent-browser as a pipeline component, AnyCrawl, lightfeed/extractor, TheCrawler, Veil, Linkloom, Crawl4AI Cloud or Lightpanda.
- **Scrapling's star count reflects the agent-skill ecosystem, not a better scraper for this company.** Its growth came from being bundled as a stealth/anti-bot plugin for a personal-agent framework. It is Python and stealth-first, which is the wrong shape here on both counts.
- **agent-browser's growth reflects coding-agent use** (a CLI an agent drives from a shell). Its Vercel Sandbox route is real but means paying for a VM per run; for a scheduled scrape it adds cost and moving parts over a remote browser plus Stagehand.
- **The OCR leaderboard churn is mostly Chinese-lab model releases** competing on one benchmark that a 2026 paper calls saturated. None ships a hosted API a TypeScript app can call today (not verified per model), so the churn does not change the recommendation in section 3.
- **Star counts in this space are inflated relative to usage in 2026.** Firecrawl roughly +50% and Scrapling several-fold within a year tracks the agent-tooling wave. Stars are a weak proxy; licence, hosting model and a documented TS path matter more for this decision.

### Gaps
- **Repository creation dates** could not be read (GitHub API blocked; repo pages did not show them). The only dated evidence is Star History's "since Jan 2026" for agent-browser. Creation dates for page-agent, AnyCrawl, lightfeed/extractor, TheCrawler, Veil and Lightpanda are unverified; Lightpanda and Scrapling are known to pre-date 2026.
- **github.com/trending, trendshift.io, ossinsight.io and star-history.com could not be opened**, so there is no first-hand monthly trending list for July to December 2026. Growth figures above are from secondary write-ups.
- **Hacker News threads** could not be opened directly; Show HN evidence is from mirrors and search extracts.
- **Month-by-month star growth for July to December 2026** is not available for any repo; only the point-in-time counts on 2 Dec 2026 are first-hand.

---

## 7. Legal and ethical notes where a tool's design bears on them (UK)

### Takeaway
The design split that matters is **polite-by-default tools** (Cloudflare `/crawl` respects robots.txt, identifies itself as a bot and will not bypass bot protection) versus **stealth-by-design tools** (Scrapling, Crawl4AI's stealth mode, Browser Use Cloud and Skyvern Cloud with CAPTCHA solving and residential proxies). For a UK company handling notices about deceased estates and their living executors, the ICO's stated position is that scraping personal data is "invisible processing" that rests on legitimate interests and fails the necessity test if the purpose can be met another way, which favours official APIs and feeds wherever they exist.

### Cited Findings
- ICO position (from its generative-AI consultation response): legitimate interests is the only available lawful basis for web-scraped personal data in that context; scraping is "invisible processing" where people are unaware their data is processed; if an organisation "can reasonably achieve their purpose without the high-risk, invisible processing involved in web scraping, then they wouldn't pass the necessity part of the legitimate interest test" — [ICO, lawful basis for web scraping](https://ico.org.uk/about-the-ico/what-we-do/our-work-on-artificial-intelligence/response-to-the-consultation-series-on-generative-ai/the-lawful-basis-for-web-scraping-to-train-generative-ai-models/) (via search). No new 2026 ICO scraping guidance was found.
- The EDPB published draft guidelines on web scraping in July 2026, open for consultation until 30 Oct 2026 (EU, not UK) — [EDPB draft guidelines](https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_2020603_webscraping_v1_en_0.pdf) (via search)
- The Planning Portal's terms contain a section headed "No text or data mining, or web scraping" — [Planning Portal terms](https://www.planningportal.co.uk/terms) (via search; heading seen, full clause not read)
- UK database right protects a database's contents from unauthorised extraction or re-utilisation, and "Protection of a dataset is contextual in every case" — [CopyrightUser, data scraping and data mining](https://www.copyrightuser.org/?p=6134) (via search)
- planning.data.gov.uk is the government's open planning-data platform — [planning.data.gov.uk about](https://planning.data.gov.uk/about); the digital-land project is working towards a single register of planning applications and calls portal scrapers "fragile and costly to maintain" — [digital-land project page](https://digital-land.github.io/project/single-register-of-planning/alpha) (via search). An MHCLG blog post "Extract: unlocking England's planning data" is dated 15 Apr 2026 — [MHCLG Digital blog](https://mhclgdigital.blog.gov.uk/2026/04/15/extract-unlocking-englands-planning-data/) (title only; page could not be opened)
- Cloudflare `/crawl` "respects robots.txt and AI Crawl Control by default", "cannot bypass Cloudflare bot detection or captchas, and self-identifies as a bot" — [Cloudflare crawl endpoint docs](https://developers.cloudflare.com/browser-run/quick-actions/crawl-endpoint/) (via search)
- Scrapling's `StealthyFetcher` does fingerprint spoofing and "can easily bypass all types of Cloudflare's Turnstile/Interstitial with automation" — [Scrapling GitHub page](https://github.com/D4Vinci/Scrapling)
- Crawl4AI has an `enable_stealth` option and an undetected-browser adapter "for sites that detect automation" — [Crawl4AI GitHub page](https://github.com/unclecode/crawl4ai)
- Browser Use Cloud browsers come "with stealth, CAPTCHA solving, and residential proxies" — [Browser Use GitHub page](https://github.com/browser-use/browser-use). Skyvern Cloud bundles anti-bot detection, a proxy network and CAPTCHA solvers, and the open-source licence excludes those measures — [Skyvern GitHub page](https://github.com/Skyvern-AI/skyvern)
- Commercial scrapers of Idox planning portals on Apify claim legality because the data is public under the Open Government Licence; these are vendor marketing claims, not legal opinions — [Apify actor example](https://apify.com/memo23/uk-planning-applications-scraper.md) (via search)

### Inferences
- **Stealth features are a design signal, not a neutral capability.** A tool whose selling point is defeating Turnstile or CAPTCHAs is built to get past a site's stated wish not to be automated. Using one on a council or auction site weakens any later argument that access was within the site's terms, and it sits badly with the ICO's necessity test. **A tool that identifies itself and stops when blocked is the defensible default.**
- **Notices about the dead still carry living people's data.** Deceased-estate and probate records name executors, administrators and often family addresses. UK GDPR applies to those people, so a documented legitimate-interests assessment is needed whichever tool collects the data. This is a reasoned reading of the ICO position above, not legal advice.
- **Official routes exist for most of the scout's sources** (Gazette API/feeds, Companies House API and streaming, HMLR, EPC register, planning.data.gov.uk). Under the ICO's necessity framing, where an official feed gives the same data, scraping the HTML is harder to justify as well as harder to maintain.
- **Auction houses publish lots to be found**, but their catalogues are databases with terms of use. Low-frequency, identified, cached fetches of public listing pages are the low-risk shape; high-frequency or stealth crawling is not.
- **Change monitoring reduces load and risk**: checking one listing page daily and fetching only new entries is far lighter than re-crawling, which is both more polite and cheaper.
- None of this is legal advice; a short review by a UK data-protection solicitor is the right check before any new source goes live.

### Gaps
- **No 2026 ICO guidance specific to commercial lead-generation scraping** was found; the cited position comes from the generative-AI consultation series.
- **The terms of use of individual sources** (The Gazette, each auction house, Idox-hosted council portals) were not read in this research.
- **What planning.data.gov.uk actually covers in late 2026** (how many authorities, whether live applications are included, licence wording) was not verified; the site and the MHCLG post could not be opened.
- **Whether the Data (Use and Access) Act changed the ICO's scraping position** was not confirmed.
- **Firecrawl's robots.txt behaviour and stealth-proxy defaults** were not verified first-hand.
