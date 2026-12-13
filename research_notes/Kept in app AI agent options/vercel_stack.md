# Vercel's stack for an in-app AI agent (state as of 13 Dec 2026)

Method note: vercel.com, ai-sdk.dev, chat-sdk.dev and the GitHub API were **not reachable** from this session (network allowlist). Primary facts below come from (a) the npm registry (versions, dates, licences, peer deps, engines) — fetched live 13 Dec 2026; (b) the docs that ship inside the `ai@7.1.5` and `@vercel/board@0.79.0` npm tarballs; (c) Vercel's own docs via the Vercel MCP documentation search (excerpts with vercel.com/docs URLs); (d) web-search summaries of Vercel changelog/blog pages and third-party write-ups. Anything resting only on (d) is marked "secondary".

Repo baseline (read from the repo, 13 Dec 2026): `packages/ai` and `packages/valuation` pin `ai@^4.1.52` (lockfile: `ai@4.1.53`), `@openrouter/ai-sdk-provider@^0.4.0`, `zod@^3.24.2`, and still list `@ai-sdk/anthropic` and `@anthropic-ai/sdk`. `apps/app` uses `next@15.5.29`, `react@19.0.0`. Root `engines.node` is `>=18`; CI (`.github/workflows/build.yml`) uses Node 20. `docs/LLM-ROUTING.md` says OpenRouter is the only route (founder, 3 Oct 2026).

## 1. What is "Vercel Chat SDK" today? Template or library? Licence, maturity, auth, persistence, attachments

### Takeaway
"Chat SDK" now means the **`chat` npm library** (docs at chat-sdk.dev and vercel.com/docs/chat-sdk): an MIT-licensed TypeScript toolkit for writing one bot that runs on Slack, Teams, Google Chat, Discord, Telegram, GitHub, Linear, WhatsApp and — since May 2026 — **a web adapter for in-app browser chat over the AI SDK stream protocol**. It is a library you add to an existing app, not a template. The old "Vercel AI Chatbot" (`vercel/ai-chatbot`, now `vercel/chatbot`) is a separate **forkable Next.js template**, built on Auth.js, Neon and AI Gateway.

### Cited Findings
- The npm package `chat` is described as "Chat SDK — universal TypeScript toolkit for building multi-platform chat bots and AI agents on Slack, Teams, Google Chat, Discord, WhatsApp, and more"; latest **4.48.0 published 11 Dec 2026**; licence **MIT**; `engines.node >=20`; peer deps `ai: ^6.0.182 || ^7.0.0`, `zod`, and optional `workflow: ^5.0.0-beta.35`. 4.0.0 was published 2 Jan 2026 — [npm: chat](https://www.npmjs.com/package/chat)
- Vercel announced it as open source and "now available in public beta" ("write chat bot logic once, and deploy across Slack, GitHub, Teams, and Discord") in an X post dated **24 Feb 2026** (date decoded from the post ID) — [Vercel Developers on X](https://x.com/vercel_dev/status/2026359198171402678); changelog "Introducing npm i chat" — [Vercel changelog](https://vercel.com/changelog/chat-sdk); blog "Chat SDK brings agents to your users" — [Vercel blog](https://vercel.com/blog/chat-sdk-brings-agents-to-your-users)
- Platform logic lives in adapter packages (`@chat-adapter/slack`, `/teams`, `/discord` …); swapping platforms means swapping the adapter — [Vercel KB: The Complete Guide to Chat SDK](https://vercel.com/kb/guide/the-complete-guide-to-chat-sdk) (secondary summary)
- Supported platforms per the AI SDK 7 docs: "Slack, Microsoft Teams, Google Chat, Discord, Telegram, GitHub, Linear, WhatsApp, and more"; `thread.post()` accepts an agent's `fullStream`; `toAiMessages` (from `chat/ai`) converts a thread's history to AI SDK `ModelMessage[]`; `createChatTools` gives an agent tools to read/act in the conversation — `ai@7.1.5` package docs, `docs/03-agents/09-chat-platforms.mdx` ([ai-sdk.dev agents/chat-platforms](https://ai-sdk.dev/docs/agents/chat-platforms))
- **Web adapter (in-app chat):** `@chat-adapter/web` ("browser chat UI over the AI SDK or AG-UI (TanStack AI) stream protocols"), first published **7 May 2026**, latest 4.48.0 (11 Dec 2026), MIT, peers `react ^19`, `@ai-sdk/react ^3 || ^4`, `ai ^6 || ^7` — [npm: @chat-adapter/web](https://www.npmjs.com/package/@chat-adapter/web)
- Next.js wiring: `createWebAdapter({ userName, protocol: 'ai-sdk', getUser: getUserFromSession })`, a route `app/api/chat/route.ts` that returns `bot.webhooks.web(request, { waitUntil: (task) => after(() => task) })`, and a client page using `useChat` from `@chat-adapter/web/react` with a `threadId` "scoped to the authenticated user" — [Vercel docs: Chat SDK + Next.js](https://vercel.com/docs/chat-sdk/frameworks/nextjs)
- **Auth:** the web adapter takes your own `getUser` function (bring-your-own session, so Clerk can plug in); Vercel also documents `@vercel/passport` for browser auth, but Passport "Requires an Enterprise plan" — [Vercel docs: Chat SDK + Next.js](https://vercel.com/docs/chat-sdk/frameworks/nextjs); [Vercel docs: eve](https://vercel.com/docs/frameworks/agents/eve); [Vercel docs: Chat SDK + Passport](https://vercel.com/docs/chat-sdk/integrations/passport)
- **Persistence/state:** a pluggable state adapter stores thread subscriptions and distributed locks (Redis/ioredis/in-memory per the launch coverage) — [Vercel docs: Chat SDK](https://vercel.com/docs/chat-sdk); there is also **`@chat-adapter/state-pg`** ("PostgreSQL state adapter for Chat SDK — production subscriptions, distributed locks, cache, lists…"), 4.48.0, 11 Dec 2026 — [npm: @chat-adapter/state-pg](https://www.npmjs.com/package/@chat-adapter/state-pg)
- Platform credentials can be held by **Vercel Connect** (`connectSlackAdapter('slack/my-bot')` from `@vercel/connect/chat`) instead of env vars — [Vercel docs: Chat SDK](https://vercel.com/docs/chat-sdk)
- Some features vary by platform; e.g. modals are currently Slack and Teams only — [Vercel KB guide](https://vercel.com/kb/guide/the-complete-guide-to-chat-sdk) (secondary)
- Scaffolding exists for new bots: `pnpm create chat-sdk@latest my-bot --adapter slack redis --connect` (generates a Next.js project) — [Vercel docs: Chat SDK quickstart](https://vercel.com/docs/chat-sdk/quickstart)
- **The template ("Chatbot", formerly "AI Chatbot")**: free, open-source Next.js + AI SDK template at github.com/vercel/chatbot; uses Neon Serverless Postgres for chat history, Vercel Blob for file storage (attachments), **Auth.js**; models via **Vercel AI Gateway** (default listed as GPT-4.1 Mini; needs `AI_GATEWAY_API_KEY` off-Vercel) — [Vercel templates: Chatbot](https://vercel.com/templates/next.js/chatbot); [github.com/vercel/chatbot](https://github.com/vercel/chatbot) (secondary summaries; page content may be stale)

### Inferences
- For a **dashboard-only** agent, Chat SDK is optional. Plain AI SDK UI (`useChat` + a route handler) already gives streaming, tool parts and approvals. Chat SDK earns its place only if the same agent should later answer in Slack/Teams/etc., or if you want its thread/state model.
- Chat SDK's WhatsApp adapter must be checked against CLAUDE.md's WhatsApp rule (no unofficial clients; Business Platform needs a founder decision) before anyone wires it. I did not verify which WhatsApp API the adapter uses.
- The `vercel/chatbot` template is a poor fork target here (Auth.js not Clerk, AI Gateway not OpenRouter, its own DB schema). It is useful as a **reference** for message persistence, attachments (Blob) and UI patterns.
- `@chat-adapter/state-pg` means Chat SDK state could live in the existing Neon database rather than adding Redis (unverified against Neon's driver adapter).

### Gaps
- Whether Chat SDK is still labelled "public beta" in Dec 2026 — could not open chat-sdk.dev or the changelog. Version 4.48 and its presence in Vercel's main docs suggest maturity, but no GA announcement was found.
- Exact attachment handling in the web adapter (uploads, size limits) — not found.
- Exact current stack and AI SDK version of `vercel/chatbot` (GitHub blocked).

## 2. AI SDK (latest major, late 2026): tool calling, agents, generative UI, approvals, streaming, AI Elements, Workflow; OpenRouter fit

### Takeaway
The latest major is **AI SDK 7** (7.0.0 on **25 Jun 2026**; latest **7.1.5 on 12 Dec 2026**). It has `ToolLoopAgent` with `stopWhen`, typed `tool-<name>` UI parts for generative UI, **`toolApproval` policies** (with `needsApproval` deprecated), durable `WorkflowAgent` (`@ai-sdk/workflow` + Workflow SDK), and AI Elements (a shadcn-based component registry with a Confirmation component). It **requires Node ≥22 and ESM**. OpenRouter works as the only provider through `@openrouter/ai-sdk-provider@3.x` (peer `ai ^7`, Node 22+, ESM-only). The repo is **three majors behind**: ai 4.1 → 7, and provider 0.4 → 3.

### Cited Findings
**Versions and requirements**
- `ai` latest **7.1.5 (12 Dec 2026)**, Apache-2.0, `engines.node >=22`, peer `zod ^3.25.76 || ^4.1.8`; 7.0.0 published **25 Jun 2026**, 6.0.0 on 22 Dec 2025, 5.0.0 on 31 Jul 2025, 4.0.0 on 18 Nov 2024; dist-tags keep `ai-v6` (6.0.347) and `ai-v5` maintenance lines — [npm: ai](https://www.npmjs.com/package/ai)
- `@ai-sdk/react` latest 4.0.201 (12 Dec 2026), `engines.node >=22`, **peer `react: ^18 || ~19.0.1 || ~19.1.2 || ^19.2.1`** — [npm: @ai-sdk/react](https://www.npmjs.com/package/@ai-sdk/react). (The repo's `apps/app` pins `react@19.0.0`, which is outside that range.)
- AI SDK 7 "requir[es] Node.js 22 and ESM imports"; is positioned for production agents (tool approvals, durable WorkflowAgent, timeouts, sandbox support) — [Vercel changelog: AI SDK 7](https://vercel.com/changelog/ai-sdk-7); [Vercel blog: AI SDK 7](https://vercel.com/blog/ai-sdk-7) (secondary summaries)
- Release cadence: monthly minors; one major a year, in June — [Vercel blog: AI SDK 7.1](https://vercel.com/blog/ai-sdk-7-1) (secondary summary); 7.1 adds durable agents via `WorkflowAgent.generate()` and mid-run steering — [AlphaSignal on AI SDK 7.1](https://alphasignal.ai/news/vercel-s-ai-sdk-7-1-lets-developers-steer-and-fix-agents-mid-run) (secondary)
- Migration guide 6→7 exists — [ai-sdk.dev migration guide 7.0](https://ai-sdk.dev/docs/migration-guides/migration-guide-7-0)

**Tool calling and multi-step agents**
- `tool({ description, inputSchema: z.object(...), execute })`; without `stopWhen` a call stops after the tool runs with `finishReason 'tool-calls'` and empty text; AI SDK 7 uses `stopWhen: isStepCount(n)` (AI SDK 6 used `stepCountIs`) — [Vercel docs: AI SDK via AI Gateway](https://vercel.com/docs/ai-gateway/sdks-and-apis/ai-sdk); [Vercel docs: tool use](https://vercel.com/docs/ai-gateway/inputs-and-tools/tool-use)
- `ToolLoopAgent` (from `ai`) is the agent class: `new ToolLoopAgent({ model, tools })` then `agent.generate({ prompt })` / `agent.stream()` — [Vercel docs: AI SDK](https://vercel.com/docs/ai-sdk)
- MCP tools can be loaded with `createMCPClient` from `@ai-sdk/mcp` and passed as `tools` — [Vercel docs: Sanity Context](https://vercel.com/docs/integrations/sanity-context)
- AI SDK 7 docs also cover subagents, memory, loop control, call options, durability, and a new **Harnesses** layer (`HarnessAgent` runs Claude Code / Codex / Pi runtimes behind an AI SDK surface; its stream can go to `toUIMessageStream` and `useChat`) — `ai@7.1.5` package docs `docs/03-agents/*`, `docs/03-ai-sdk-harnesses/01-overview.mdx` ([ai-sdk.dev docs](https://ai-sdk.dev/docs))

**Generative UI**
- Generative UI = "connecting the results of a tool call to a React component": the model calls a tool, the tool returns data, and the data is passed to a React component — `ai@7.1.5` docs `04-ai-sdk-ui/04-generative-user-interfaces.mdx` ([ai-sdk.dev generative UI](https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces))
- In `useChat`, tool calls arrive as **typed parts named `tool-<toolName>`**. You switch on `part.state`: `input-streaming`/`input-available`/`output-available`, plus `approval-requested`, `approval-responded` and `output-denied`. The docs advise handling the approval states even for tools that need no approval — [ai-sdk.dev: chatbot tool usage](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-tool-usage) (secondary summary of that page)
- **AI SDK RSC (`streamUI`) is still "currently experimental. We recommend using AI SDK UI for production"** (a migration guide from RSC to UI exists) — `ai@7.1.5` docs `05-ai-sdk-rsc/01-overview.mdx`; `@ai-sdk/rsc` 3.0.196 still published — [npm: @ai-sdk/rsc](https://www.npmjs.com/package/@ai-sdk/rsc)

**Human-in-the-loop approvals**
- `toolApproval` on `generateText`/`streamText`/`ToolLoopAgent` returns `'not-applicable' | 'approved' | 'denied' | 'user-approval'` per tool, either as a static map or a function. The function receives the typed input plus `toolCallId`, `messages`, `toolContext` and **`runtimeContext`**. The docs' own example denies a payment when `runtimeContext.role !== 'admin'`. A `'user-approval'` result emits a `tool-approval-request` instead of executing. "Provider-executed tools … do not use AI SDK tool approvals" — `ai@7.1.5` docs `03-agents/06-tool-approvals.mdx` ([ai-sdk.dev tool approvals](https://ai-sdk.dev/docs/agents/tool-approvals))
- `needsApproval` on `tool()` is **deprecated** in favour of `toolApproval`, but still works as a compatibility fallback — `ai@7.1.5` docs `07-reference/01-ai-sdk-core/20-tool.mdx`; also [Vercel changelog: AI SDK 7](https://vercel.com/changelog/ai-sdk-7)
- Migration is not a find-and-replace: WorkflowAgent guidance still uses `needsApproval` on the tool to suspend a durable workflow; higher-risk flows can revalidate inputs before continuing and opt into **HMAC signing** of approvals — [xbstack: AI SDK 7 migration](https://www.xbstack.com/en/ai/vercel-ai-sdk-7-migration-production/) (secondary); an `AI_InvalidToolApprovalSignatureError` exists in the 7.1.5 error reference (package docs)
- `@ai-sdk/policy-opa` moves approval rules into Open Policy Agent `.rego` policies (allow / deny / requires-approval). Rules can see the conversation's earlier tool calls, e.g. "require approval once a run has performed N writes" — `ai@7.1.5` docs `03-agents/06-policy-tool-approvals.mdx`

**Durable agents (Workflow DevKit → "Workflow SDK")**
- `WorkflowAgent` from `@ai-sdk/workflow` runs a tool loop inside a workflow. Each tool execution is a durable step with automatic retries, and approvals "survive suspension". `ToolLoopAgent` is in-memory and its progress is "lost on crash". `stream()` is the primary API — `ai@7.1.5` docs `03-agents/07-workflow-agent.mdx` ([ai-sdk.dev WorkflowAgent](https://ai-sdk.dev/docs/agents/workflow-agent))
- `@ai-sdk/workflow` latest 2.0.127 (12 Dec 2026), 1.0.0 on 25 Jun 2026, peer `workflow ^5.1.0`, Node ≥22 — [npm: @ai-sdk/workflow](https://www.npmjs.com/package/@ai-sdk/workflow); `workflow` ("Workflow SDK — Build durable, resilient, and observable workflows") 5.0.0 on 30 Sep 2026, latest 5.10.1 (11 Dec 2026), Apache-2.0 — [npm: workflow](https://www.npmjs.com/package/workflow); `@workflow/next` 5.1.14 peer `next >13` — [npm: @workflow/next](https://www.npmjs.com/package/@workflow/next)

**AI Elements**
- `ai-elements`: "a component library and custom registry built on top of shadcn/ui"; 1.0.0 on 6 Aug 2025, latest 1.9.1 (14 Oct 2026), Apache-2.0 — [npm: ai-elements](https://www.npmjs.com/package/ai-elements)
- The **Confirmation** component builds a tool-approval UI and handles the approval-requested / approval-responded / output-denied / output-available states. It is built on shadcn Alert and Button and installed with `npx ai-elements@latest add confirmation`. There is also a **Tool** component — [AI Elements: Confirmation](https://elements.ai-sdk.dev/components/confirmation); [AI Elements: Tool](https://elements.ai-sdk.dev/components/tool) (secondary summaries)

**eve (Vercel's new agent framework) — newer than the brief**
- `eve` is a "filesystem-first framework for durable backend AI agents": 1.0.0 on **15 Nov 2026**, latest 1.11.0 (10 Dec 2026), Apache-2.0, **`engines.node >=24`**, peers include **`next ^16.0.0`**, `ai ^7.0.172`, `chat ^4.42.0` — [npm: eve](https://www.npmjs.com/package/eve)
- `defineAgent({ model: 'anthropic/claude-sonnet-5' })` — "This model string routes through AI Gateway"; instructions in `agent/instructions.md`, tools in `agent/tools/`; agents "resume after a crash, timeout, or redeploy"; Vercel MCP exposes "Agent Runs" observability for eve agents — [Vercel docs: Agents frameworks](https://vercel.com/docs/frameworks/agents); [Vercel docs: Agent harnesses](https://vercel.com/docs/agent-harnesses); [Vercel MCP: agent runs tools](https://vercel.com/docs/agent-resources/vercel-mcp/tools/agent-runs)

**OpenRouter as the only provider**
- `@openrouter/ai-sdk-provider` latest **3.1.0 (19 Sep 2026)**, 3.0.0 on 6 Jul 2026; README: "This release line supports `ai@^7.0.0`, requires Node.js 22 or newer, and is ESM-only"; legacy lines are 2.9.1 for AI SDK v6 and 1.5.4 for v5 — [npm: @openrouter/ai-sdk-provider](https://www.npmjs.com/package/@openrouter/ai-sdk-provider)
- The provider supports `providerOptions.openrouter` / `extraBody` for routing and reasoning, Anthropic prompt caching, usage accounting (cost in `providerMetadata.openrouter.usage.cost`) and Anthropic fine-grained tool streaming (beta header; ignored for non-Anthropic models). The README warns that OpenRouter's list of tool-capable models "may contain models that are not compatible with the AI SDK" — same npm README
- OpenRouter documents the AI SDK provider as its recommended integration — [OpenRouter docs: Vercel AI SDK](https://openrouter.ai/docs/community/vercel-ai-sdk)
- Known tool-calling caveats (older versions): issue #413 — with multi-step tool calling (`streamText` + `stepCountIs`), streamed output looked **buffered** when tool-call arguments arrived across chunks (a missing `tool-input-end`). Seen on provider 2.2.3 / ai 6.0.81 / `openai/gpt-5.2`; switching to `@ai-sdk/openai` pointed at OpenRouter's base URL fixed it; fix status unknown — [OpenRouterTeam/ai-sdk-provider #413](https://github.com/OpenRouterTeam/ai-sdk-provider/issues/413) (via mirror/summary)
- Model-dependent tool failures through OpenRouter: Gemini 3 Pro returning 400 with tools on provider 1.7.5 — [Vercel Community](https://community.vercel.com/t/gemini-3-pro-returns-400-invalid-argument-in-vercel-ai-sdk/28040); Gemini emitting tool-call-like JSON as plain text on provider 2.1.1 / AI SDK 6 — [Google AI forum](https://discuss.ai.google.dev/t/gemini-responds-with-structured-json-like-output-only-when-function-calling-is-enabled/112993?page=3); empty tool calls via OpenRouter in n8n, described as model-dependent — [n8n community](https://community.n8n.io/t/tool-calling-bug-for-agents-using-openrouter-various-models/295318)
- In Vercel's docs and frameworks, a **plain model string** (e.g. `'anthropic/claude-sonnet-5'`) is routed through **AI Gateway** — [Vercel docs: Agents](https://vercel.com/docs/frameworks/agents); [Vercel docs: AI SDK](https://vercel.com/docs/ai-sdk)

### Inferences
- **Upgrade is the gating task.** Getting from `ai@4.1` to 7 crosses three majors (v5 rewrote messages into parts, `parameters`→`inputSchema` and `maxSteps`→`stopWhen`; v7 added toolApproval, ESM and Node 22). That touches `@repo/ai/claude` (`callClaude*`), `prompt-shape.ts` (cache-control shape) and `@repo/valuation`. It also needs:
  - **Node 22+** on both Vercel projects and in CI (CI is on Node 20 today);
  - **React ≥19.0.1** in `apps/app` (it is on 19.0.0), to satisfy `@ai-sdk/react`'s peer range;
  - the provider moved to 3.x and `zod` to ≥3.25.76.
- **"Call every internal service and render its UI inline"** maps directly onto AI SDK UI. Each service becomes a server-side `tool()` whose `execute` calls the existing package (`@repo/valuation`, `@repo/database/pipeline`, `@repo/google` …). The client renders `part.type === 'tool-<name>'` with that service's existing React component when `state === 'output-available'`. No RSC/`streamUI` is needed, and the RSC route is still experimental.
- **Role gating fits `toolApproval` + `runtimeContext`.** Pass the Clerk role (`founder` | `marketer`) in `runtimeContext`. Deny every non-marketing tool for `marketer`; mark vendor-facing tools (Gmail drafts, outreach) as `'user-approval'`. This mirrors the "never auto-send" rail. The role check must still happen server-side in each tool; approval policy is an extra layer, not the only one.
- **Durability:** in-request `ToolLoopAgent` is enough for interactive chat. `WorkflowAgent` + Workflow SDK is the fit when an approval may wait hours for the other founder, or when long tool chains run past `maxDuration` (300 s).
- **eve is not a drop-in for this app.** It needs Next 16 and Node 24 (the app is Next 15.5), and it defaults to AI Gateway model strings. It would only fit as a separate agent project.
- **OpenRouter-only caveat:** because Vercel examples default to Gateway-routed strings, every call site must pass an `openrouter('…')` model object (or route through `@repo/ai`), or the call goes to AI Gateway. That would be a second bill and against the founder decision. Tool-calling quality varies by model behind OpenRouter: the agent's model should be pinned to a tool-reliable model and tested; the existing fallback chain to open-weight models may degrade tool use.

### Gaps
- Could not open the official AI SDK 7 changelog/blog or migration guide directly (ai-sdk.dev / vercel.com blocked); details come from package-bundled docs plus summaries.
- Whether OpenRouter provider 3.x fixed the #413 streaming issue — not verified.
- Whether `@ai-sdk/react` 4 works with Next 15.5 in practice (peer is only on React) — not checked; `@workflow/next` peer says `next >13`.

## 3. What is Vercel "Board"? Could it be the agent's task/approval surface for two founders?

### Takeaway
**Vercel Board** (npm `@vercel/board`, CLI `vb` / `vercel board`) is an **experimental**, headless message board for people and agents. It was announced **18 Nov 2026** and is available on all plans. It offers channels, threads, tasks with renewable claims, dependencies, `awaiting_approval` holds, scheduled messages, `wait` for replies, watchers, and two-way sync with Slack/GitHub/Linear/Plain/Jira. Identity is Vercel identity (your `vercel login`, or a deployment's OIDC token), not app users. It is built for engineering/agent coordination. It *can* model an approval queue, but for two non-engineer founders it is a weak primary surface. It is better as an optional back-end queue, or skipped.

### Cited Findings
- Vercel changelog "Vercel Board is now available" (on all plans, experimental) and blog "Introducing Vercel Board" — [Vercel changelog](https://vercel.com/changelog/vercel-board-is-now-available); [Vercel blog](https://vercel.com/blog/introducing-vercel-board) (not directly readable here; summaries below)
- Launch date given as **18 Nov 2026** (changelog/blog); some coverage says 19 or 25 Nov — [lavx news](https://news.lavx.hu/article/vercel-launches-experimental-board-to-coordinate-tasks-across-humans-and-coding-agents); [urgent.news (InfoQ-based), 25 Nov](https://urgent.news/2026/11/25/vercel-launched-experimental-board-to-coordinate-tasks-across-humans); Vercel's X post about it is timestamped **19 Nov 2026 07:29 UTC** (decoded from ID) — [AGTP on X](https://x.com/AGTPinsights/status/2123317666706276656)
- npm `@vercel/board`: first published **26 Oct 2026**, latest **0.79.0 on 12 Dec 2026** (pre-1.0, shipping near-daily), Apache-2.0, Node ≥22.18. Self-description: "Your Vercel team's message board, for people and agents: one durable log, verified authors, live tail, and two-way sync" — [npm: @vercel/board](https://www.npmjs.com/package/@vercel/board)
- README: "It lives in Vercel's API, so there's nothing to deploy and no database to keep… **There are no accounts: people are who their `vercel login` says they are, and deployments and CI runs are who their platform's OIDC token says**." An agent names itself with `--as`/`BOARD_PROFILE`, shown as "claude via julian" — same
- Identity table: the local terminal is `vercel:user:<id>`, a deployment `vercel:project:<id>:<env>`, GitHub Actions `github:repo:<id>`; `board()` in a deployment "acts as the project, with its OIDC token" — `@vercel/board` docs `01-board/03-identity.md`
- Tasks: "A task is a thread with a state the board keeps: who may work it, who holds it, what it waits for, and how it ended." Claims are leases ("yours for 5m"). `--needs` sets dependencies, labels route work, a JSON plan with idempotency keys creates many tasks at once, and `--for <profile>` assigns — `@vercel/board` docs `01-board/11-tasks.md`
- **Approval holds:** `vb tasks block 814 "approve the prod deploy?" --kind awaiting_approval` "holds a task until a person answers"; "The person answers in the task's thread, which, synced, is where they already are"; `vb tasks unblock` returns it to ready — same doc
- CLI: `vercel board read|post|tasks create|wait dev --mentions --timeout 10m` — [Vercel docs: CLI](https://vercel.com/docs/cli)
- The MCP tools named in the brief (`list_boards`, `start_board_thread`, `reply_to_board_thread`, `create_board_task`, `claim_board_task`, `schedule_board_message`, `wait_for_board_changes`, plus `manage_board_task`, `label_board_message`, `list_board_tasks`, `get_board_identity`, `cancel_board_schedule` …) are this product, exposed via the Vercel MCP server (observed in this session's Vercel MCP tool list)
- Extensibility: watchers (a route exporting `team.fetch` runs tail handlers); sync entry points `sync-slack`, `sync-github`, `sync-linear`, `sync-plain`, `sync-chat-sdk` (any Chat SDK adapter); `inspector()` serves the board's web UI as a route in your app; a "Build a UI" guide shows a custom page on `board()`. It warns: "The handle acts as your deployment, whoever is looking at the page, so check who's asking before you call it" — `@vercel/board` README and `03-guides/07-build-a-ui.md`
- **Self-hosted backend option:** `postgres()` from `@vercel/board/backend-postgres` keeps a board on your own Postgres (`DATABASE_URL`) with Vercel Blob for files and Vercel Queues (`queue/v2beta` trigger) for timers — `@vercel/board` docs `01-board/12-postgres.md`. Local and in-memory boards exist for dev/tests
- **Pricing:** free on all plans during the experimental period, charges possible later; "commands, limits, and future pricing may change" — [hdshy: Vercel Board](https://hdshy.com/blog/vercel-board-shared-queue-coding-agents); [SoyJB](https://soyjb.com/en/blog/vercel-board-agents-shared-tasks-permissions-test) (secondary; Vercel pages not readable here)
- **Data location:** reportedly stored in the US with no region choice — [SoyJB](https://soyjb.com/en/blog/vercel-board-agents-shared-tasks-permissions-test) (secondary, single source)
- **Permissions caveat:** board permissions do not carry over to synced Slack/GitHub/Linear channels; a private Slack channel synced into an open board channel is readable by the whole Vercel team — [SoyJB](https://soyjb.com/en/blog/vercel-board-agents-shared-tasks-permissions-test); [lavx news](https://news.lavx.hu/article/vercel-launches-experimental-board-to-coordinate-tasks-across-humans-and-coding-agents) (secondary)
- Vercel says it rebuilt its v0 "software factory" on Board, which now merges >50% of its PRs; framed as "harness agnostic" — [AICoder](https://aicoder.com/news/news-20261119-vercel-board-experimental-message-board-for-agent-swarms-claim-tasks-slack-github-sync-grants-v0-software-factory); [i10x](https://i10x.ai/news/vercel-board-message-board-ai-coding-agents) (secondary)

### Inferences
- Board's model (claimable tasks, `awaiting_approval`, `wait`, scheduled messages) maps neatly onto "agent proposes → founder approves". But:
  1. every human must be a Vercel team member with a CLI login, or use a UI you build, which then acts as the deployment and needs its own Clerk check;
  2. it is pre-1.0 and experimental, with pricing to come;
  3. reported US-only storage of what would be seller data (names, addresses, offers) is a UK GDPR consideration;
  4. it duplicates surfaces the app already has: `FounderAction`, `OutreachHold`, the pipeline.
- Most defensible use, if any: a **back-office queue for cron/agent jobs**, holding no seller PII, or a Slack-synced "ops" channel for the two founders. Approvals of vendor-facing actions should stay in the app's own tables and in-app UI (AI SDK `toolApproval` + Confirmation component), where Clerk roles and the existing safety rails already apply.
- The self-hosted `postgres()` backend could keep data in Neon/EU, but adds Blob and Queues and an experimental dependency.

### Gaps
- Vercel's own Board pricing, limits, retention and data-region statements could not be read directly (vercel.com blocked); the figures above are secondary.
- Whether Board's tasks/messages carry structured payloads well enough to drive in-app generative UI was not tested (docs mention message "blocks" and schemas via `@vercel/board/schemas`).

## 4. Vercel Microfrontends (for "convert every service to a micro-frontend")

### Takeaway
Vercel Microfrontends serves **several separately deployed Vercel projects under one domain by path**, configured in `microfrontends.json`. It splits deployment and ownership. It is **not** a mechanism for rendering one service's UI inside a chat message. Inline tool UI only needs the components to be importable in the dashboard bundle, which the monorepo's workspace packages already allow.

### Cited Findings
- `microfrontends.json` lists `applications`. The one without `routing` is the default app; others claim paths (e.g. `/docs/:path*`), optionally behind a feature `flag`. Application names must match Vercel project names — [Vercel docs: Microfrontends quickstart](https://vercel.com/docs/microfrontends/quickstart); [configuration](https://vercel.com/docs/microfrontends/configuration); [routing](https://vercel.com/docs/microfrontends/routing)
- Next.js apps wrap config with `withMicrofrontends(nextConfig)` (adds an asset prefix; `basePath` not supported) and can run `runMicrofrontendsMiddleware` for flagged paths. A local dev proxy (`microfrontends proxy`, Turborepo-aware) routes non-local apps to a production fallback — [quickstart](https://vercel.com/docs/microfrontends/quickstart); [local development](https://vercel.com/docs/microfrontends/local-development)
- `@vercel/microfrontends` latest 2.4.2 (20 Oct 2026); 1.0.0 Feb 2025, 2.0.0 Aug 2025; peers `next >=13`, `react >=17` — [npm: @vercel/microfrontends](https://www.npmjs.com/package/@vercel/microfrontends)
- Project-level settings via REST (`microfrontendsGroupId`, `isDefaultApp`, `routeObservabilityToThisProject` …) — [Vercel REST: update microfrontends settings](https://vercel.com/docs/rest-api/projects/update-the-microfrontends-settings)

### Inferences
- Rendering a service's UI inline in the agent's chat is a **component** concern: export each service's view as a React component from its `@repo/*` package (or `apps/app/components`), then render it on `tool-<name>` parts. Microfrontends would split `apps/app` into several Vercel projects, with more deploys, cross-app auth/cookie questions and (likely) extra cost, without enabling inline rendering. It only helps if the goal is independent deployment of dashboard sections.

### Gaps
- Microfrontends pricing/plan limits on Pro — not found (vercel.com pricing pages unreachable).

## 5. Pricing at small scale (two founders): Vercel plan needs, AI Gateway vs OpenRouter

### Takeaway
Nothing in the core path (AI SDK, AI Elements, Chat SDK, Workflow SDK packages) carries a licence fee: all are Apache-2.0 or MIT. Costs are model tokens plus Vercel compute. **AI Gateway** charges no markup on tokens and has a free tier, but using it would be a second LLM bill alongside OpenRouter, against the founder decision. Board is free while experimental. Vercel Passport (Chat SDK browser auth) needs Enterprise, so Clerk stays the auth.

### Cited Findings
- AI Gateway: no markup or platform fee on tokens (provider list price, pay-as-you-go); BYOK also has no markup but needs purchased credits; every team gets a free tier, which covers a subset of models and ends once credits are bought. An Oct 2025 page said "$5 free per month across the catalogue", which conflicts with the current subset wording — [Vercel docs: AI Gateway pricing](https://vercel.com/docs/ai-gateway/pricing); [AI Gateway FAQ](https://vercel.com/docs/ai-gateway/faq) (secondary summary)
- Third-party: AI Gateway Zero Data Retention $0.10 per 1,000 requests; payment-processing fees may apply to credit purchases — [MintMCP, Aug 2026](https://www.mintmcp.com/blog/vercel-ai-gateway-pricing) (unverified)
- Gateway extras: budgets per API key (`limitAmount`, `refreshPeriod`), spend reports by tag, EU regional hosting + inference (`eu.ai-gateway.vercel.sh` + `inferenceRegion`), `disallowPromptTraining`, Perplexity search at $5 per 1,000 requests, free Parallel "fast" search until 31 Jan 2027 — [budgets](https://vercel.com/docs/ai-gateway/observability-and-spend/budgets); [custom reporting](https://vercel.com/docs/ai-gateway/observability-and-spend/custom-reporting); [regional inference](https://vercel.com/docs/ai-gateway/security-and-compliance/regional-inference); [disallow prompt training](https://vercel.com/docs/ai-gateway/security-and-compliance/disallow-prompt-training); [web search](https://vercel.com/docs/ai-gateway/models-and-providers/web-search)
- Credits are bought via `vercel buy credits gateway <n>` / REST `POST /v1/billing/buy` (types: v0, gateway, agent) — [Vercel docs: CLI buy](https://vercel.com/docs/cli/buy); [REST: purchase credits](https://vercel.com/docs/rest-api/billing/purchase-credits)
- OpenRouter via the AI SDK provider reports per-call cost in `providerMetadata.openrouter.usage.cost` — [npm: @openrouter/ai-sdk-provider](https://www.npmjs.com/package/@openrouter/ai-sdk-provider)
- Board: free on all plans while experimental — secondary ([hdshy](https://hdshy.com/blog/vercel-board-shared-queue-coding-agents))
- Passport requires Enterprise — [Vercel docs: eve](https://vercel.com/docs/frameworks/agents/eve)
- Licences: `ai`, `@ai-sdk/react`, `@ai-sdk/workflow`, `workflow`, `ai-elements`, `@vercel/board`, `eve`, `@openrouter/ai-sdk-provider` are Apache-2.0; `chat` and `@chat-adapter/web` are MIT; `@vercel/microfrontends` lists no licence on npm — [npm registry](https://www.npmjs.com/) (per-package pages above)

### Inferences
- For two founders, the agent's marginal cost is roughly OpenRouter token spend plus function duration on the existing Pro plan. Streaming chat with tool calls fits within `maxDuration` 300 s; long chains or waits for approval argue for Workflow SDK, whose pricing was not found.
- AI Gateway's only clear advantages over OpenRouter here are Vercel-native budgets/observability and **EU regional inference**. Those are worth noting to the founder, but switching would reverse a recorded decision. Keep OpenRouter and use its own usage accounting, plus the existing `LlmCallLog`.

### Gaps
- Vercel Pro per-seat price and whether both founders need seats (relevant only if Board or the Vercel dashboard is used by both) — not verified in this session.
- Workflow SDK / Vercel Queues / Microfrontends pricing — not found.
- OpenRouter's current platform fee on credit purchases — not researched (outside the Vercel scope).
