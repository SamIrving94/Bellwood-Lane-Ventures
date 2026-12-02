# LLM releases and API capabilities as of 2 December 2026 (for an OpenRouter-only lead-discovery and scoring pipeline)

> **Read this first: how far to trust these notes.** In this session every direct page fetch was blocked (openrouter.ai, vercel.com, simonwillison.net and others are outside the session's network allowlist; both `curl` and the fetch tool were refused). Everything below therefore comes from **web-search result summaries of the linked pages**, not from pages I read in full, and I could not pull OpenRouter's `/api/v1/models` catalogue. Model ids are taken from OpenRouter URLs that appeared in search results. **Prices are as reported in those summaries; several conflict between sources and each conflict is flagged in place.** Before any price or id goes into code or a founder decision, check it against the live OpenRouter model page or `GET /api/v1/models`. Nothing here is recalled from training memory except where marked "background".

## Which frontier and mid-tier models were released or updated in the second half of 2026 (ids, prices, context, strengths)?

### Takeaway
All three big labs shipped a new generation between June and November 2026, and the cheap tier fell to about $0.10 in / $0.50 out per million tokens with 1M context and native JSON-schema output (Claude Haiku 5.5, GPT-6 Luna, Meta Muse Ember). Frontier models sit at $8/$40 (Claude Fable 5.2, GPT-6.2 Astra) with a strong mid-tier at $2/$10 (GPT-6.2 Sol, Claude Sonnet 5.5, Gemini 4 Argon) and $1.50/$7.50 (Gemini 4 Hydrogen).

### Cited Findings

**Anthropic**
- Claude Fable 5.2 and Claude Mythos 5.2 were released on 9 November 2026; Anthropic cites gains in coding, reasoning and vision, and Fable 5.2 succeeds Fable 5.1. Mythos 5.2 is the same model with looser safeguards and is restricted to verified organisations — [Anthropic launch post](https://www.anthropic.com/news/claude-fable-and-mythos-5-2)
- OpenRouter id `anthropic/claude-fable-5.2` (dated `anthropic/claude-fable-5.2-20261109`), 1,000,000-token context, up to 128,000 output tokens, $8 in / $40 out per million — [OpenRouter model page](https://openrouter.ai/models/anthropic/claude-fable-5.2-20261109); one tracker gives 7 November as the date — [LLM Reference](https://www.llmreference.com/model/claude-fable-5-2/openrouter)
- A batch variant `anthropic/claude-fable-5.2:batch` exists; reported at $4/$20 by [computeprices](https://computeprices.com/providers/openrouter/models/claude-fable-5-2); one OpenRouter listing shows the batch entry at $8/$40 — [OpenRouter batch page](https://openrouter.ai/models/anthropic/claude-fable-5.2:batch) (conflict, unresolved)
- Fable 5.2 providers on OpenRouter: Google Vertex, Amazon Bedrock (BYOK-only for now), Azure and Anthropic — [OpenRouter providers page](https://openrouter.ai/anthropic/claude-fable-5.2/providers)
- Anthropic reportedly still advises starting with Opus 5.5 and moving up to Fable only when the task needs it — [Incrypted coverage](https://incrypted.com/en/claude-fable-5-2-whats-new-in-anthropics-flagship/)
- Claude Opus 5.5: released 22 September 2026, OpenRouter id `anthropic/claude-opus-5.5` (dated `-20260921`), $4 in / $20 out, 1M context, cache read $0.20/M — [OpenRouter model page](https://openrouter.ai/models/anthropic/claude-opus-5.5); [The New Stack](https://thenewstack.io/claude-opus-5-5-release/)
- Claude Opus 5: `anthropic/claude-opus-5` (dated `-20260723`), $5/$25, cache read $0.50, cache write $6.25, 1M context, 128k output, accepts text, images and PDFs — [OpenRouter model page](https://openrouter.ai/models/anthropic/claude-opus-5); [pi.dev listing](https://pi.dev/models/openrouter/anthropic-claude-opus-5)
- Claude Sonnet 5.5: `anthropic/claude-sonnet-5.5` (dated `-20260928`), $2 in / $10 out, cache read $0.20, cache write $2.50 — [OpenRouter model page](https://openrouter.ai/models/anthropic/claude-sonnet-5.5); a different listing showed $5/$25 for the same name, likely a mislabelled page — [OpenRouter Anthropic listing](https://openrouter.ai/~anthropic)
- Claude Sonnet 5: listed 30 June 2026, 1M context, $2/$10, batch $1/$5 — [OpenRouter Anthropic listing](https://openrouter.ai/~anthropic)
- Claude Haiku 5.5: released 7 October 2026, `anthropic/claude-haiku-5.5` (dated `-20261007`), 1M context, 128k output, supports tool calling and JSON-schema structured outputs, five providers — [OpenRouter model page](https://openrouter.ai/anthropic/claude-haiku-5.5)
- Haiku 5.5 price is tiered by prompt length: $0.10 in / $0.50 out up to 100K prompt tokens (down from $1/$5 on Haiku 4.5), then $0.50 / $2.50 above 100K; cache reads $0.01/M below the threshold — [Let's Data Science](https://letsdatascience.com/blog/claude-haiku-5-5-cut-prices-90-prompts-over-100k-pay-5x); [TechEnclave](https://techenclave.com/news/items/claude-haiku-5-5-launches-with-0-10-input-pricing-for-shorter-prompts)
- EU-routed Haiku 5.5 on Google Vertex was listed at $0.11 / $0.55 — [OpenRouter (Japanese page)](https://openrouter.ai/ja/anthropic/claude-haiku-5.5)
- A rolling alias `~anthropic/claude-opus-latest` always points to the newest Opus — [OpenRouter](https://openrouter.ai/models/~anthropic/claude-opus-latest)

**OpenAI**
- GPT-6 Astra (frontier) launched early September 2026 (OpenRouter dated id `openai/gpt-6-astra-20260903`): $10/$50, 1,050,000 context, 128,000 max output — [OpenAI model docs](https://developers.openai.com/api/docs/models/gpt-6-astra.md); [OpenRouter](https://openrouter.ai/openai/gpt-6-astra-20260903)
- GPT-6 Sol and GPT-6 Luna launched 22 September 2026: Sol $2/$10, Luna $0.10/$0.50, both about 50% below their GPT-5.6 counterparts — [VentureBeat](https://venturebeat.com/ai/openai-releases-gpt-6-sol-and-luna-models-slashing-api-costs-50-or-more)
- GPT-6 Luna on OpenRouter: `openai/gpt-6-luna` (dated `-20260922`), about 1.1M context, described as the fast, cost-efficient GPT-6 model. Search summary of the OpenRouter page reported $0.05/$0.25 — [OpenRouter](https://openrouter.ai/openai/gpt-6-luna); a third-party calculator and OpenAI's launch price say $0.10/$0.50 — [Maxim calculator](https://www.getmaxim.ai/bifrost/llm-cost-calculator/provider/openrouter/model/gpt-6-luna.md) (conflict; treat $0.10/$0.50 as the safer assumption)
- GPT-6.2 Astra and GPT-6.2 Sol launched 17 November 2026. Astra $8/$40 (20% below GPT-6 Astra), cached input $0.40; Sol keeps $2/$10, cached $0.10. Requests over 272,000 input tokens cost more; batch is 50% — [MarkTechPost](https://www.marktechpost.com/2026/11/17/openai-gpt-6-2-astra-sol-release/); [Silicon Report](https://www.siliconreport.com/openai-releases-gpt-6-2-astra-and-sol-cutting-astra-api-rates-20)
- OpenRouter ids `openai/gpt-6.2-astra` (dated `-20261117`) and `openai/gpt-6.2-sol`; Astra listed at $8/$40 with $0.40 cache read — [OpenRouter Astra](https://openrouter.ai/openai/gpt-6.2-astra); the Sol page also showed $4/$20 and a $6/$30 "Ultrafast" endpoint, so which rate is the default was unclear from the summary — [OpenRouter Sol](https://openrouter.ai/openai/gpt-6.2-sol)
- Independent reads on GPT-6.2: Artificial Analysis placed it #2 on its Intelligence Index; Vals AI ranked Astra and Sol #7 and #9, 1.6 points apart, with Sol under a third of the cost per task — [llm-stats write-up](https://llm-stats.com/blog/research/gpt-6-2-astra-sol-launch)
- I found no "GPT-6 mini/nano"; Luna is the cheap tier. Older cheap OpenAI models still listed: GPT-5 nano $0.05/$0.40, GPT-4.1 nano $0.10/$0.40 (background) — [OpenRouter GPT-5 nano](https://openrouter.ai/openai/gpt-5-nano); [OpenRouter GPT-4.1 nano](https://openrouter.ai/openai/gpt-4.1-nano-2025-04-14)

**Google**
- Gemini 4 Argon (flagship reasoning): `google/gemini-4-argon` (dated `-20261013`), 1,048,576 context shared by input, thinking and output, 65,536 max output, $2/$10, cache read $0.10 — [OpenRouter](https://openrouter.ai/models/google/gemini-4-argon); [pricepertoken](https://pricepertoken.com/pricing-page/model/google-gemini-4-argon). One tracker dates the launch 30 September 2026 — [NHIMG tracker](https://nhimg.org/llm-release-tracker)
- Early coverage said Argon's $2/$10 was introductory and would rise to $4/$20 — [Apidog](https://apidog.com/blog/what-is-gemini-4-argon/) (current OpenRouter-based listings still showed $2/$10; unresolved)
- Gemini 4 Carbon (frontier) arrived 10 November 2026 — [NHIMG tracker](https://nhimg.org/llm-release-tracker). Secondary reports say Google priced it $2/$10 through 30 November then $4/$20 from 1 December 2026 — [braindetox summary](https://braindetox.kr/en/posts/gemini_4_hydrogen_antigravity_orchestrator.html). I did not find its OpenRouter page or id.
- Gemini 4 Hydrogen ("high-efficiency workhorse"): released 12 November 2026, `google/gemini-4-hydrogen` (dated `-20261112`), $1.50/$7.50, batch $0.75/$3.75, cached input $0.075 — [OpenRouter](https://openrouter.ai/models/google/gemini-4-hydrogen-20261112); [computeprices](https://computeprices.com/providers/openrouter/models/gemini-4-hydrogen)
- Gemini 3.5 Flash Lite: `google/gemini-3.5-flash-lite` (dated `-20260721`), $0.30/$2.50, batch $0.15/$1.25, cache read $0.03, 1,048,576 context; EU-routed Vertex $0.33/$2.75. Gemini 3.5 Flash: $1.50/$9 — [OpenRouter compare page](https://openrouter.ai/compare/google/gemini-3.5-flash-lite/google/gemini-3.5-flash); [OpenRouter (Japanese page)](https://openrouter.ai/ja/google/gemini-3.5-flash-lite)
- Background: Gemini 3.1 Flash Lite dated 7 May 2026 — [OpenRouter](https://openrouter.ai/models/google/gemini-3.1-flash-lite-20260507)

**Meta**
- Muse Ember: released 9 November 2026, `meta/muse-ember` (dated `-20261109`), $0.10/$0.50, cache read $0.004, about 1M context, accepts text, images, video, audio and PDFs; hosted by Meta and Google Vertex — [OpenRouter](https://openrouter.ai/models/meta/muse-ember-20261109); [OpenRouter API tab](https://openrouter.ai/meta/muse-ember/api)
- Artificial Analysis (9 November 2026): Muse Ember is the cheapest model scoring 36 on its index, matching Claude Haiku 5.5 (max) at about a third of the cost per task — [Artificial Analysis](https://artificialanalysis.ai/)

**xAI**
- Grok 4.7: released 21 September 2026, `x-ai/grok-4.7`. Price reports differ: $2/$6 with $4/$12 above 200K prompt tokens, or $1.60/$4.80 on OpenRouter's xAI endpoint — [cellcog](https://cellcog.ai/blog/grok-4-7-release-date/); [The Frontier Wire](https://thefrontierwire.com/articles/openrouter-models-compared/)

**Mistral**
- Mistral Large 4: `mistralai/mistral-large-4-0` (dated `-20261006`), $0.68/$2.09, 524,288 context — [OpenRouter](https://openrouter.ai/models/mistralai/mistral-large-4-0). A tracker lists it generally available with open weights on 5 November 2026 — [NHIMG tracker](https://nhimg.org/llm-release-tracker)
- Background: Mistral Small 4 is `mistralai/mistral-small-2603`, $0.15/$0.60, cache read $0.015, 262,144 context, with a `:batch` variant — [OpenRouter](https://openrouter.ai/models/mistralai/mistral-small-2603)

**Chinese labs**
- DeepSeek: `deepseek/deepseek-v4-pro` at $1.32/$3.96 peak and $0.66/$1.98 off-peak on DeepSeek's own endpoint, 384K context; V4.1 Flash at $0.30/$1.20, with cheapest endpoints near $0.05 input — [benchlm OpenRouter table](https://benchlm.ai/hosts/openrouter); [TeamDay top models](https://www.teamday.ai/blog/top-ai-models-openrouter-2026)
- Z.ai: GLM 5.3 at $1.40/$4.40 on Z.ai's own endpoint, while OpenRouter's headline price is $0.07/$1.40 because it routes to a cheaper host; `z-ai/glm-5.3-prime` reported at both $2.80/$8.80 and $1.68/$5.28 — [The Frontier Wire](https://thefrontierwire.com/articles/openrouter-models-compared/); [benchlm](https://benchlm.ai/hosts/openrouter)
- Qwen: Qwen3.8 Max at $2/$6 with 1M context; `qwen/qwen3.8-max` redirects to the 0902 snapshot — [TeamDay top models](https://www.teamday.ai/blog/top-ai-models-openrouter-2026); [GitHub issue](https://github.com/burin-labs/harn/issues/9023)
- Moonshot: `moonshotai/kimi-k3` at $3/$15 on Moonshot's own endpoint with 1M context; a quoted $0.239/$11.94 comes from a 4-bit quantised third-party host — [The Frontier Wire](https://thefrontierwire.com/articles/openrouter-models-compared/)
- MiniMax M3: reported at about $0.098/$1.21 by one source and $0.30/$1.20 by another; prices rise above 512k context — [benchlm](https://benchlm.ai/hosts/openrouter); [TeamDay top models](https://www.teamday.ai/blog/top-ai-models-openrouter-2026)
- Tencent: Hy4 (4 November) and Hy4 flash (16 November) appear in OpenRouter-based listings — [PromptZone tracker](https://www.promptzone.com/ai-model-releases.md)

**Usage signal**
- OpenRouter served about 429 to 435 models from 56 labs in late November 2026 — [benchlm](https://benchlm.ai/hosts/openrouter)
- OpenRouter's trailing-30-day token ranking was led by DeepSeek V4.1 Flash 1017 (about 201T tokens), then DeepSeek V4.1 Flash, GLM 5.3 Flash and GPT-6 Luna; DeepSeek took 31.8% of requests in the week of 2 November 2026. Rankings measure usage, not quality — [OpenRouter rankings](https://openrouter.ai/rankings?view=model)

### Inferences
- For a pipeline at hundreds to low thousands of leads a month, model spend is close to a rounding error at the cheap tier. A 3,000-token notice plus 500 tokens of JSON on a $0.10/$0.50 model costs roughly $0.0006 a lead. The decision is about accuracy and reliability, not unit price.
- A natural three-tier routing falls out: **extract/classify** on Haiku 5.5, GPT-6 Luna or Muse Ember; **score and write the rationale** on Sonnet 5.5, GPT-6.2 Sol or Gemini 4 Hydrogen; **escalate hard or high-value cases** to Opus 5.5 or Fable 5.2.
- Headline OpenRouter prices for Chinese open-weight models often reflect a cheaper or quantised third-party host, not the lab's own endpoint. Pin the provider if quality matters.
- Haiku 5.5's 100K-token price cliff means whole-document prompts should be kept under 100K tokens or sent to a flat-priced model.

### Gaps
- I could not confirm an OpenRouter id or OpenRouter price for Gemini 4 Carbon.
- GPT-6 Luna's OpenRouter price ($0.05/$0.25 vs $0.10/$0.50) and GPT-6.2 Sol's default endpoint price ($2/$10 vs $4/$20) are unresolved.
- Whether Gemini 4 Argon moved to $4/$20 on 1 December 2026 is unconfirmed.
- No reliable release dates found for DeepSeek V4 Pro, Qwen3.8 Max, Kimi K3, GLM 5.3 or MiniMax M3; ids for MiniMax M3 and Tencent Hy4 not verified.
- Claude Fable 5 and 5.1 release dates were not confirmed (an OpenRouter slug `claude-5-fable-20260609` suggests 9 June 2026).
- Simon Willison's release notes could not be opened; only a search summary mentioning his GPT-6.2 post was seen.

## Which are the best cheap/fast models for high-volume structured extraction and classification, and what do independent benchmarks say?

### Takeaway
The strongest cheap candidates are Claude Haiku 5.5, GPT-6 Luna and Meta Muse Ember, all at or near $0.10/$0.50 with 1M context; Gemini 3.5 Flash Lite ($0.30/$2.50) and open-weight options (Gemma 4, Qwen3.6, gpt-oss-20b) are cheaper or comparable but need provider pinning. No independent 2026 benchmark I found ranks these specific models on JSON-schema extraction, so the choice needs a small in-house test set.

### Cited Findings
- Claude Haiku 5.5 supports tool calling and JSON-schema structured outputs, 1M context, 128k output — [OpenRouter](https://openrouter.ai/anthropic/claude-haiku-5.5)
- Coverage framed Haiku 5.5 as matching GPT-6 Luna's price — [Implicator](https://www.implicator.ai/claude-haiku-5-5-matches-gpt-6-luna-pricing/)
- Muse Ember scores 36 on the Artificial Analysis Intelligence Index, level with Haiku 5.5 (max), at about a third of the cost per task — [Artificial Analysis](https://artificialanalysis.ai/)
- Artificial Analysis moved to Intelligence Index v5 on 27 October 2026; v4.x and v5 scores are not comparable — [Artificial Analysis](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5)
- Leader reports conflict across dates and index versions: Claude Opus 5.5 first with 58 as of 17 October — [Developers Digest](https://www.developersdigest.tech/benchmarks/artificial-analysis); Gemini 4 Carbon first with 59 after v5 — [Livedoor report](https://news.livedoor.com/article/detail/32684059/)
- LMArena (now arena.ai) text leaderboard: Gemini 4 Carbon (High) was top on 18 and 22 November 2026 snapshots — [arena.ai text leaderboard](https://arena.ai/leaderboard/text)
- Cheapest paid OpenRouter endpoint (checked 4 November 2026): `openai/gpt-oss-20b` on PrimeIntellect at $0.008/$0.032, which also supports structured outputs; the cheapest *reliable* structured-output endpoint was $0.0283/$0.208. For 14 models the cheapest provider did not list structured outputs although another provider did — [TeamDay cheapest models](https://www.teamday.ai/blog/cheapest-openrouter-models-2026)
- Cheapest image-input model in the same guide: Qwen3.6 35B A3B at $0.01/$0.092 — [TeamDay cheapest models](https://www.teamday.ai/blog/cheapest-openrouter-models-2026)
- Academic structured-output benchmarks exist but do not cover the late-2026 models: JSONSchemaBench (10K real schemas, tests constrained-decoding engines) — [arXiv 2501.10868](https://arxiv.org/html/2501.10868v3); LLMStructBench (February 2026, extraction to valid JSON, reports validity vs value correctness) — [arXiv 2602.14743](https://arxiv.org/html/2602.14743v1)
- A practitioner test found Claude Sonnet 4.6 and Opus 4.7 gave strict-conforming output 100% of the time on 7 of 8 schemas, and warned that a valid schema does not guarantee correct values (background, older models) — [DEV Community](https://dev.to/david_moores_cbc0233b7447/benchmarking-llm-structured-outputs-1ijc)

### Inferences
- Schema validity is close to solved on first-party endpoints with strict JSON schema; the real risk is **wrong values in valid JSON** (a mis-read date of death, the wrong charge holder). That argues for a held-out set of real Gazette notices, charges and planning descriptions with hand-checked answers, scored on field accuracy.
- Because cheapest-provider routing can silently drop structured-output support, extraction calls should require the parameter and pin or order providers.

### Gaps
- No independent head-to-head of Haiku 5.5, GPT-6 Luna, Muse Ember and Gemini 3.5 Flash Lite on extraction or JSON-schema adherence was found.
- Speed (tokens per second, time to first token) for these models was not retrieved.
- The Artificial Analysis leader as of 2 December 2026 is not established; sources conflict.

## What is the state of structured outputs, strict JSON schema and tool calling reliability on OpenRouter (response healing, provider routing, fallbacks, variants, ZDR, EU/UK residency)?

### Takeaway
OpenRouter supports `json_schema` structured outputs only on models and providers that implement them, offers an opt-in Response Healing plugin for malformed JSON, and gives fine routing control (`provider.only/order`, `:exacto`, `:nitro`, `:floor`, model fallbacks, ZDR). EU in-region processing exists but is gated to Business and Enterprise plans; I found no UK-specific residency option.

### Cited Findings
- Structured outputs work only on models that support them; the docs suggest filtering routing to endpoints that do. Streaming is supported — [OpenRouter structured outputs docs](https://openrouter.ai/docs/guides/features/structured-outputs)
- Response Healing is an opt-in plugin for `json_schema` requests that repairs malformed JSON before it reaches the app; launched December 2025 (background), billed as cutting JSON defects by 80%+ — [OpenRouter announcement](https://openrouter.ai/blog/announcements/response-healing-reduce-json-defects-by-80percent/)
- The `provider` object controls routing: `order` / `only` for provider choice, `data_collection` to block providers that store or train on data, and `zdr` to restrict to Zero Data Retention endpoints — [OpenRouter provider routing docs](https://openrouter.ai/docs/guides/routing/provider-routing)
- ZDR can be enforced globally, per model group, per guardrail or per request; OpenRouter itself does not retain prompts unless prompt logging is switched on. ZDR covers provider inference only, not logs, tools or plugins — [OpenRouter ZDR docs](https://openrouter.ai/docs/features/zdr); [OpenRouter ZDR explainer](https://openrouter.ai/blog/insights/zero-data-retention/)
- With ZDR enforced, Web Search and Web Fetch reject the Firecrawl engine — [OpenRouter server tools docs](https://openrouter.ai/docs/guides/features/server-tools)
- EU in-region routing is available on Business and Enterprise plans through `eu.openrouter.ai`; other accounts can only restrict to EU-headquartered providers and deny data collection, and should verify data-centre location with the provider — [OpenRouter data residency post](https://openrouter.ai/blog/insights/ai-data-residency/); [OpenRouter sovereign AI docs](https://openrouter.ai/docs/guides/features/sovereign-ai.md)
- Some models have EU-routed endpoints with a small premium, e.g. Haiku 5.5 via Vertex EU at $0.11/$0.55 and Gemini 3.5 Flash Lite at $0.33/$2.75 — [OpenRouter Haiku 5.5 (JA)](https://openrouter.ai/ja/anthropic/claude-haiku-5.5); [OpenRouter Flash Lite (JA)](https://openrouter.ai/ja/google/gemini-3.5-flash-lite)
- Variant suffixes: `:nitro` sorts by throughput and admits priority-tier endpoints; `:floor` sorts by price and admits flex-tier endpoints; `:exacto` prefers providers with stronger tool-calling quality signals; `:free` uses free endpoints under account-wide rate limits. Suffixes combine; the last sorting variant wins — [OpenRouter model variants docs](https://openrouter.ai/docs/guides/routing/model-variants)
- Two reliability layers: provider failover within a model is on by default; model fallbacks are opt-in via a `models` array, tried in order when providers are down, rate-limited or refuse — [OpenRouter model fallbacks docs](https://openrouter.ai/docs/guides/routing/model-fallbacks); [OpenRouter reliability post](https://openrouter.ai/blog/insights/reliability-failover/)
- OpenRouter publishes a Data Processing Agreement — [OpenRouter DPA](https://openrouter.ai/data-processing-agreement)

### Inferences
- For lead data that includes names of the deceased, executors and addresses, a sensible default is `provider.zdr: true` plus `data_collection: 'deny'` on every scout call. That also rules out the cheapest hosts for some open-weight models, which changes the real price.
- `:floor` trades reliability for price and can route to a host without structured-output support; it suits bulk, retry-safe classification only. `:exacto` is the better fit for tool-calling steps.
- Response Healing fixes syntax, not facts. It should sit behind Zod validation (already the repo convention), not replace it.

### Gaps
- No UK-region routing option was found; whether any provider on OpenRouter processes in the UK is unknown.
- Exact plan gating for EU routing (Business vs Enterprise only) differed between summaries.
- No per-provider tool-calling success statistics were retrieved.
- Whether Response Healing now works on streaming requests is unclear (summaries conflicted).

## Which cost levers are available through OpenRouter (caching, batch, reasoning effort, fallbacks, auto-routing, BYOK), and which are direct-only?

### Takeaway
Through OpenRouter today: provider prompt caching, a Batch API at roughly half price, OpenRouter's own free response cache, reasoning-effort control, price-sorted routing, model fallbacks, an auto-router and BYOK. I found no cost lever that is clearly direct-only, but batch is text-only and asynchronous, which matters under a 300-second function cap.

### Cited Findings
- Prompt caching has two modes: automatic provider-managed caching, and explicit Anthropic-style `cache_control` breakpoints. Anthropic and Alibaba must be enabled per message; Anthropic cache writes use a 5-minute TTL with up to four breakpoints — [OpenRouter prompt caching docs](https://openrouter.ai/docs/guides/features/prompt-caching)
- Top-level (automatic) `cache_control` works only when routed to Anthropic directly; Bedrock and Vertex need per-block breakpoints. The Responses API supports only the top-level form — [OpenRouter prompt caching docs](https://openrouter.ai/docs/guides/features/prompt-caching)
- Cache reads cost about 0.1x to 0.5x of input price and writes from free to 2x, depending on provider (third-party analysis, 8 October 2026) — [TrueFoundry](https://www.truefoundry.com/blog/openrouter-prompt-caching-when-it-saves-money-and-when-it-quietly-costs-more)
- On GPT-5.6 and later, caching can be turned off per request to avoid a cache-write charge on one-off prompts — [OpenRouter prompt caching docs](https://openrouter.ai/docs/guides/features/prompt-caching)
- OpenRouter Response Caching is separate: identical requests are served from OpenRouter's cache and hits are free; it can be combined with provider caching — [OpenRouter response caching docs](https://www.openrouter.ai/docs/guides/features/response-caching)
- OpenRouter advises sticky routing so repeated prompts land on the same provider and hit its cache — [OpenRouter caching tutorial](https://openrouter.ai/blog/tutorials/prompt-caching-sticky-routing/)
- Batch API: uses `:batch` model variants; providers finish within a 24-hour window and typically charge about 50% of normal token prices; works on more than 70 models; text-only; web search inside a batch bills at standard rates — [OpenRouter Batch API announcement](https://openrouter.ai/blog/announcements/batch-api); [OpenRouter Batch API docs](https://openrouter.ai/docs/guides/features/batch-api)
- Batch beta observations (not an SLA): 7-minute median, 90% complete within an hour — [aireiter guide](https://aireiter.com/blog/openrouter-batch-api-pricing-guide)
- Batch docs show two endpoint paths (`/api/v1/batches` and `/api/beta/batches`), so the current one needs checking — [OpenRouter batch quickstart](https://openrouter.ai/docs/batch-quickstart)
- Examples of batch prices: Hydrogen $0.75/$3.75, Gemini 3.5 Flash Lite $0.15/$1.25, Sonnet 5 $1/$5, text-embedding-3-large $0.065 — [computeprices Hydrogen](https://computeprices.com/providers/openrouter/models/gemini-4-hydrogen); [OpenRouter Flash Lite batch](https://openrouter.ai/models/google/gemini-3.5-flash-lite:batch); [OpenRouter embedding batch](https://openrouter.ai/openai/text-embedding-3-large:batch)
- Reasoning control: a unified `reasoning` parameter with `effort` (from `none`/`minimal` upward), `max_tokens` (Anthropic and Gemini) and `enabled`; models publish `supportedEfforts` and a `mandatory` flag — [OpenRouter reasoning tokens docs](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens.md)
- Fable 5.2 is reported to use fewer tokens than Fable 5.1 at its default Medium effort — [mer.vin coverage](https://mer.vin/news/claude-fable-5-2-and-mythos-5-2-what-developers-get/?amp=1)
- Flex and priority service tiers are reachable through `:floor` and `:nitro` respectively — [OpenRouter model variants docs](https://openrouter.ai/docs/guides/routing/model-variants)
- Auto Router (`openrouter/auto`) picks among selected models per prompt, powered by NotDiamond — [OpenRouter model routing docs](https://www.openrouter.ai/docs/model-routing)
- BYOK: Standard and Business plans include $25,000 a month of list-price inference with no OpenRouter fee, then 5%; the older 1M-free-requests rule is outdated (re-based 14 July 2026 per a third-party write-up) — [OpenRouter pricing](https://openrouter.ai/pricing); [OpenRouter FAQ](https://openrouter.ai/docs/faq); [TrueFoundry BYOK post](https://www.truefoundry.com/blog/openrouter-byok-explained-cheaper-often-faster-and-changing)
- OpenRouter's own average-paid-price charts note repeated context can make real cost 60 to 80% below list — [OpenRouter Flash Lite page](https://openrouter.ai/models/google/gemini-3.5-flash-lite)

### Inferences
- The scout's stable system prompt (scoring rubric, schema, examples) is the obvious cache target. On Anthropic models that means explicit `cache_control` breakpoints and keeping a run's calls inside the 5-minute TTL on one provider.
- Batch fits scouting well: leads are not time-critical. But a 24-hour window cannot run inside one 300-second Vercel function, so it needs a submit step and a later collect step (two cron hits, or a durable workflow).
- At this volume, caching and batch save pennies. Their value is headroom to use a better model per lead, or to run a second "checker" pass, at the same spend.
- BYOK is irrelevant here: the founder rule forbids direct vendor accounts, and BYOK requires one.

### Gaps
- Auto Router pricing and how it bills were not found.
- I could not confirm whether any vendor-specific discount (e.g. Anthropic 1-hour cache TTL, OpenAI flex on every model) is unavailable via OpenRouter; no source said so either way.
- Whether `:batch` requests support structured outputs and prompt caching per model was not confirmed.
- DeepSeek off-peak pricing through OpenRouter (vs direct) is unconfirmed.

## What document and vision capabilities matter (native PDF, scanned OCR, image understanding, long context), which models lead, and what do they cost?

### Takeaway
1M-token context is now standard from the cheap tier up, and OpenRouter accepts PDFs for any model through a file-parser plugin (free text extraction, Mistral OCR at $2 per 1,000 pages, or native model handling billed as tokens). OCR benchmarks disagree and are vendor-biased, and I found no benchmark on judging property condition from photos, so both need an in-house test.

### Cited Findings
- OpenRouter's file-parser plugin has three engines: `cloudflare-ai` (free, PDF to markdown, text-layer PDFs only), `mistral-ocr` ($2 per 1,000 pages, best for scans and image PDFs) and `native` (models with native file input, charged as input tokens). With no engine set it tries native first, then `mistral-ocr` — [OpenRouter PDF docs](https://openrouter.ai/docs/features/multimodal/pdfs)
- OCR fees apply even on BYOK; US-pinned requests carry Mistral's 10% regional upcharge — [OpenRouter PDF docs](https://openrouter.ai/docs/guides/overview/multimodal/pdfs.md)
- Use `cloudflare-ai` only if every PDF has a text layer; scans do not — [OpenRouter PDF table tutorial](https://openrouter.ai/blog/tutorials/extract-tables-from-pdf-llm/)
- Native PDF and image input: Claude Opus 5 accepts text, images and PDFs; Muse Ember accepts text, images, video, audio and PDFs — [OpenRouter Opus 5](https://openrouter.ai/anthropic/claude-opus-5); [OpenRouter Muse Ember API](https://openrouter.ai/meta/muse-ember/api)
- Anthropic says Fable 5.2 improved on vision — [Anthropic launch post](https://www.anthropic.com/news/claude-fable-and-mythos-5-2)
- 1M-class context: Fable 5.2, Opus 5/5.5, Haiku 5.5, GPT-6 Luna (1.1M), GPT-6 Astra (1.05M), Gemini 4 Argon and 3.5 Flash Lite (1,048,576), Muse Ember — sources as listed in the first question
- Long-prompt surcharges: Haiku 5.5 is 5x above 100K tokens; GPT-6.2 costs more above 272K input; Grok 4.7 doubles above 200K — [Let's Data Science](https://letsdatascience.com/blog/claude-haiku-5-5-cut-prices-90-prompts-over-100k-pay-5x); [MarkTechPost](https://www.marktechpost.com/2026/11/17/openai-gpt-6-2-astra-sol-release/); [cellcog](https://cellcog.ai/blog/grok-4-7-release-date/)
- OCR benchmark caution: across thirteen leaderboards, ten include a creator-affiliated entry and all ten rank it in the top three — [Artifex](https://artifex.com/blog/the-benchmark-creator-is-almost-always-on-the-podium)
- OmniDocBench is saturating above 90%; the harder PureDocBench has the best model at about 74% with a 44-point spread — [arXiv 2605.07492](https://arxiv.org/html/2605.07492)
- Reported scores (different benchmarks, not comparable): Mistral OCR 3 at 79.75 vs Gemini 3 Pro at 90.33 on one aggregator; open-weight PaddleOCR-VL 1.6 self-reports 96.34 on OmniDocBench v1.6; GLM-OCR 94.62 — [codesota OCR evidence](https://www.codesota.com/ocr/best-for-multilingual)
- Vision Arena (data published 19 October 2026): Qwen3.8-Max rank 2, Meta Muse Spark rank 7; Muse Spark led in August — [LLM Reference Vision Arena](https://www.llmreference.com/benchmark/lmarena-vision)
- Cheapest image-input model: Qwen3.6 35B A3B at $0.01/$0.092 — [TeamDay cheapest models](https://www.teamday.ai/blog/cheapest-openrouter-models-2026)
- OpenRouter's Batch API is text-only, so PDFs and images cannot go through `:batch` — [OpenRouter Batch API docs](https://openrouter.ai/docs/guides/features/batch-api)

### Inferences
- Probate grants, charge documents and auction legal packs are often scans. The low-risk route is `mistral-ocr` ($2 per 1,000 pages) for scans and the free engine for text PDFs, then a cheap model for extraction. Sending scans natively to a frontier vision model is simpler but costs more per page.
- Photo-based condition scoring (listing photos, Street View) is now cheap enough to run on every lead with a mid-tier vision model, but no public evidence shows how accurate it is. It should start as a rationale hint, not a score input, until checked against viewed properties.
- A whole auction legal pack fits in one 1M-token call, but the long-prompt surcharges make chunking or a flat-priced model cheaper.

### Gaps
- No benchmark found on property-condition judgement from images.
- No November 2026 Vision Arena snapshot; current vision leader unknown.
- Mistral's standalone OCR model was not found as an OpenRouter chat model; it is reachable only through the file-parser plugin as far as I could tell.
- Per-image token costs for each vendor were not retrieved.

## What new agentic capabilities shipped, and which are reachable through OpenRouter and the Vercel AI SDK versus vendor-locked?

### Takeaway
OpenRouter now provides model-agnostic server tools for web search and web fetch (replacing the old `:online` suffix and web plugin), plus a Responses-API-compatible beta endpoint, an MCP server, an Agent SDK and Agent Skills. I found no confirmation that vendor-hosted tools (Anthropic code execution, memory or computer use; OpenAI background mode and deep research) pass through OpenRouter, so treat those as direct-only until proven.

### Cited Findings
- Server tools are in beta. `openrouter:web_search` replaces the deprecated web search plugin (`plugins: [{ id: "web" }]`) and the deprecated `:online` variant — [OpenRouter server tools docs](https://openrouter.ai/docs/guides/features/server-tools)
- `openrouter:web_fetch` lets any model fetch a URL (web page or PDF); the default `auto` engine uses the provider's native fetch where available and otherwise Exa — [OpenRouter web fetch docs](https://openrouter.ai/docs/guides/features/server-tools/web-fetch)
- Tool charges are added to token costs and appear in `usage.cost`. Legacy plugin engine rates: Perplexity search $0.005 per request; Firecrawl $0.005 per search plus $0.0125 per returned result; native provider search is billed by the provider — [OpenRouter web search docs](https://openrouter.ai/docs/web-search)
- OpenRouter announced "consistent web search and fetch across every model" — [OpenRouter announcement](https://openrouter.ai/blog/announcements/agentic-web-tools/)
- OpenRouter's Responses API beta offers OpenAI-compatible access at `/api/v1/responses` across models — [OpenRouter Responses API docs](https://openrouter.ai/docs/api/reference/responses/overview.md)
- OpenRouter launched a hosted MCP server at `mcp.openrouter.ai` on 25 June 2026, aimed at coding agents (Claude Code, Codex) — [OpenRouter MCP announcement](https://openrouter.ai/blog/announcements/openrouter-mcp-server/)
- OpenRouter maintains Agent Skills (`github.com/OpenRouterTeam/skills`) and an Agent SDK (`@openrouter/agent`) alongside its client SDK (`@openrouter/sdk`) — [OpenRouter skills repo](https://github.com/OpenRouterTeam/skills); [OpenRouter agent docs](https://openrouter.ai/docs/agent-sdk/usage-for-agents.md)
- An alpha "Decisions API" is served from `https://openrouter.ai/api/alpha` and its shapes may change — [OpenRouter AI SDK provider README](https://unpkg.com/@openrouter/ai-sdk-provider@3.1.0/README.md)
- OpenAI's deep research models (`o3-deep-research`, `o4-mini-deep-research`) and background mode are documented on OpenAI's own Responses API; background requests have community reports of stalling in "queued" (background, direct) — [OpenAI deep research guide](https://developers.openai.com/api/docs/guides/deep-research); [OpenAI community](https://community.openai.com/tag/background-mode/980)
- AI SDK 7 adds agent building blocks that work with any provider: `ToolLoopAgent`, tool approval policies, `WorkflowAgent` for durable runs, and `toolSearch()` for large tool catalogues — [Vercel AI SDK 7 changelog](https://vercel.com/changelog/ai-sdk-7); [Developers Digest](https://www.developersdigest.tech/blog/vercel-ai-sdk-whats-new-2026)

### Inferences
- The useful agentic piece for a scout is modest: a model that can call `openrouter:web_fetch` on a Gazette notice, Companies House filing or planning page and return typed JSON, which removes hand-written scrapers for low-volume sources. The repo's rule "never fabricate identifiers" still applies: fetched facts need a source URL and a validation step.
- Web search inside scoring adds cost per lead and a non-deterministic input. It suits enrichment of shortlisted leads, not every lead.
- Vendor-hosted code execution, memory and computer use are not needed for this pipeline. The app already owns state (Postgres) and orchestration (crons).
- OpenRouter's MCP server and skills help the people and coding agents building the pipeline, not the pipeline at run time.

### Gaps
- No source confirmed or denied pass-through of Anthropic's hosted tools (code execution, memory, MCP connector, skills, computer use) or OpenAI's background/deep-research mode via OpenRouter.
- Current price of `openrouter:web_search` and `openrouter:web_fetch` (as opposed to the legacy plugin engines) was not retrieved.
- Whether the OpenRouter AI SDK provider exposes server tools as typed provider tools was not confirmed.
- I did not find what the Decisions API does beyond its alpha status.

## Embeddings and rerankers: best current options, prices, and fit for fuzzy matching of UK names/addresses and lead deduplication

### Takeaway
OpenRouter now serves both embeddings (`POST /api/v1/embeddings`) and rerankers (Voyage), at prices from $0.004 to $0.20 per million tokens, so both stay inside the OpenRouter-only rule. No source measured quality for UK names or addresses, so this is a test-on-own-data decision.

### Cited Findings
- Embeddings: `POST /api/v1/embeddings` with a model slug; arrays of strings batch in one request; `GET /api/v1/embeddings/models` lists the catalogue with prices — [OpenRouter embedding models collection](https://openrouter.ai/collections/embedding-models)
- Prices per million tokens: `qwen/qwen3-embedding-8b` $0.01 (32,768-token context); `qwen/qwen3-embedding-4b` $0.02; `google/gemini-embedding-2` $0.20 (8,192 context); `google/gemini-embedding-001` $0.15; `openai/text-embedding-3-large` $0.13 (batch $0.065); `perplexity/pplx-embed-v1-0.6b` $0.004 — [OpenRouter compare pages](https://openrouter.ai/compare/google/gemini-embedding-2/qwen/qwen3-embedding-4b); [OpenRouter text-embedding-3-large](https://openrouter.ai/models/openai/text-embedding-3-large); [OpenRouter best embedding models post](https://openrouter.ai/blog/insights/best-embedding-models-2026/)
- Voyage embeddings reported at $0.06 (voyage-4-lite) and $0.12 (voyage-4-large) — [OpenRouter embedding models collection](https://openrouter.ai/collections/embedding-models)
- `perplexity/pplx-embed-v1-4B` price conflicts: $0.004 on its page vs $0.03 on a comparison page — [OpenRouter pplx-embed pricing](https://openrouter.ai/perplexity/pplx-embed-v1-4B/pricing)
- OpenRouter's guide (last verified 11 September 2026) recommends `openai/text-embedding-3-small` as the default for English retrieval, and states its tests confirmed API behaviour, not retrieval quality — [OpenRouter best embedding models post](https://openrouter.ai/blog/insights/best-embedding-models-2026/)
- Rerankers on OpenRouter are all Voyage: `voyageai/rerank-3` $0.05 and `voyageai/rerank-3-lite` $0.02 (both 30 September 2026, instruction-guided); `voyageai/rerank-2.5` $0.05 and `-lite` $0.02 (27 July 2026). One provider each, so no failover — [OpenRouter rerank-3](https://openrouter.ai/voyageai/rerank-3); [OpenRouter rerank-2.5-lite](https://openrouter.ai/voyageai/rerank-2.5-lite-20260727)
- OpenRouter's recommended pattern: embed for first-pass retrieval, then rerank the top candidates — [OpenRouter embedding models collection](https://openrouter.ai/collections/embedding-models)

### Inferences
- For address deduplication, deterministic keys should stay first (UPRN, normalised postcode plus house number; the repo already resolves UPRNs through PropertyData). Embeddings are a poor primary matcher for addresses, because "22" and "38" on the same street embed almost identically, which is the exact neighbour-mix-up the repo has already been burned by.
- Embeddings are a better fit for **names and entities** (executor names across Gazette and Companies House, "J. A. Smith" vs "John Smith", company name variants) and for clustering free-text reasons. The safest design is: embedding shortlist, then a cheap LLM or reranker confirms the pair with a typed verdict.
- At a few thousand leads a month, embedding the whole corpus costs well under a pound on any listed model, so pick on measured match quality.

### Gaps
- No benchmark found for UK personal names, company names or addresses.
- MTEB or other quality rankings for the listed models as of late 2026 were not retrieved.
- Whether the AI SDK's `embed`/`rerank` calls work through `@openrouter/ai-sdk-provider` v3 was only partly confirmed (its README says embedding and `experimental_evaluate` requests go through OpenRouter).

## Vercel AI SDK: current major version, what changed, and how the OpenRouter provider fits

### Takeaway
The current major is **AI SDK 7** (released 25 June 2026), ESM-only and Node 22+, with first-class agents, tool approval, durable `WorkflowAgent` and structured output combined with tools. `@openrouter/ai-sdk-provider` 3.x supports `ai@^7`. This repo is on `ai@^4.1.52` and `@openrouter/ai-sdk-provider@^0.4.0`, three majors behind.

### Cited Findings
- AI SDK 7 launched 25 June 2026 as a major release for production agents in TypeScript — [Vercel AI SDK 7 blog](https://vercel.com/blog/ai-sdk-7); [Vercel changelog](https://vercel.com/changelog/ai-sdk-7)
- Breaking: ESM-only (no CommonJS `require()`), Node.js 22+; `npx @ai-sdk/codemod v7` automates most renames — [AI SDK 7 migration guide](https://ai-sdk.dev/docs/migration-guides/migration-guide-7-0)
- No minor release since 7.0; patches continue (7.0.143 noted in October, a 7.0.173 build is published) — [Developers Digest](https://www.developersdigest.tech/blog/vercel-ai-sdk-whats-new-2026); [unpkg ai@7.0.173](https://app.unpkg.com/ai@7.0.173/files/docs/08-migration-guides/23-migration-guide-7-0.mdx)
- Typed runtime context: `experimental_context` is split into `runtimeContext` and `toolsContext`, available in step preparation and approval functions — [AI SDK 7 migration guide](https://ai-sdk.dev/docs/migration-guides/migration-guide-7-0)
- Tool approval: `generateText`, `streamText` and `ToolLoopAgent` take a `toolApproval` policy (require approval, auto-approve, auto-deny, or a typed function); `WorkflowAgent` uses `needsApproval` — [Vercel changelog](https://vercel.com/changelog/ai-sdk-7)
- `@ai-sdk/workflow` and `WorkflowAgent` give durable, resumable agent runs that survive restarts, deploys and delayed approvals; it replaces the Workflow SDK's `DurableAgent` — [AI SDK WorkflowAgent docs](https://ai-sdk.dev/v7/docs/agents/workflow-agent); [Vercel migration guide](https://vercel.com/kb/guide/durableagent-to-workflowagent)
- Structured output: `Output.object` on `generateText`, read from `result.output`, can be combined with tool calling in one request; it counts as a step for `stopWhen`. `experimental_output` is removed — [AI SDK structured data docs](https://ai-sdk.dev/v7/docs/ai-sdk-core/generating-structured-data)
- `toolSearch()` (7.0.104, 16 September 2026) keeps tools marked `deferLoading: true` out of the first prompt until the model searches for them; `streamRetries` was also added (third-party write-up) — [Developers Digest](https://www.developersdigest.tech/blog/vercel-ai-sdk-whats-new-2026)
- Harness adapters are documented as a v7 section — [AI SDK harnesses docs](https://ai-sdk.dev/v7/docs/ai-sdk-harnesses)
- `experimental_customProvider` is removed; use `customProvider` — [AI SDK 7 migration guide](https://ai-sdk.dev/docs/migration-guides/migration-guide-7-0)
- `@openrouter/ai-sdk-provider` 3.1.0 supports `ai@^7.0.0`, needs Node 22+, is ESM-only; `experimental_evaluate` (in `ai@7.0.103`+) routes through OpenRouter, not the AI SDK's default gateway — [OpenRouter provider README](https://unpkg.com/@openrouter/ai-sdk-provider@3.1.0/README.md); [OpenRouter provider repo](https://github.com/OpenRouterTeam/ai-sdk-provider)
- This repo pins `ai@^4.1.52` and `@openrouter/ai-sdk-provider@^0.4.0` in `packages/ai/package.json`, and `packages/valuation/package.json` still lists `@ai-sdk/anthropic@^1.2.0` — local files `/home/user/Bellwood-Lane-Ventures/packages/ai/package.json` and `/home/user/Bellwood-Lane-Ventures/packages/valuation/package.json` (read directly on 2 December 2026)

### Inferences
- Most new OpenRouter features (server tools, structured outputs with tools, reasoning control, embeddings and rerank through the provider) are unlikely to be fully typed on the 0.4 provider. Some can be reached with raw `extraBody`/provider options, but an upgrade path to v7 is the cleaner route.
- The upgrade is a real migration: v4 to v7 spans three majors, ESM-only, and Node 22+, while the repo states Node >= 18 with CI on Node 20. It touches every `@repo/ai/claude` call site.
- `WorkflowAgent` is the SDK-native answer to the 300-second cap: multi-step enrichment, batch submit-then-collect, and held-for-review steps can pause and resume. It maps well to the repo's "vendor emails are always held" rule via tool approval.
- Vercel AI Gateway is a competing router. Using it would break the OpenRouter-only rule, so it is out of scope unless the founder changes the rule.

### Gaps
- I could not read the AI SDK 7 launch post or migration guide in full, so the list of breaking changes between v4 and v7 (v5 and v6 steps included) is incomplete.
- Exact latest patch version of `ai` on 2 December 2026 is unknown.
- Which `@openrouter/ai-sdk-provider` version line maps to AI SDK 5 and 6 was not confirmed (2.9.1 exists on npm).
- What "harnesses" do in practice was not retrieved.

## Open-weight small models good enough to self-host or run cheaply for extraction/classification, and are they on OpenRouter?

### Takeaway
Several capable open-weight models are on OpenRouter at a tenth of the closed cheap tier or less (Gemma 4 26B, Qwen3.6 35B A3B, gpt-oss-20b, Mistral Large 4), but closed models at $0.10/$0.50 have removed most of the cost case. Self-hosting is not worth it at this volume.

### Cited Findings
- Gemma 4 26B A4B: `google/gemma-4-26b-a4b-it`, 262,144 context, $0.042/$0.22 — [OpenRouter](https://openrouter.ai/google/gemma-4-26b-a4b-it)
- Qwen3.6 35B A3B: open-weight multimodal, 35B total and 3B active parameters, $0.01/$0.092, cheapest image-input model — [OpenRouter compare](https://openrouter.ai/compare/google/gemma-4-26b-a4b-it/qwen/qwen3.6-35b-a3b); [TeamDay cheapest models](https://www.teamday.ai/blog/cheapest-openrouter-models-2026)
- Qwen3.8 27B is an open-weight dense vision-language model — [OpenRouter compare](https://openrouter.ai/compare/qwen/qwen3.6-27b/google/gemma-4-31b-it)
- `openai/gpt-oss-20b` at $0.008/$0.032 on PrimeIntellect, with structured outputs — [TeamDay cheapest models](https://www.teamday.ai/blog/cheapest-openrouter-models-2026)
- Mistral Large 4 is reported as open weights, $0.68/$2.09 on OpenRouter — [NHIMG tracker](https://nhimg.org/llm-release-tracker); [OpenRouter](https://openrouter.ai/models/mistralai/mistral-large-4-0)
- Background (June 2026): OpenRouter's open-weight round-up put GLM 5.2 at 51 and NVIDIA Nemotron 3 Ultra at 48 on the Artificial Analysis index (v4.1) — [OpenRouter open-weight post](https://openrouter.ai/blog/insights/the-open-weight-models-that-matter-june-2026/)
- Free variants exist (e.g. `nvidia/nemotron-3.5-lightning-20260807:free`), under account-wide free-model rate limits — [OpenRouter](https://openrouter.ai/nvidia/nemotron-3.5-lightning-20260807:free); [OpenRouter free variant docs](https://www.openrouter.ai/docs/guides/routing/model-variants/free)
- Liquid AI LFM 1.2 was listed as released 16 November 2026 — [NHIMG tracker](https://nhimg.org/llm-release-tracker)
- For 14 models, the cheapest host did not offer structured outputs although another host did — [TeamDay cheapest models](https://www.teamday.ai/blog/cheapest-openrouter-models-2026)

### Inferences
- At low thousands of leads a month, the saving from an open-weight model over Haiku 5.5 or Luna is a few pence a month. It is not worth weaker schema adherence, quantised hosts or looser data-retention terms.
- Open-weight models earn a place as the **last entry in a fallback chain** and as a cheap second opinion for classification, with ZDR-compliant hosts pinned.
- Free variants are a poor fit for lead data: they are rate-limited, and their data-retention terms would need checking host by host (not verified here).

### Gaps
- No independent extraction-quality comparison of these open-weight models against the closed cheap tier.
- No October or November edition of OpenRouter's open-weight round-up was found.
- Self-hosting costs (GPU hourly rates) were not researched, since volume makes it moot.
