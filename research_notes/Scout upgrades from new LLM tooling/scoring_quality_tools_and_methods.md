# Scoring-quality tools and methods for an LLM-assisted lead scoring pipeline (state as of 2 December 2026)

_Access note for the report writer._ Checked on 2 Dec 2026. GitHub repo pages were fetched directly, so star counts are the **rounded figures GitHub displays** (e.g. "27.9k"), not exact counts. The GitHub API was blocked, so **repo creation dates could not be read**. These hosts were unreachable for direct fetch from this session: `vercel.com`, `openrouter.ai`, `posthog.com`, `langfuse.com`, `inngest.com`, `trigger.dev`, `hamel.dev`, `arxiv.org`. Facts from those sites come from web-search summaries of the named page, plus the Vercel and PostHog documentation connectors. Where a number came only from a third-party aggregator, it is marked. Nothing here was tested hands-on.

## 1. Evals: leading frameworks, TypeScript/Vitest/CI fit, golden sets, judge calibration with small data

### Takeaway
The TypeScript eval landscape consolidated hard in 2026: **Evalite was archived on 9 Nov 2026** (author recommends Langfuse), **promptfoo is now part of OpenAI**, **Langfuse is part of ClickHouse**, and **PostHog shipped offline (CI) evals as GA on 26 Nov 2026**. For this stack the realistic choices are plain Vitest plus a thin eval helper (`vitest-evals` or hand-rolled), with results uploaded to PostHog (already installed) or Langfuse; the Hamel Husain / Shreya Shankar method (error analysis first, binary judges, TPR/TNR on a held-out split) is the accepted practice and works at tens-to-hundreds of labels.

### Cited Findings
**Framework status (GitHub pages checked 2 Dec 2026)**
- **promptfoo**: 27.9k stars, MIT, TypeScript CLI. README states "Promptfoo is now part of OpenAI" and that it "remains open source and MIT licensed" — [GitHub](https://github.com/promptfoo/promptfoo). OpenAI announced the acquisition on 9 March 2026, to fold the technology into OpenAI Frontier — [OpenAI](https://openai.com/index/openai-to-acquire-promptfoo/).
- **Evalite** (Vitest-based, TS-native): 1.7k stars, MIT. "Evalite is no longer maintained… The recommended replacement is Langfuse." Archived by the owner on **9 Nov 2026**. The README's migration table notes Langfuse has **no equivalent** for Evalite's CLI/file discovery, `scoreThreshold`, watch mode, model cache, `evalite.each` variants, or zero-config local storage, and needs a server — [GitHub](https://github.com/mattpocock/evalite).
- **vitest-evals** (Sentry): 368 stars, Apache-2.0. `describeEval`, judges (`FactualityJudge`, `StructuredOutputJudge`, `ToolCallJudge`), `expect(result).toSatisfyJudge(judge, { threshold })`, an AI SDK harness adapter, and a GitHub Action reporter that can gate CI on `min-pass-rate`. No server or account needed — [GitHub](https://github.com/getsentry/vitest-evals). Sentry's rationale: "evals are just tests" — [Sentry blog](https://blog.sentry.io/evals-are-just-tests-so-why-arent-engineers-writing-them).
- **Langfuse**: 38.1k stars, MIT except `ee` folders. "Since January 2026 we're part of ClickHouse." Self-host via Docker Compose or Helm — [GitHub](https://github.com/langfuse/langfuse). TS experiment runner (`experiment.run`) with custom evaluators, local or hosted datasets — [Langfuse docs](https://langfuse.com/docs/evaluation/experiments/experiments-via-sdk). CI guide gates on a threshold by raising `RegressionError`; it is a standalone script, not a Vitest integration — [Langfuse CI docs](https://langfuse.com/docs/evaluation/experiments/experiments-ci-cd.md).
- **Braintrust** (hosted, closed core): Starter plan $0 platform fee; Pro $249/month — [Braintrust plans](https://braintrust.dev/docs/plans-and-limits). TS `Eval()` plus `braintrustdata/eval-action@v2` for PR runs — [Braintrust CI docs](https://braintrust.dev/docs/evaluate/run-in-ci). A Vitest integration page exists — [Braintrust Vitest docs](https://www.braintrust.dev/docs/integrations/sdk-integrations/vitest.md). **autoevals** scorer library: 1.1k stars, MIT, TS + Python, honours `OPENAI_BASE_URL` for any OpenAI-compatible endpoint — [GitHub](https://github.com/braintrustdata/autoevals).
- **PostHog** (already installed): three online evaluator types — LLM-as-a-judge, code-based (Hog, free), sentiment — [PostHog evals docs](https://posthog.com/docs/ai-evals). "Offline evaluations are now generally available! Run your evals locally or in your CI, and upload the results to PostHog… use those results in your CI to gate underperforming changes" (26 Nov 2026); project secret keys can manage datasets, scorers, offline evaluations and trace reviews — [PostHog AI Observability changelog](https://posthog.com/docs/ai-observability/changelog). First 100 LLM-judge runs free, then bring your own LLM key — [PostHog evaluations docs](https://posthog.com/docs/llm-analytics/evaluations).
- **Arize Phoenix**: 12.5k stars, **Elastic License 2.0**, self-hostable; TS packages include `@arizeai/phoenix-evals` ("alpha release") — [GitHub](https://github.com/Arize-ai/phoenix). "Evals as Tests" release (26 Jun 2026) added a Vitest/Jest entrypoint in `@arizeai/phoenix-client` 6.11.1+ (beta) with suite-level acceptance criteria as a CI gate — [Phoenix release notes](https://arize.com/docs/phoenix/release-notes/06-2026/06-26-2026-eval-ci-pytest-vitest-jest.md).
- **Opik** (Comet): 23.5k stars, Apache-2.0, Python + TypeScript SDKs, Vercel AI SDK integration, includes an Agent Optimizer SDK — [GitHub](https://github.com/comet-ml/opik).
- **DeepEval**: 19.8k stars, Apache-2.0, Python ≥3.10; repo has a `typescript` folder with AI SDK and Mastra examples — [GitHub](https://github.com/confident-ai/deepeval).
- **Inspect AI** (UK AISI): 3.4k stars, MIT, Python — [GitHub](https://github.com/UKGovernmentBEIS/inspect_ai).

**Practice (Husain / Shankar)**
- Error analysis is "the most important activity in evals"; it decides which evals to write. Steps: gather traces, open coding, cluster into failure modes, iterate — [hamel.dev FAQ](https://hamel.dev/blog/posts/evals-faq/why-is-error-analysis-so-important-in-llm-evals-and-how-is-it-performed.html); [Pragmatic Engineer](https://newsletter.pragmaticengineer.com/p/evals).
- Sample size: begin with ~100 diverse traces, annotate at least the first 30 yourself, continue until no new failure modes appear ("theoretical saturation") — [hamel.dev FAQ: how many examples](https://hamel.dev/blog/posts/evals-faq/how-many-examples-do-i-need-for-an-eval.html).
- Judge validation: split labelled examples roughly 10–20% train (few-shot source), 40–45% dev, 40–45% test; report **TPR and TNR separately** on the held-out test set, because raw agreement misleads when failures are rare — [hamel.dev LLM-judge guide](https://hamel.dev/blog/posts/llm-judge/index.html); [hamel.dev FAQ](https://hamel.dev/blog/posts/evals-faq/).
- Prefer binary pass/fail and code assertions for deterministic failures; use an LLM judge only for subjective criteria — [Pragmatic Engineer](https://newsletter.pragmaticengineer.com/p/evals). A judge "can look 95% accurate while missing most of the rare failures" — [Arize write-up of a 2026 Husain talk](https://arize.com/blog/ai-evals-are-a-data-science-problem-what-most-teams-get-wrong.md).
- **Criteria drift**: graders' criteria change as they grade more outputs, so criteria cannot be fully fixed before human review (Shankar et al., UIST 2024) — [arXiv 2404.12272](https://arxiv.org/abs/2404.12272).
- Statistical correction: use a human-labelled calibration set to estimate judge sensitivity/specificity, then bias-correct the observed pass rate with confidence intervals — [arXiv 2511.21140](https://arxiv.org/abs/2511.21140v1). Rogan–Gladen correction vs prediction-powered inference compared for small gold sets — [arXiv 2601.05420](https://www.arxiv.org/pdf/2601.05420). Small labelled sets give wide intervals — [arXiv 2606.05308](https://arxiv.org/pdf/2606.05308).

### Inferences
- **Lowest-effort fit:** keep evals in Vitest (already the test runner). Use `vitest-evals` or a ~50-line helper, a JSON golden set built from founder thumbs up/down, and push run results to PostHog offline evals. This avoids adding a new server.
- **Evalite is now a risk**, not a recommendation, despite being the most TS-native design. Its own migration table shows Langfuse is not a like-for-like replacement for local, zero-account runs.
- **promptfoo still works** and is MIT, but its roadmap now sits inside OpenAI; an OpenRouter-only shop should treat it as a tool, not a platform.
- With ~tens of labels a month, a judge test set of 40–50 labels gives a TPR/TNR estimate with wide error bars. Deterministic assertions (schema, quote-in-source, score bounds) will carry more weight than LLM judges for the first few months.
- The scout's three LLM steps (motivation classifier, rationale, condition judgement) map to three small golden sets. The classifier is the easy one: it has a label, so plain accuracy / precision / recall on founder-reviewed leads is enough and needs no judge.

### Gaps
- OpenAI Evals' current status was not checked; Langfuse publishes a "migrate from OpenAI evals" guide ([Langfuse](https://langfuse.com/resources/engineering/migrate-from-openai-evals)), which hints at decline but is not proof.
- PostHog offline-evals SDK shape (TS API, Vitest compatibility) was not read in full; only the changelog entry.
- No source gave a hard minimum golden-set size; one search snippet suggested "100+ labelled examples" for LLM judges but the text was garbled, so it is not relied on.
- Whether the `judgy` correction library is still maintained was not confirmed.

## 2. Prompt optimisation: DSPy, GEPA, MIPROv2, TextGrad, Ax, and 2026 entrants

### Takeaway
**GEPA** is the 2026 default optimiser (ICLR 2026 oral, 7.7k-star standalone repo, "50+ production uses"), but late-2026 audits say simpler single-lineage search often matches it. For a TypeScript, OpenRouter-only stack, **Ax** is the only maintained TS port with GEPA; it is small (3.0k stars) and OpenRouter is reachable only through its generic `openai-compatible` provider. With tens of labels a month, optimisation is premature until a golden set of roughly 50+ exists.

### Cited Findings
- **DSPy**: 39.3k stars, MIT, Python — [GitHub](https://github.com/stanfordnlp/dspy). `dspy.GEPA` takes a metric plus train and validation sets, and accepts textual feedback alongside scores — [DSPy docs](https://dspy.ai/api/optimizers/GEPA/overview/).
- **GEPA paper**: "outperforms GRPO by 10% on average and by up to 20%, while using up to 35x fewer rollouts", and "outperforms the leading prompt optimizer, MIPROv2, by over 10%" — [arXiv 2507.19457](https://arxiv.org/abs/2507.19457). Accepted as an ICLR 2026 oral — [ICLR](https://www.iclr.cc/virtual/2026/oral/10009494).
- **gepa-ai/gepa**: 7.7k stars, MIT. README claims: 100–500 evaluations vs 5,000–25,000+ for GRPO; works "with as few as 3 examples"; `optimize_anything` API for any text artefact; integrations with DSPy, MLflow, Opik, Pydantic, Google ADK; users listed include Shopify, Databricks, Dropbox, OpenAI. Reported results include Nubank eval accuracy 68.88% → 88.89% (Cohen's κ 0.00 → 0.745), clinical NER up to 12.5% F1 lift, AIME 2025 46.6% → 56.6% with GPT-4.1 Mini. **No TypeScript mention** — [GitHub](https://github.com/gepa-ai/gepa).
- DSPy with GEPA has a worked example running against OpenRouter with a separate reflection model — [Hugging Face cookbook](https://huggingface.co/learn/cookbook/dspy_gepa).
- A tutorial estimates GEPA needs "~50-500 training examples with ground truth labels"; this is a blog estimate, not documented — [DEV Community](https://dev.to/cofldus/gepa-explained-from-paper-to-working-code-in-10-minutes-2i0n).
- **Counter-evidence (2026):** "Naive Prompt Optimization" (NeurIPS 2026) reports a lightweight single-lineage method reaching "comparable or better" results than GEPA with fewer rollouts — [NeurIPS](https://neurips.cc/virtual/2026/169820). "Simplicity Goes Far" (Nov 2026) audits GEPA and heavy-budget MIPROv2 under their real rollout, token and dollar budgets — [arXiv 2611.22605](https://arxiv.org/pdf/2611.22605). One practitioner test found MIPROv2 slightly ahead of GEPA on an example-heavy classification task — [skillveris blog](https://www.skillveris.com/blog/dspy-gepa-vs-miprov2-prompt-optimization).
- **Ax** (`@ax-llm/ax`): 3.0k stars, Apache-2.0. README: "Optimizers including GEPA, few-shot bootstrapping, portable optimizer artifacts"; classes `AxGEPA`, `AxBootstrapFewShot`; docs link "Optimization (GEPA, ACE)"; optional `@ax-llm/ax-ai-sdk-provider` for "Vercel AI SDK v7 integration". Providers listed do **not** name OpenRouter; there is a generic `openai-compatible` option with a custom `apiURL` — [GitHub](https://github.com/ax-llm/ax).
- **TextGrad**: 3.8k stars, MIT, Python, 140 commits total — [GitHub](https://github.com/zou-group/textgrad).
- **Opik Agent Optimizer** ships in the Apache-2.0 Opik repo — [GitHub](https://github.com/comet-ml/opik).
- **ACE** (playbook evolution, an alternative to prompt rewriting): README claims 82.3% lower latency and 75.1% fewer rollouts than GEPA on offline AppWorld — [GitHub](https://github.com/ace-agent/ace).

### Inferences
- Reported GEPA gains are mostly on reasoning, agent and extraction tasks with a clear metric. No source found gives GEPA numbers for a small, low-base-rate **classification** task like motivation detection.
- GEPA's rollout budget (100–500 metric calls) is cheap at this scale; the binding constraint is **labels**, not compute. Running it on fewer than ~30 labelled examples risks overfitting to the founders' recent tastes.
- The pragmatic route for a TS shop: run DSPy/GEPA **offline in Python against OpenRouter** as a one-off script, then paste the optimised prompt into the TS code and lock it in with a Vitest eval. This avoids betting production code on Ax.
- The 2026 audits imply "teacher model rewrites the prompt from failure cases, keep the best on a dev set" captures most of the gain. That loop is ~100 lines of TypeScript on the AI SDK.

### Gaps
- Ax's MiPRO support is unclear: a search summary of the README lists "MiPRO, ACE, and GEPA", but the GitHub README fetched on 2 Dec 2026 does not mention MiPRO. Ax's example-count guidance and OpenRouter behaviour were not verified.
- The audit paper's actual numbers (arXiv 2611.22605) could not be read.
- promptfoo's own auto-optimiser features were not checked.

## 3. Scoring with small labelled data

### Takeaway
The literature supports a **hybrid**: LLM turns free text into a few interpretable features, and a simple calibrated model (logistic regression or a tabular foundation model) does the scoring. Verbalised LLM confidence is poorly calibrated; self-consistency helps but is not a safe abstention signal alone. **TabPFN's current weights are non-commercial**, which matters for a company. No published study was found on LLM lead scoring at tens-of-labels scale.

### Cited Findings
- **LLM as feature engineer, simple model at inference**: FeatLLM (ICML 2024) has the LLM produce features and uses only a simple model such as logistic regression at inference — [arXiv 2404.09491](https://arxiv.org/pdf/2404.09491). LLM-derived priors placed into logistic regression, compared against TabLLM, TabPFN, LightGBM, XGBoost in few-shot — [arXiv 2311.11628](https://www.arxiv.org/pdf/2311.11628).
- **Few-shot examples can hurt**: LLMTabBench (2026) finds that adding few-shot examples "can conflict with LLM prior knowledge, limiting or even degrading performance" — [arXiv 2605.24417](https://arxiv.org/pdf/2605.24417.pdf).
- **Embeddings + no training**: TaRL (WWW '26) uses LLM embeddings of serialised rows for few-shot classification — [arXiv 2602.15844](https://www.arxiv.org/pdf/2602.15844).
- **TabPFN**: 8.6k stars; code Apache-2.0; default model is TabPFN-3.5; "model weights are released under non-commercial licenses" for TabPFN-2.5, 2.6, 3, 3.5; TabPFN-2 weights are Apache 2.0 with an attribution requirement; CPU limit 5,000 samples for v3+ — [GitHub](https://github.com/PriorLabs/TabPFN).
- **TabPFN on imbalance**: PFNs "perform poorly on class-imbalanced data", but threshold tuning "performs exceptionally well because of the calibration characteristics of PFNs" — [arXiv 2605.21742](https://arxiv.org/html/2605.21742v1).
- **TabPFN vs logistic regression on embeddings** (100 shots per class): TabPFN has the best mean calibration rank; logistic regression slightly ahead on accuracy (3.20 vs 3.27 mean rank) — [arXiv 2607.11007](https://arxiv.org/pdf/2607.11007).
- **TabArena** explicitly leaves datasets under 500 training samples to future work — [arXiv 2506.16791](https://arxiv.org/html/2506.16791v4).
- **TabICLv2** (ICML 2026): 1.5k stars; claims to beat tuned XGBoost/CatBoost/LightGBM on ~80% of TabArena datasets and to be up to 10x faster than TabPFN-2.5; licence described only as "permissive" — [GitHub](https://github.com/soda-inria/tabicl).
- **Verbalised confidence**: under a controlled protocol most settings sit near parity with token-probability baselines, not a large ECE reduction — [arXiv 2605.27752](https://arxiv.org/html/2605.27752). Models tend to be overconfident; consistency-based methods beat plain verbalised confidence — [arXiv 2306.13063](https://arxiv.org/pdf/2306.13063v1).
- **Self-consistency / cross-model agreement**: competitive on hard benchmarks but "not a reliable standalone abstention signal" — [arXiv 2607.08065](https://arxiv.org/pdf/2607.08065). DINCO combines verbalised confidence over distractors with a consistency estimate — [arXiv 2509.25532](https://arxiv.org/abs/2509.25532v1).
- **Pointwise vs pairwise/listwise ranking**: pointwise is cheap and parallel but "requires calibration" and ignores relative information; pairwise is accurate but token-heavy; listwise is order-sensitive — [arXiv 2508.16757](https://arxiv.org/pdf/2508.16757). BlitzRank (2026) tournament ranking reports comparable accuracy with 25–40% fewer tokens across 14 benchmarks — [arXiv 2602.05448](https://arxiv.org/pdf/2602.05448v3).
- **Case-based (kNN few-shot) scoring**: similarity-selected examples beat random ones; gains shrink as models get stronger — [arXiv 2305.08377](https://arxiv.org/pdf/2305.08377); [arXiv 2403.06402](https://arxiv.org/html/2403.06402v3). KITE (2025) beats kNN retrieval in 13 of 15 classification settings — [arXiv 2509.15676](https://arxiv.org/pdf/2509.15676).
- **Lead scoring specifically**: a 2025 B2B case study found gradient boosting best among classical classifiers, with "source" and "lead status" the key features — [Frontiers in AI](https://www.frontiersin.org/articles/10.3389/frai.2025.1554325/full). A 2026 conference paper pairs LLM semantic reading of sales emails with LightGBM — [ITM Web of Conferences](https://www.itm-conferences.org/articles/itmconf/pdf/2026/05/itmconf_issf2026_03002.pdf). A June 2026 preprint proposes an LLM backbone with scoring heads over CRM fields and text, motivated by "sparse supervision" — [arXiv 2606.04387](https://arxiv.org/pdf/2606.04387).

### Inferences
- **Best-supported design for this pipeline:** keep the hand-tuned rule score, let the LLM emit a handful of typed features (motivation class, urgency cue present, condition band, evidence quote), then fit a **regularised logistic regression** on founder outcomes once ~100–200 labels exist. It is explainable, runs in TypeScript, and can be re-fitted monthly.
- Until then, the honest metric is **ranking quality on the reviewed shortlist** (precision at k of thumbs-up), not a calibrated probability.
- Pairwise or tournament reranking only pays on the **top slice** (say the top 30 leads a week); pointwise scoring for the rest.
- Do not use the LLM's own "confidence: 0.8" as a probability. If a confidence signal is needed, use agreement across 3 samples or 2–3 models as a triage flag for human review, not as an auto-reject.
- TabPFN is attractive for tiny data, but the non-commercial weights rule out v2.5+ for production; v2 weights or TabICLv2 would need a licence read first. Both are Python, so they would sit in an offline calibration script, not a Vercel route.
- Thumbs up/down is a **biased label**: founders only see the shortlist. Any model fitted on it learns "what the current scorer already liked". A small random sample of non-shortlisted leads for review is needed to measure recall.

### Gaps
- **No reliable source found** on LLM-based lead scoring with tens of labels or on low-base-rate property-seller prediction.
- No head-to-head of TabPFN vs logistic regression under 100 samples with class imbalance was found.
- TabICLv2's exact licence was not confirmed.

## 4. Entity resolution and address/name matching

### Takeaway
For UK property data the strongest lever is deterministic keys (UPRN, title number, company number) plus a purpose-built address matcher; **`uk_address_matcher`** (Ministry of Justice, MIT) is the notable UK-specific tool, though tiny (87 stars) and Python/DuckDB. LLM matching is best used as an **adjudicator on the ambiguous middle band** after cheap blocking, not as the matcher. Neon supports `pg_trgm`, `fuzzystrmatch` and `pgvector`, so blocking can stay in Postgres.

### Cited Findings
- **Splink**: 2.6k stars, MIT; "Splink 5 has been released"; backends DuckDB, Spark, PostgreSQL. README warns Splink is not well suited to linking a single address column and points to `uk_address_matcher` — [GitHub](https://github.com/moj-analytical-services/splink).
- **uk_address_matcher**: 87 stars, MIT, 95 open issues. "Match 100,000 addresses in ~30 seconds"; canonical data is "often an Ordnance Survey dataset such as AddressBase or NGD" but any canonical dataset works; claims accuracy measured on public labelled datasets, with no figures on the README — [GitHub](https://github.com/moj-analytical-services/uk_address_matcher). Peer-reviewed description (Linacre & Hepworth, IJPDS 2026): probabilistic Fellegi–Sunter matching in an ensemble, accuracy "competitive with existing open source tools" — [IJPDS](https://ijpds.org/index.php/ijpds/article/view/3744).
- **dedupe**: 4.5k stars, MIT, Python — [GitHub](https://github.com/dedupeio/dedupe). **Zingg**: 1.3k stars, **AGPL-3.0**, runs on Spark — [GitHub](https://github.com/zinggAI/zingg). **libpostal**: 4.9k stars, MIT, C with an officially listed Node binding (`node-postal`) — [GitHub](https://github.com/openvenues/libpostal).
- **LLM matching strategy**: "selecting" the match from a candidate list beats pairwise yes/no matching (reported F1 gains of 13–18% depending on paper version); a rank-then-select pipeline with a cheaper model first cuts cost — [arXiv 2405.16884](https://arxiv.org/pdf/2405.16884).
- **Small fine-tuned models**: AnyMatch (GPT-2 sized) averages only 4.4% lower F1 than GPT-4-based MatchGPT at more than three orders of magnitude lower cost — [arXiv 2409.04073](https://arxiv.org/html/2409.04073v2). Fine-tuning study — [arXiv 2409.08185](https://arxiv.org/pdf/2409.08185).
- **LLM as labeller, not matcher**: embedding blocking (k=20 neighbours) then LLM labels to train conventional matchers reached average F1 0.937, vs 0.916 for human-labelled and 0.894 for manually configured pipelines — [arXiv 2603.10547](https://arxiv.org/pdf/2603.10547).
- **Cost control**: CaRL-EM routes pairs between models for ~78% cost reduction, at 76.09 macro-F1 vs 85.64 for Ditto in cross-dataset transfer — [arXiv 2609.01195](https://arxiv.org/html/2609.01195). CE-RAG4EM batches blocked candidates for higher F1 than a plain LLM baseline on nine datasets — [arXiv 2602.05708](https://arxiv.org/html/2602.05708v1).
- **Architecture study (Jul 2026)**: compares bi-encoder, cross-encoder and generative matchers on the same backbone, arguing size comparisons are confounded by architecture — [arXiv 2607.24688](https://arxiv.org/pdf/2607.24688).
- A non-peer-reviewed blog reports embedding blocking plus GPT-4o-mini as judge on Abt-Buy for about $0.04 total — [Towards AI](https://pub.towardsai.net/using-gpt-4o-mini-as-an-entity-resolution-judge-95-precision-for-0-04-b216d44a7f20).
- **Neon**: `pgvector` 0.8.0, `pg_trgm` 1.6 (GIN/GiST, `similarity`, `word_similarity`), `fuzzystrmatch` listed as supported; reference page last updated 4 Nov 2026 — [Neon extensions](https://neon.com/docs/extensions/pg-extensions.md); [Neon pg_trgm](https://neon.com/docs/extensions/pg_trgm.md).

### Inferences
- At hundreds to low thousands of leads a month, **cost is irrelevant and precision is everything**. A three-band design fits: exact key match → auto-accept; trigram/normalised-address score above a high threshold → accept; middle band → LLM "select one of these N candidates, or none" with a required evidence quote; below → no match. "None" must be a first-class answer.
- This matches the repo's own rule ("never fabricate identifiers… returning null is better than guessing") and the existing UPRN-first approach.
- Name matching (Gazette deceased/executor names vs Land Registry proprietors vs Companies House officers) is the weaker link; no UK-specific open tool for it surfaced. Splink on DuckDB as an offline batch is the credible option if volumes grow.
- `uk_address_matcher` is Python and needs a canonical address list. It suits an offline batch or a small sidecar, not a Vercel route. With the PropertyData UPRN lookup already in place, its marginal value should be measured before adoption.
- An ER golden set (say 100 hand-checked lead↔property pairs, including hard flats) is cheap to build and gives a precision number the business currently lacks.

### Gaps
- pyJedAI and "Jellyfish" were not checked.
- No accuracy figures for `uk_address_matcher` on Price Paid, EPC or Companies House addresses were found.
- Whether OS NGD/AddressBase licensing suits a small company was not researched.
- HNSW availability on Neon's pgvector was not confirmed from the page read.

## 5. Orchestration and durability on serverless

### Takeaway
**Vercel Workflows went GA in mid-April 2026** and is the lowest-friction fit: same repo, same deploy, `'use workflow'` / `'use step'`, per-step retries, `sleep`, and `defineHook` for human approval. Pricing is per event and would be pennies at this volume. **Inngest** is the mature alternative that also runs on Vercel functions; **Trigger.dev** removes timeouts by running tasks on its own infrastructure. Temporal, Restate and LangGraph.js are heavier than this pipeline needs.

### Cited Findings
- **Vercel Workflow SDK** (`vercel/workflow`): 2.6k stars, Apache-2.0; durable execution, step retries, suspension without compute, local observability UI (`npx workflow web`); "Worlds" backends: Local, Vercel, **Postgres** (self-hosted), custom — [GitHub](https://github.com/vercel/workflow).
- GA: "Vercel Workflows is generally available"; since the October 2025 beta, 100M+ runs and 500M+ steps for 1,500+ customers — [Vercel blog](https://vercel.com/blog/a-new-programming-model-for-durable-execution). Coverage dated 23 April 2026 — [Dutch IT Channel](https://www.dutchitchannel.nl/news/730354/vercel-workflows-nu-officieel-beschikbaar).
- Pricing: 50,000 events/month included, then $0.02 per 1,000 events; 1 GB written included, then $0.50/GB; $0.50 per GB-month retained. A normal step produces three events (created, started, completed); each retry adds one. Max payload 50 MB; step runtime follows Vercel Functions limits — [Vercel Workflow pricing docs](https://vercel.com/docs/workflows/pricing). Billing moved from Steps ($2.50/100K) to Events in April 2026 (third-party tracker) — [PricingSaaS](https://pricingsaas.com/companies/vercel/diffs/2026W17).
- Human-in-the-loop: `defineHook<{decision: 'approved' | 'changes'}>()`, `hook.create({ token })` pauses the run, an API route calls `hook.resume(token, data)`; `sleep('7 days')` consumes no compute; each `'use step'` function "runs as its own invocation and retries independently" — [Vercel Workflows concepts](https://vercel.com/docs/workflows/concepts); [Vercel schedules + workflows](https://vercel.com/docs/schedules/workflows).
- `DurableAgent` is deprecated in favour of `WorkflowAgent` from AI SDK v7 — [AI SDK docs](https://ai-sdk.dev/docs/reference/ai-sdk-workflow).
- **Inngest**: 6.1k stars; server and CLI under SSPL with delayed Apache-2.0 publication, SDKs Apache-2.0; self-hosting supported — [GitHub](https://github.com/inngest/inngest). Hobby plan $0 with 50k executions/month — [Inngest pricing](https://inngest.com/pricing). Pro price is reported inconsistently by third parties: $75/month ([Automation Atlas](https://automationatlas.io/answers/inngest-pricing-explained-2026/)) vs $99/month ([BudgetForge](https://www.budgetforge.dev/tools/inngest-pricing-2026)). **AgentKit**: 969 stars, Apache-2.0 — [GitHub](https://github.com/inngest/agent-kit).
- **Trigger.dev**: 16.9k stars, Apache-2.0; "no timeouts"; waitpoints for human-in-the-loop; self-host via Docker Compose or Helm — [GitHub](https://github.com/triggerdotdev/trigger.dev). v4 is GA with waitpoint tokens — [Trigger.dev changelog](https://trigger.dev/changelog/trigger-v4-ga). Third-party pricing summaries: Free with $5/month credit, Hobby $10, Pro $50, plus $0.25 per 10,000 runs and per-second compute — [BudgetForge](https://www.budgetforge.dev/tools/trigger-dev-pricing-2026).
- **Mastra**: 30.0k stars; Apache-2.0 core with a paid Enterprise licence for `ee/` code; graph workflows with suspend/resume, memory, built-in evals and observability — [GitHub](https://github.com/mastra-ai/mastra).
- **Others**: Temporal 24.8k, MIT — [GitHub](https://github.com/temporalio/temporal). Restate 4.8k, "particularly efficient for FaaS deployments" — [GitHub](https://github.com/restatedev/restate). LangGraph.js 3.4k, MIT — [GitHub](https://github.com/langchain-ai/langgraphjs). Vercel AI SDK 28.3k, with `ToolLoopAgent` and `Output.object` structured output — [GitHub](https://github.com/vercel/ai). Cloudflare Agents 6.2k, MIT — [GitHub](https://github.com/cloudflare/agents). OpenAI Agents SDK (TS) 4.1k, MIT, built-in human-in-the-loop — [GitHub](https://github.com/openai/openai-agents-js). Claude Agent SDK (TS) 1.9k, governed by Anthropic's Commercial Terms rather than an open-source licence — [GitHub](https://github.com/anthropics/claude-agent-sdk-typescript).

### Inferences
- **Fit ranking for this stack:** (1) Vercel Workflows, (2) Inngest, (3) Trigger.dev, then the rest.
- Rough cost check for Vercel Workflows: 2,000 leads × ~10 steps × 3 events ≈ 60,000 events a month, i.e. about 10,000 over the included 50,000, or roughly $0.20. This is my arithmetic from the published rates, not a quoted figure.
- The current pattern (a cron route that loops over leads inside 300 s) becomes: cron starts one workflow run per lead; each enrichment or LLM call is a step with its own retry; the founder-review hold becomes a hook. That maps directly onto the existing `OutreachHold` safety rail.
- **Lock-in:** Workflows' managed backend is Vercel-only, but the SDK is Apache-2.0 with a Postgres World, so there is an exit. Inngest's server is SSPL. Trigger.dev is the most portable (fully Apache-2.0) but moves execution off Vercel, which means a second deploy target and env-var set.
- Mastra, LangGraph.js, the OpenAI Agents SDK and the Claude Agent SDK are **agent frameworks**, not durability layers. The scout is a fixed pipeline, so they add abstraction without solving the 300 s problem. The two vendor SDKs also cut against the OpenRouter-only rule.
- Individual steps still obey function limits, so a single long LLM or scraping call must be split or kept under the cap.

### Gaps
- Vercel's pricing page could not be fetched directly; figures are from search summaries of the official docs and should be re-checked. Whether the 50k included events apply per team or per project is not confirmed.
- Inngest Pro price is unresolved ($75 vs $99). Trigger.dev prices are third-party only.
- Restate's licence was not shown on the page read.
- No independent production post-mortems comparing Workflows with Inngest at small scale were found; most comparison posts are low-quality aggregator content.

## 6. Deep-research style agents per lead

### Takeaway
Open deep-research projects are popular but **not reliable enough to feed a scorer unsupervised**: audits find citation accuracy of 40–80% and many unsupported statements, and deeper search can lower factual accuracy. LangChain's `open_deep_research` was archived in August 2026 in favour of the `deepagents` harness. The safe use is narrow: a bounded research step that returns **quoted, URL-backed facts or "not found"**, verified by a deterministic check.

### Cited Findings
- **open_deep_research** (LangChain): 12.7k stars, MIT, Python; **archived 21 Aug 2026**; Deep Research Bench RACE score 0.4344 for its submission (0.4943 with GPT-5) — [GitHub](https://github.com/langchain-ai/open_deep_research).
- **deepagents** (LangChain): 31.7k stars, MIT; JS/TS version exists — [GitHub](https://github.com/langchain-ai/deepagents). **deepagentsjs**: 1.7k stars, MIT — [GitHub](https://github.com/langchain-ai/deepagentsjs).
- **GPT Researcher**: 31.0k stars, Apache-2.0, Python. Claims are about reducing, not eliminating, incorrect facts; "no hallucination metric or accuracy benchmark" on the README; deep research mode ~7–12 minutes and ~$1.30 per report — [GitHub](https://github.com/assafelovic/gpt-researcher).
- **DeerFlow** (ByteDance): 86.1k stars, MIT; "DeerFlow 2.0 is a ground-up rewrite" (launch attention on 28 Feb 2026); now a general "super agent harness" on LangGraph — [GitHub](https://github.com/bytedance/deer-flow).
- **node-DeepResearch** (Jina): 5.3k stars, Apache-2.0, TypeScript-oriented — [GitHub](https://github.com/jina-ai/node-DeepResearch).
- **Reliability evidence**: DeepTRACE (ICLR 2026) audits 9 systems on 303 queries; deep-research configurations reach citation accuracy of only 40–80% and leave many statements unsupported — [Microsoft Research](https://microsoft.com/en-us/research/publication/deeptrace-auditing-deep-research-ai-systems-for-tracking-reliability-across-citations-and-evidence); [arXiv 2509.04499](https://arxiv.org/abs/2509.04499v1).
- A May 2026 benchmark of 14 LLMs cites prior citation-hallucination rates of 11–57% across commercial models and finds that **deeper search lowers factual accuracy** while surface citation metrics stay stable — [arXiv 2605.06635](https://arxiv.org/html/2605.06635).
- Other benchmarks: DeepResearch Bench — [arXiv 2506.11763](https://arxiv.org/pdf/2506.11763); LiveResearchBench — [arXiv 2510.14240](https://arxiv.org/html/2510.14240v4); DRACO (Perplexity, Feb 2026) — [arXiv 2602.11685](https://arxiv.org/html/2602.11685v1); DeepFact claim-level checking (ACL 2026) — [ACL Anthology](https://aclanthology.org/2026.acl-long.1586.pdf).

### Inferences
- A full "research this lead on the open web" agent is the **wrong shape** here. The sources of truth are structured registers the pipeline already queries; open-web search mostly adds noise and privacy risk for named individuals.
- If used at all: fixed allow-list of sources, a hard step budget, an output schema of `{claim, quote, url, retrieved_at}`, a code check that the quote appears in the fetched page, and an explicit "no evidence found" outcome. Anything failing the check is dropped, not shown.
- Runtime (minutes per lead) forces this into a durable workflow step, never a cron loop.
- The star counts (DeerFlow 86k, deepagents 32k) reflect interest in general agent harnesses, not evidence of factual reliability.

### Gaps
- No independent accuracy benchmark was found for the open-source projects specifically; published audits mostly cover commercial systems.
- DeepTRACE's design-recommendation appendix was not read.

## 7. Memory and learning from feedback

### Takeaway
Agent-memory repos are the fastest-growing category, but they target conversational agents. For a batch scorer, the proven low-tech loop is: **thumbs-down → reviewed test case → few-shot example or rule/playbook edit → eval gate**. ACE-style "evolving playbooks" (ICLR 2026) formalise this without fine-tuning and are the most relevant research idea.

### Cited Findings
- **Mem0**: 69.9k stars, Apache-2.0, TypeScript SDK (`npm install mem0ai`). Benchmarks (LoCoMo 92.5, LongMemEval 94.4) are vendor-reported and "reflect Mem0's managed platform, which includes proprietary optimizations not available in the open-source SDK" — [GitHub](https://github.com/mem0ai/mem0).
- **Letta**: 25.6k stars, Apache-2.0 — [GitHub](https://github.com/letta-ai/letta). **Graphiti** (Zep): 33.2k stars, Apache-2.0, Python, requires a graph database (Neo4j, FalkorDB, Neptune) — [GitHub](https://github.com/getzep/graphiti). **LangMem**: 1.8k stars, MIT, Python, tied to LangGraph's store — [GitHub](https://github.com/langchain-ai/langmem). **supermemory**: 31.9k stars, MIT — [GitHub](https://github.com/supermemoryai/supermemory).
- **ACE (Agentic Context Engineering)**, ICLR 2026: contexts as evolving playbooks updated by generation, reflection and curation; +10.6% on agent benchmarks and +8.6% on finance tasks — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618); [ICLR](https://iclr.cc/virtual/2026/poster/10008343). Official code: 1.5k stars, Apache-2.0, Python; claims 91.5% lower latency and 83.6% lower token cost than Dynamic Cheatsheet on online FiNER — [GitHub](https://github.com/ace-agent/ace). Community implementation (kayba-ai): 2.6k stars, Apache-2.0, Python; a "Skillbook" maintained by a Reflector and SkillManager — [GitHub](https://github.com/kayba-ai/agentic-context-engine). Ax lists ACE among its optimisers — [GitHub](https://github.com/ax-llm/ax).
- **Feedback → few-shot**: LangChain's "Self Learning GPTs" logs thumbs up/down and builds few-shot examples from them; the authors note it does not optimise which examples to select — [LangChain blog](https://www.langchain.com/blog/self-learning-gpts). AWS shows the retrieval variant: embed past feedback, retrieve similar cases into the prompt — [AWS ML blog](https://aws.amazon.com/blogs/machine-learning/optimize-query-responses-with-user-feedback-using-amazon-bedrock-embedding-and-few-shot-prompting).
- **Feedback → test cases**: treat every negative rating as a candidate test case and attach the answer the user should have received; add corrections in an annotation queue — [Langfuse](https://langfuse.com/resources/engineering/user-feedback-to-evaluation-datasets).
- **Thumbs alone are weak**: an LLM-derived pipeline that recovers corrections users type expanded actionable signal two to three times — [Arize write-up of OpenAI's approach](https://arize.com/blog/how-openai-turns-user-feedback-into-product-improvements/). A 2026 paper argues user feedback carries signal LLM judges cannot detect — [arXiv 2609.02859](https://arxiv.org/pdf/2609.02859).
- PostHog can now store datasets, scorers, offline evaluations and **trace reviews** via project keys — [PostHog changelog](https://posthog.com/docs/ai-observability/changelog).

### Inferences
- **Do not add a memory service.** Postgres already holds leads, feedback and outcomes. "Memory" here is three tables: reviewed examples, a versioned playbook of rules/lessons, and prompt versions.
- The highest-value change is to capture a **reason** with each thumbs-down (one click from a short list plus optional text). That turns a weak signal into an error-analysis code and a candidate rule.
- A monthly ACE-like pass is feasible in plain TypeScript: an LLM reads the month's disagreements, proposes add/edit/remove bullets for the scorer's playbook, a founder approves, and the Vitest golden set must not regress before it ships. This keeps "thoughts" with the founders, in line with the repo's steps-vs-thoughts rule.
- kNN retrieval of similar past reviewed leads into the motivation prompt is cheap with pgvector, but the 2026 tabular evidence (section 3) says few-shot examples can fight the model's priors, so it needs an A/B on the golden set, not blind adoption.

### Gaps
- No named 2026 production case study was found that documents thumbs-feedback → prompt/rule updates with measured gains for a scoring pipeline.
- Dynamic Cheatsheet's repo and stars were not located.
- Mem0 open-source (as opposed to hosted) benchmark performance is not independently verified.

## 8. Observability and cost tracking

### Takeaway
Two near-zero-effort paths exist and can be combined: **OpenRouter Broadcast** (dashboard setting, no code; streams every call to PostHog, Langfuse and others) and the **AI SDK 7 telemetry integration** with PostHog's span processor (adds per-feature properties). Since PostHog is installed and now has online + offline evals, it is the default; Langfuse is the stronger dedicated tool if deeper prompt/dataset workflows are wanted. Helicone is in maintenance mode.

### Cited Findings
- **OpenRouter Broadcast**: enabled in Settings → Observability; docs list 13 destinations including Langfuse, PostHog, Braintrust, Arize AX, ClickHouse, Datadog, Grafana Cloud, LangSmith, New Relic, Comet Opik, W&B Weave, plus an OTel Collector and Webhook option; richer custom metadata for Langfuse, PostHog and Braintrust is under a "Coming Soon" heading; the management API allows up to 5 destinations per type — [OpenRouter Broadcast docs](https://openrouter.ai/docs/guides/features/broadcast.md); [OpenRouter observability API](https://openrouter.ai/docs/api/api-reference/observability/create-an-observability-destination).
- **PostHog + AI SDK**: install `@posthog/ai@8`, `@ai-sdk/otel`, `@opentelemetry/sdk-node`; create `instrumentation.ts` with `PostHogSpanProcessor` and register the AI SDK telemetry integration; requires Node 22.22+ — [PostHog Vercel AI install docs](https://posthog.com/docs/ai-observability/installation/vercel-ai). SDKs "do not proxy your calls"; spans become `$ai_generation` events — [PostHog docs](https://posthog.com/docs/llm-analytics/installation/vercel-ai).
- **Per-feature cost**: custom properties (`posthogProperties`) attach metadata to generations to "monitor costs by user segments or features" and track prompt versions — [PostHog custom properties](https://posthog.com/docs/ai-observability/custom-properties).
- **PostHog pricing**: generations, spans and traces are billed as ordinary events; first 100k events/month free, then $0.000350/event in the next tier (as summarised by search; verify) — [PostHog AI observability pricing](https://posthog.com/ai-observability/pricing).
- **Serverless caveat**: on Vercel Functions use `flushAt: 1`, `flushInterval: 0` and `captureImmediate` so events are sent before the function exits — [PostHog Vercel docs](https://posthog.com/docs/libraries/vercel).
- **AI SDK 7 telemetry** is callback-based: `registerTelemetry` with `@ai-sdk/otel`; per-call opt-out `telemetry: { isEnabled: false }`; runtime context is excluded unless keys are explicitly included — [AI SDK v7 telemetry docs](https://ai-sdk.dev/v7/docs/ai-sdk-core/telemetry).
- **Langfuse + AI SDK 7**: integration stable as of `@langfuse/vercel-ai-sdk@5.9.0` (26 Jun 2026); on AI SDK v6 the path is `experimental_telemetry` — [Langfuse changelog](https://langfuse.com/changelog/2026-06-26-vercel-ai-sdk-7). Cloud pricing per third-party summaries: Hobby free with 50k units, Core $29/month (100k units, then $8 per 100k, 90-day data access), Pro $199/month — [markaicode](https://markaicode.com/pricing/langfuse-pricing/).
- **Helicone**: 6.3k stars, Apache-2.0 — [GitHub](https://github.com/Helicone/helicone). Acquired by Mintlify on 3 March 2026; "Helicone will continue operating in maintenance mode—security updates, bug fixes, and new models will keep shipping" — [Mintlify](https://mintlify.com/blog/mintlify-acquires-helicone); [Helicone](https://www.helicone.ai/blog/joining-mintlify).
- **OpenLLMetry** (Traceloop): 7.6k stars, Apache-2.0; separate `openllmetry-js` repo — [GitHub](https://github.com/traceloop/openllmetry).

### Inferences
- **Lowest effort, in order:** (1) switch on OpenRouter Broadcast → PostHog (minutes, no deploy) for cost and latency per model; (2) add the AI SDK telemetry integration with a `feature` property (`motivation_classifier`, `rationale`, `condition_judgement`) and the lead id, for per-feature cost and trace drill-down; (3) attach eval results to the same traces.
- The repo already has an `LlmCallLog` model. Keeping it as the system of record and treating PostHog as the viewer avoids lock-in; the lead id is the join key between a trace, a founder review and an outcome.
- The repo's AI SDK major version decides the integration path (v6 `experimental_telemetry` vs v7 `registerTelemetry`). Check before starting.
- Broadcast alone cannot yet carry rich per-feature metadata to PostHog (listed as coming soon), so step (2) is still needed for per-feature splits.
- Lead data contains personal data about named sellers. Any trace export sends prompt text to a third party; redact or hash names and addresses in telemetry, or restrict to metadata only.

### Gaps
- OpenRouter's docs could not be fetched directly; the destination list and metadata limits should be confirmed in the dashboard. Whether Broadcast is free was not confirmed.
- Langfuse and PostHog prices are from search summaries or third parties.
- How `@openrouter/ai-sdk-provider` reports cost fields into AI SDK 7 telemetry was not verified.

## 9. Guardrails against hallucination in scored outputs

### Takeaway
The late-2026 standard is **evidence contracts enforced by code**: every claim carries a verbatim quote and source id, a deterministic check confirms the quote exists in the source, unsupported claims are dropped or the model abstains, and schema failures get one repair attempt before failing loudly. LLM "groundedness judges" are a second line, not the first.

### Cited Findings
- **Verbatim quote check**: a deterministic substring check at commit time — reject any extraction whose quote does not appear verbatim in the source — fixed fabricated quotes that persisted even when citations were requested — [DEV Community](https://dev.to/olivier-coreprose/when-nonfiction-lies-engineering-lessons-from-ai-fabricated-quotes-in-the-future-of-truth-28h7).
- **Exact + fuzzy matching** of extracted quotes against the index, with low-similarity items flagged for human review — [KDnuggets](https://kdnuggets.com/7-ways-to-reduce-hallucinations-in-production-llms).
- **Citation presence ≠ support**: systems must check that citations actually support the claims; "citation drift" is a named failure mode — [Towards Data Science](https://towardsdatascience.com/beyond-rags-building-actually-truthful-ai-harnesses/). Quote-first prompting has its own failure modes — [blog, Mar 2026](https://my-slops.github.io/Blog/posts/2026/03/when-quote-first-fails-5-failure-modes-of-grounded-prompting).
- **Graded abstention**: mixed support → qualified conclusion; weak → tentative; insufficient → abstain. Output contract of quote, source id, date and support rationale, with "insufficient evidence" as the fallback — [DEV Community](https://dev.to/pockit_tools/how-to-reduce-ai-hallucinations-in-production-grounding-rag-and-guardrails-that-actually-work-4j2k).
- **Schema validation with repair (AI SDK)**: `repairText` is the option name in AI SDK 7 (`experimental_repairText` is a deprecated alias); repair runs once when a JSON parse or type-validation error occurs, and if it returns null the `NoObjectGeneratedError` is rethrown; the error exposes raw `text`, `response` and `cause` — [AI SDK error reference](https://ai-sdk.dev/docs/reference/ai-sdk-errors/ai-no-object-generated-error); [ai@7 source](https://app.unpkg.com/ai@7.0.40/files/src/generate-object/generate-object.ts).
- **Why it matters**: even deep-research systems leave many statements unsupported, with citation accuracy of 40–80% — [arXiv 2509.04499](https://arxiv.org/abs/2509.04499v1).
- Hallucination rates drift as models, documents and queries change, so continuous evaluation is needed — [KDnuggets](https://kdnuggets.com/7-ways-to-reduce-hallucinations-in-production-llms).

### Inferences
- For the scout's three LLM steps this translates to: (a) motivation classifier returns `{label, evidence_quote, source_field}` with an allowed `unknown` label, and code verifies the quote is a substring of the input; (b) the rationale may only reference facts present in the structured lead record, checked by matching every number and place name back to the record; (c) the condition judgement must cite the EPC field or listing text it relied on, else `insufficient_evidence`.
- These are **deterministic Vitest assertions**, which makes them the cheapest evals in section 1 and the ones least dependent on label volume.
- This mirrors the repo's existing AVM rule (no valuation without a sale → explicit no-valuation state). The same "abstain as a stored state" pattern should apply to LLM outputs.
- Most sources here are practitioner blogs, not standards; the pattern is consistent across them, which is the evidence, not any one post.

### Gaps
- No authoritative 2026 benchmark quantifying how much quote-verification reduces error for classification-style outputs was found.
- Provider-side citation features (and whether they pass through OpenRouter) were not researched.

## 10. Genuinely new 2026 repositories: what is trending, hype vs production evidence

### Takeaway
What is exploding on GitHub in 2026 is **coding-agent harnesses, agent "skills" and agent memory**, not scoring or eval tooling. In the areas that matter here, the meaningful 2026 events are consolidations and GA releases (Vercel Workflows GA, PostHog offline evals, Langfuse/ClickHouse, promptfoo/OpenAI, Evalite archived, Helicone frozen) rather than breakout new repos. Creation dates could not be verified from the API, so "new in 2026" below rests on GitHub's `created:>2026-01-01` search filter or the project's own statements.

### Cited Findings
- **GitHub search (`created:>2026-01-01`, sorted by stars, viewed 2 Dec 2026)** returned as top TypeScript results: `paperclipai/paperclip` (119k, "open-source app for managing AI agents at work"), `vercel-labs/skills` (41.8k, `npx skills`), `garrytan/gstack` (143k), `colbymchenry/codegraph` (79.4k) and others, all coding-agent tooling — [GitHub search](https://github.com/search?q=created%3A%3E2026-01-01+%22durable%22+OR+%22workflow%22+OR+%22observability%22+agent+language%3ATypeScript+stars%3A%3E1500&type=repositories&s=stars&o=desc).
- **Memory / research repos from a `created:>2026-01-01` search**: `volcengine/OpenViking` (43.1k, "context database for AI agents"), `TencentCloud/TencentDB-Agent-Memory` (31.3k, TypeScript), `jordan-gibbs/hyperresearch` (5.2k, turns Claude Code or Codex into a deep-research agent), `tigerless-labs/agent-memory` (4.1k, Markdown as source of truth) — [GitHub search](https://github.com/search?q=created%3A%3E2026-01-01+%22agent+memory%22+OR+%22prompt+optimization%22+OR+%22deep+research%22+OR+%22entity+resolution%22+stars%3A%3E1000&type=repositories&s=stars&o=desc).
- Trendshift's 2026 weekly and monthly lists are dominated by agent-skill collections and harnesses — [Trendshift, Aug 2026](https://trendshift.io/monthly/2026/8). A November 2026 roundup describes the trend as "agents grow memory, workspaces, and safety boundaries" — [shareuhack](https://www.shareuhack.com/en/posts/github-trending-weekly-2026-11-07).
- **2026 releases with production evidence**: Vercel Workflows GA with 100M+ runs and 1,500+ customers — [Vercel blog](https://vercel.com/blog/a-new-programming-model-for-durable-execution). GEPA's "50+ production uses" list (repo predates 2026; `optimize_anything` API is newer) — [GitHub](https://github.com/gepa-ai/gepa). DeerFlow 2.0 rewrite (Feb 2026) at 86.1k stars — [GitHub](https://github.com/bytedance/deer-flow). TabICLv2 checkpoints dated 12 Feb 2026 (ICML 2026) — [GitHub](https://github.com/soda-inria/tabicl). PostHog offline evals GA 26 Nov 2026 — [PostHog changelog](https://posthog.com/docs/ai-observability/changelog). Phoenix "Evals as Tests" for Vitest/Jest, 26 Jun 2026 — [Phoenix release notes](https://arize.com/docs/phoenix/release-notes/06-2026/06-26-2026-eval-ci-pytest-vitest-jest.md). Langfuse v4 and a Langfuse AI Gateway are advertised on its site — [Langfuse](https://langfuse.com/resources/engineering/migrate-from-promptfoo).
- **2026 consolidation**: Langfuse → ClickHouse (Jan 2026) — [GitHub](https://github.com/langfuse/langfuse); Helicone → Mintlify, maintenance mode (3 Mar 2026) — [Mintlify](https://mintlify.com/blog/mintlify-acquires-helicone); promptfoo → OpenAI (announced 9 Mar 2026) — [OpenAI](https://openai.com/index/openai-to-acquire-promptfoo/); `open_deep_research` archived (21 Aug 2026) — [GitHub](https://github.com/langchain-ai/open_deep_research); Evalite archived (9 Nov 2026) — [GitHub](https://github.com/mattpocock/evalite).
- A matcher study released code in 2026: `Jantory/llm-trained-matcher` — [arXiv 2607.24688](https://arxiv.org/pdf/2607.24688).

### Inferences
- **Hype:** the six-figure star counts on 2026 coding-agent skill/harness repos say nothing about scoring accuracy. Agent-memory repos with tens of thousands of stars are solving chat-agent recall, not batch lead scoring; none showed independent production reports in what was read.
- **Real:** Vercel Workflows (usage numbers), GEPA (named adopters, ICLR oral), PostHog offline evals and Langfuse experiments (shipping products with docs), Splink 5 / `uk_address_matcher` (government-maintained, peer-reviewed).
- **Tool-risk lesson of 2026:** four of the tools named in the brief changed owner or were archived within the year. Prefer tools that degrade gracefully — plain Vitest tests, Postgres tables, OpenTelemetry spans — over a single eval or observability platform.
- Some star figures returned by GitHub search (several repos above 100k within a year) look inflated relative to historic norms; they are reported as displayed and were not cross-checked.

### Gaps
- **Creation dates and star-growth curves could not be verified** (GitHub API blocked; star-history, OSS Insight and Trendshift not directly fetchable; GitHub search rate-limited after three queries). Topic-filtered searches for `llm-evaluation`, `prompt-optimization`, `entity-resolution` and `llm-observability` repos created in 2026 all failed with HTTP 429, so a genuinely new, relevant eval/ER repo may have been missed.
- No new-in-2026 TypeScript eval framework with clear traction was identified to replace Evalite.
- No Hacker News threads were read for independent production sentiment.
