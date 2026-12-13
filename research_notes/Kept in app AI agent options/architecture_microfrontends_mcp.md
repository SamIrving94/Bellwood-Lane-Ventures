# Architecture options for one in-app agent that calls every service and shows its UI (micro-frontends vs tool/component registry vs MCP Apps vs hybrid)

_Researched 2026-12-13. Network note: module-federation.io, vercel.com, thoughtworks.com, unpkg.com and the GitHub contents/issues API were blocked from this sandbox. Facts were taken instead from: the npm registry (read directly), the AI SDK 7.1.5 package docs (downloaded from npm and read directly), GitHub code search text fragments of the module-federation/core docs (read directly), Vercel docs via the Vercel documentation-search tool (Context7 index), and web-search summaries. Items marked **[snippet]** come from search-result summaries, not the page itself. Repo facts were read from the working tree._

## Q1. Module Federation with the Next.js App Router and React Server Components: status in late 2026, limits, maintainers

### Takeaway
`@module-federation/nextjs-mf` does not support the App Router, and its own docs say Next.js support is ending. The package is still published (8.9.4, 4 Dec 2026), but it is a dead end for a Next.js 15.5 App Router app. The only App Router route the Module Federation team documents is Vinext (Cloudflare's Vite rebuild of Next.js), which is not Next.js on Vercel.

### Cited Findings
- The official Next.js integration page carries a red "App Router Not Supported" badge and the banner "Project Deprecation: Support for Next.js is ending", linking to issue #3153. The basic-example page marks "App Router" (danger) and "Not Recommended"; the supported mode listed is "SSR (Pages Router)", Next 15 — [module-federation/core docs source, `docs/en/integrations/framework/nextjs/index.mdx` and `basic-example.mdx`, read via GitHub code search](https://github.com/module-federation/core/tree/main/apps/website-new/docs/en/integrations/framework/nextjs)
- Maintainer's post (issue #3153): the App Router is "entirely unsupported", the plugin is "designed to fail your next build if I detect an app router"; federation "did always partially work with the app router" but generated too many issues; nextjs-mf expected to stay "as functional as it is today until mid to end of 2026"; unit tests to be removed from CI around end of 2026 **[snippet]** — [module-federation/core#3153](https://github.com/module-federation/core/issues/3153)
- npm: `@module-federation/nextjs-mf` latest 8.9.4, published 2026-12-04; no `deprecated` flag on that version; maintainers listed: zackljackson, heal, shawzhou, gioboa (read directly) — [npm registry](https://www.npmjs.com/package/@module-federation/nextjs-mf). The npm page labels Next.js support "maintenance mode" **[snippet]** — same source.
- Vinext: "Vinext runs Next.js apps on Vite, so a Vinext app uses `@module-federation/vite` instead of `@module-federation/nextjs-mf`. This works with the App Router: a Vinext host renders remote components on the server and hydrates them in the browser." — [MF docs source `integrations/framework/vinext.mdx`, read via GitHub code search](https://github.com/module-federation/core/blob/main/apps/website-new/docs/en/integrations/framework/vinext.mdx)
- RSC: the MF v2 "stable" blog lists React Server Components under "What's Next" ("validated this approach in basic demos and will provide stronger support and integration in Modern.js"); the data-fetch guide says RSC for application-level modules is "currently under exploration" — [MF docs source, `blog/v2-stable-version.mdx`, `guide/data/data-fetch.mdx`, via GitHub code search](https://github.com/module-federation/core/tree/main/apps/website-new/docs/en)
- The same blog says MF is adding "contextual information and metadata required for AI to use components and modules" and plans "quantitative scoring and confidence mechanisms" so AI can select components (a roadmap statement, not a shipped feature) — same source.
- ThoughtWorks Radar placed Modern.js in Trial, saying the MF core team now recommends Modern.js as the primary supported framework for federation, and that nextjs-mf is heading toward end of life **[snippet; volume/date not confirmed]** — [ThoughtWorks Radar: Modern.js](https://www.thoughtworks.com/radar/languages-and-frameworks/modern-js)
- Active MF packages today: `@module-federation/vite` 1.26.0 (2026-12-08), `@module-federation/modern-js` 2.9.7 (2026-12-04) (read directly) — [npm registry](https://www.npmjs.com/package/@module-federation/vite)

### Inferences
- For this repo (Next 15.5 App Router, Vercel), true Module Federation would mean either changing framework (Modern.js or Vinext) or running against a plugin that deliberately fails the build. Neither is a sensible move for a 2-person team.
- RSC + federation is still "demos / exploration" in the MF project's own words, so there is no production pattern for federating server components into a Next.js app.

### Gaps
- Could not read issue #3153 directly (GitHub issues API blocked); the end-of-life timeline quotes are from search summaries.
- Could not confirm the exact Radar volume for the Modern.js blip.

## Q2. What micro-frontends solve, evidence on when they pay, and the cost to a 2-person team; Vercel Microfrontends

### Takeaway
Micro-frontends solve an organisational problem: many autonomous teams shipping one product on independent release trains. Every credible source says a small team is better off with a modular monolith. Vercel's own product is path-based "zones" (whole routes per app, hard navigation between them), which splits pages, not components inside a chat, so it does not address "agent shows a service's UI in the chat" at all.

### Cited Findings
- Fowler's article (Cam Jackson, 2019) frames the benefits as incremental upgrades, decoupled codebases, independent deployment and autonomous teams; it records ThoughtWorks Radar moving micro-frontends Assess → Trial → Adopt and says the risks can be managed and benefits often outweigh costs (older material, 2019) — [Martin Fowler: Micro Frontends](https://martinfowler.com/articles/micro-frontends.html)
- ThoughtWorks Radar "micro-frontend anarchy" (Oct 2020) warns against using the architecture as an excuse to mix competing frameworks in one page; the blip is no longer on the current Radar **[snippet]** — [ThoughtWorks Radar: micro-frontend anarchy](https://thoughtworks.com/radar/techniques/micro-frontend-anarchy)
- InfoQ: "a small product built by a single team can thrive perfectly well with a modular monolith"; for small teams or limited complexity "the overhead might outweigh the benefits" **[snippet]** — [InfoQ: Adopt micro-frontends](https://infoq.com/articles/adopt-micro-frontends)
- heise (2025/26): for most small to medium teams a modular monolith is the fastest route to features and feedback **[snippet]** — [heise: Why many teams are better off with monoliths than micro front ends](https://heise.de/-10639162)
- Vercel's own academy guide lists "Small team (fewer than 5 developers)" as a case where coordination overhead isn't worth it **[snippet]** — [Vercel Academy: When microfrontends](https://vercel.com/academy/microfrontends-on-vercel/when-microfrontends)
- Vercel Microfrontends model: a `microfrontends.json` in the default app routes path patterns (e.g. `/docs/:path*`) to separate Vercel projects; app names must match Vercel project names; App Router apps wrap config with `withMicrofrontends` ("basePath is not supported"); cross-zone prefetch needs `PrefetchCrossZoneLinks` ("currently only supported for Next.js"); local dev uses a proxy with production fallback — [Vercel docs: Microfrontends quickstart / routing / local development / managing](https://vercel.com/docs/microfrontends) (via Vercel docs search)
- Vercel's architecture comparison describes path-based (multi-zone) splits as "Hard (full page load)" navigation vs soft navigation for component-based splits **[snippet]** — [Vercel Academy: architecture patterns](https://vercel.com/academy/microfrontends-on-vercel/architecture-patterns)
- Pricing: "Additional Microfrontends Projects … $250/project/month" **[snippet; included allowance not confirmed]** — [Vercel docs: Microfrontends](https://vercel.com/docs/microfrontends)
- `@vercel/microfrontends` latest 2.4.2 (2026-10-20) (read directly) — [npm](https://www.npmjs.com/package/@vercel/microfrontends)

### Inferences
- Costs to a 2-person team, from the above: one Vercel project per service (possibly $250/month each past any included allowance), a separate build/deploy/env-var set per service, hard page loads between zones, a shared design system to keep in step, and cross-app auth (Clerk) and type contracts to keep aligned. Today the repo already pays this tax for 7 apps; multiplying it per service multiplies the "keep `next` pinned in step" work CLAUDE.md already asks for.
- The benefit (independent team deploys) does not exist here: the "teams" are two founders plus AI coding agents working in one repo, and the pre-push hook already builds api/app/web together.
- Micro-frontends answer "who owns which page", not "how does an agent render a result card". Neither MF nor Vercel zones give an agent a component it can drop into a chat message; that needs a registry (Q4) or MCP Apps (Q3) whatever the deployment shape.

### Gaps
- No quantitative study (hours, defect rates) of micro-frontend cost at small team sizes was found; the evidence is expert opinion and vendor guidance.
- Vercel Pro's included number of microfrontend projects not confirmed (page blocked).

## Q3. MCP Apps / MCP-UI: spec, status, which clients render it, and can our own web app host it

### Takeaway
MCP Apps (SEP-1865, extension id `io.modelcontextprotocol/ui`) is a Final, stable MCP extension (spec 2026-01-26): a tool links to a `ui://` HTML resource (`text/html;profile=mcp-app`) that the host renders in a sandboxed iframe and talks to over JSON-RPC postMessage. Claude, ChatGPT, VS Code Copilot, Cursor and Goose render it. Yes, an internal Next.js app can host the same widgets in its own chat: AI SDK 7 ships `@ai-sdk/mcp` host helpers and a React `MCPAppRenderer`; `@mcp-ui/client` and the reference `AppBridge` are alternatives.

### Cited Findings
- SEP-1865 "MCP Apps: Interactive User Interfaces for MCP" is at Final status; the ext-apps spec is Stable as of 2026-01-26 **[snippet]** — [modelcontextprotocol.io SEP-1865](https://modelcontextprotocol.io/seps/1865-mcp-apps-interactive-user-interfaces-for-mcp); [ext-apps spec 2026-01-26](https://raw.githubusercontent.com/modelcontextprotocol/ext-apps/main/specification/2026-01-26/apps.mdx)
- The official extensions client matrix lists MCP Apps (`io.modelcontextprotocol/ui`); an extension is used only if client and server both declare it at initialisation. Mirrors of the matrix show support in Claude (web), Claude Desktop, VS Code GitHub Copilot, Goose and Cursor, ChatGPT ✓ with a "Partial" mark in one column **[snippet; mirror is community-maintained]** — [MCP extensions client matrix](https://modelcontextprotocol.io/extensions/client-matrix); [mirror](https://modelcontextprotocol.info/extensions/client-matrix/)
- Servers should still return meaningful text for clients without the UI extension (it is optional) **[snippet]** — [MCP Apps overview](https://modelcontextprotocol.io/extensions/apps/overview)
- Host options: "The MCP-UI client SDK offers a fully-featured MCP Apps framework used by a few hosts. Clients may choose to use it or roll their own"; ext-apps includes an App Bridge module for sandboxed iframes, message passing, tool-call proxying and security policy; "There's no supported host implementation in this repo (beyond the examples/basic-host example)"; `AppRenderer` needs a small static sandbox-proxy page on your own origin; without a bridge the widget is display-only **[snippet]** — [MCP Apps overview](https://modelcontextprotocol.io/extensions/apps/overview); [modelcontextprotocol/ext-apps](https://github.com/modelcontextprotocol/ext-apps)
- AI SDK 7 docs (read directly from `ai@7.1.5` on npm): "MCP Apps extend MCP tools with interactive UI resources… tools can point to a `ui://` resource containing HTML that your app renders in a sandboxed iframe." The host flow is: connect with `mcpAppClientCapabilities`; `splitMCPAppTools` into model-visible vs app-only tools ("Tools with only 'app' visibility should be kept for iframe requests and not exposed to the model"); pass only model-visible tools to `streamText`; `readMCPAppResource` (checks `ui://`, MIME type, returns HTML + CSP/permissions); proxy app-initiated `tools/call` through your own route ("The iframe cannot connect directly to your MCP server… your host decides what is allowed"; "add any policy and user approval checks"); render tool parts with `MCPAppRenderer` from `@ai-sdk/react`, which "renders the `fallback`" for tool parts without MCP App metadata — [AI SDK docs: MCP Apps](https://ai-sdk.dev/docs/ai-sdk-core/mcp-apps); [MCPAppRenderer reference](https://ai-sdk.dev/docs/reference/ai-sdk-ui/mcp-app-renderer)
- Earlier search-indexed AI SDK pages named it `experimental_MCPAppRenderer` ("experimental and may change") **[snippet]**; the 7.1.5 package docs export it as `MCPAppRenderer` with no experimental note (read directly). Treat as recently stabilised — [Vercel KB: AI SDK MCP Apps](https://vercel.com/kb/guide/ai-sdk-mcp-apps)
- TanStack AI and assistant-ui also ship MCP Apps rendering (`MCPAppResource`; an MCP Apps guide) **[snippet]** — [TanStack AI: MCP Apps](https://tanstack.com/ai/v0/docs/mcp/apps); [assistant-ui: MCP Apps](https://www.assistant-ui.com/docs/guides/mcp-apps)
- Package state (npm, read directly): `ai` 7.1.5 and `@ai-sdk/mcp` 2.0.115 and `@ai-sdk/react` 4.0.201 (all 2026-12-12); `@modelcontextprotocol/ext-apps` 2.0.4 (2026-10-27); `@modelcontextprotocol/server` 2.5.0 (2026-12-08); `@mcp-ui/client` 7.1.1 (2026-05-09) and `@mcp-ui/server` 6.1.0 (2026-02-13, older); `@openai/apps-sdk-ui` 0.2.2 (2026-05-05) — [npm registry](https://www.npmjs.com/package/ai)
- AI SDK 7 also documents MCP Events (`24-mcp-events.mdx`), and tool approval has moved from per-tool `needsApproval` (deprecated) to `toolApproval` (read directly) — [AI SDK docs: tools and tool calling](https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling)
- OpenRouter's AI SDK provider 3.1.0 (2026-09-19) peers on `ai ^7.0.0` and `zod ^3.25.76 || ^4.1.8` (read directly) — [npm: @openrouter/ai-sdk-provider](https://www.npmjs.com/package/@openrouter/ai-sdk-provider)
- Repo's own platform notes (checked 28 Nov 2026): ChatGPT "apps" renamed "plugins" (9 Jul 2026); MCP spec 2026-07-28 current, next planned 2027-03-30; MCP Apps stable 2026-01-26 is what the Kept widget sends; ChatGPT extras still live on `window.openai`; `_meta.ui.visibility` controls model vs widget callability; OpenAI docs blocked from sandbox so OpenAI items are snippets — [`docs/mcp/00-platform-notes.md`](../../docs/mcp/00-platform-notes.md)

### Inferences
- MCP Apps is now the one UI format that renders in ChatGPT, Claude and (via AI SDK 7) our own dashboard. A widget written once can serve all three; this is the only option in this list where that is true.
- Costs of (c): every widget is an iframe with its own HTML/JS bundle, not a React component from `@repo/design-system`, so it cannot share dashboard components, Tailwind tokens or React state directly; each needs a sandbox-proxy page, a CSP, a resource-read route and a tool-call proxy route with auth. For founder-only internal data, running an MCP hop inside our own app adds a network/serialisation layer that buys nothing unless the same tool is also exposed outside.
- Privacy fit: the public `/mcp` must stay PII-free (founder rule, audit). Internal services (scout leads, deals, email log) carry seller PII and must not become public MCP tools. So (c) is right for the public Kept tools and wrong as the default transport for internal founder tools.

### Gaps
- Official client matrix table did not render; client list is from mirrors.
- Did not verify how fully ChatGPT implements the bridge (the "Partial" column was unlabelled).
- `@mcp-ui/client` last release May 2026; did not confirm whether it tracks ext-apps 2.x.

## Q4. Real patterns for "agent renders app components" (generative UI registries); versioning and testing

### Takeaway
The mainstream pattern is a typed allowlist: each tool has a schema, and the chat maps the tool's name and state to a pre-built React component (AI SDK `tool-${name}` parts, assistant-ui tool UIs, CopilotKit `useFrontendTool`, Tambo component schemas). The model chooses which tool to call and supplies data; it never writes UI code. Declarative JSON-tree specs (A2UI, json-render, assistant-ui `present`) are a second, looser pattern. No source found addresses versioning explicitly; in a monorepo the TypeScript types do that job.

### Cited Findings
- AI SDK: "Generative UI is the process of connecting the results of a tool call to a React component"; since AI SDK 5 tool parts are typed `tool-${toolName}` with states `input-available`, `output-available`, `output-error`, and the UI switches on `part.type` / `part.state` (read directly, ai@7.1.5 docs) — [AI SDK UI: Generative User Interfaces](https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces)
- AI SDK RSC (streaming server components from the model, `streamUI`) "is currently experimental. We recommend using AI SDK UI" (read directly) — [AI SDK RSC overview](https://ai-sdk.dev/docs/ai-sdk-rsc/overview)
- assistant-ui "resolves each name against a consumer-provided allowlist and renders the result"; also a `present` tool whose arguments are a JSON tree of component names and props; registry distributed via shadcn **[snippet]** — [assistant-ui: Generative UI](https://www.assistant-ui.com/docs/guides/generative-ui)
- CopilotKit lists controlled generative UI via `useFrontendTool` ("the developer pre-builds all UI components; the agent decides when to invoke the tool and supplies the data") and declarative generative UI via A2UI and Open-JSON-UI **[snippet]** — [CopilotKit generative-ui](https://context7.com/copilotkit/generative-ui)
- Tambo: component schemas "become LLM tool definitions — the agent calls them like functions and Tambo renders the result" **[snippet]** — [tambo-ai/tambo](https://github.com/tambo-ai/tambo)
- LangChain docs use json-render, where a registry maps each catalog component to its implementation; tool calls move through pending → complete/failed **[snippet]** — [LangChain: declarative generative UI](https://docs.langchain.com/oss/langchain/frontend/declarative-generative-ui)
- Practitioner summary: define a registry of components the agent can render; a tool returns a payload addressed to a specific component rather than JSON the model re-summarises **[snippet; blog, lower authority]** — [DEV: Generative UI in 2026](https://dev.to/alexcloudstar/generative-ui-in-2026-what-actually-works-for-developers-fic)

### Inferences
- Versioning/testing in practice: within one monorepo, a registry entry = `{ name, description, inputSchema (zod), execute, Component }` is versioned by the commit; TypeScript breaks the build if a tool's output shape and its component drift. Each `execute` is unit-testable in Vitest like the existing `kept-tools` tests; each component can live in Storybook (`apps/storybook` exists). Across a network boundary (MCP or micro-frontend) that compile-time check is lost and needs schema versioning (e.g. the repo already versions its widget URI as `ui://kept/card-v1.html`).
- The allowlist pattern also suits the repo's safety rails: the model can only call tools that exist, and write tools can go through AI SDK `toolApproval`, matching "vendor emails are never auto-sent".

### Gaps
- No source found describing how these frameworks version component schemas or run regression tests on rendered tool UIs; the above is inference.

## Q5. How the repo is shaped, and which seams make (b) or (c) cheap

### Takeaway
The repo already has the hard half of (c) for the public tools (a working MCP Apps server with one shared widget, built on pure `@repo/kept-tools`), and the right shape for (b) (business logic in transport-free `packages/*`). The main cost for an in-app agent is not architecture; it is upgrading `@repo/ai` from AI SDK 4 to 7 and writing a thin per-service tool + component registry inside `apps/app`. Micro-frontends would add the most cost for the least gain.

### Cited Findings (repo, read directly)
- 8 apps (`api`, `app`, `docs`, `email`, `plugin`, `storybook`, `studio`, `web`) and ~31 packages; business logic is in workspace packages that export TypeScript source with no build step — `/home/user/Bellwood-Lane-Ventures/CLAUDE.md`, `ls apps packages`
- `apps/plugin`: Next 15.5.29 app using `@modelcontextprotocol/server` ^2.4.0, `mcp-handler` ^2.4.0, zod ^4.6.7 (isolated from the rest of the repo, which is on zod ^3.24.2). Six public tools in `lib/public-tools.ts`, four in `lib/pro-tools.ts`; all public tools render into ONE widget, `WIDGET_URI = 'ui://kept/card-v1.html'`, mime `text/html;profile=mcp-app`, plain HTML with textContent only and a CSP that grants nothing; it accepts both the MCP Apps bridge (`ui/notifications/tool-result`) and ChatGPT's `window.openai.toolOutput`; each tool sets `openai/outputTemplate` and invoking/invoked status text — `apps/plugin/lib/widget.ts`, `apps/plugin/lib/public-tools.ts`, `apps/plugin/package.json`
- `@repo/kept-tools`: "The logic behind Kept's public ChatGPT plugin tools, kept free of any transport so the website and the plugin can share it." Pure modules except `property-facts` (open data); nothing touches PropertyData (licence: internal use only) — `packages/kept-tools/src/index.ts`
- `@repo/mcp-server`: MCP SDK 1.6.1, stdio only, no auth, crashes on boot (ESM/CJS), exposes lead PII (`query_scout_db`, `query_pipeline`, `read_founder_actions`); audit item 8: "Rebuild MCP server on current SDK + HTTP transport, no PII tools" — `docs/mcp/01-audit.md`, `packages/mcp-server/README.md`
- `@repo/ai`: `ai` ^4.1.52, `@openrouter/ai-sdk-provider` ^0.4.0 (OpenRouter-only per CLAUDE.md), plus `Thread`/`Message` components; used today only by `apps/api` crons/agents (no chat in `apps/app` found) — `packages/ai/package.json`, grep of `apps/*`
- Dashboard (`apps/app/app/(authenticated)/*`) already has a page per domain (deals, leads, auctions, quotes, inbox, valuations/appraisals, pipeline, etc.) and server actions in `app/actions/*` — directory listing
- Platform notes flag Next 15's maintenance window and "Plan the move to Next 16" — `docs/mcp/00-platform-notes.md`

### Inferences
- **Option (b) is cheap because** each service's logic is already a package function callable server-side (`@repo/valuation`, `@repo/scouting`, `@repo/auctions`, `@repo/database/pipeline`, etc.), the dashboard already has React views of each domain that can be cut down to "result cards", Clerk `requireFounder` already gates the app, and Storybook + Vitest exist. A registry in `apps/app/lib/agent/` (or a small `@repo/agent-tools` package) mapping `name → { zod schema, execute, Card }` keeps PII inside the authenticated app and keeps compile-time type safety.
- **Option (c) is cheap only for the public, PII-free tools**, which are already done: `apps/plugin` + `kept-tools` + the `ui://kept/card-v1.html` widget. With AI SDK 7, the dashboard chat could also host that same widget through `MCPAppRenderer` (pointing at the plugin's `/mcp`), so the founder sees exactly what ChatGPT/Claude users see. Making every internal service an MCP server would re-create the PII exposure the audit flagged, and add auth/OAuth work per server.
- **Recommended hybrid (d):** one tool registry in the dashboard as the default (in-process calls, React components from the design system, `toolApproval` on anything that writes or drafts outreach); public-safe tools defined once over `kept-tools` and exposed both in-app and via `apps/plugin`; MCP Apps widgets only where a tool must also render in ChatGPT/Claude. Retire `packages/mcp-server` rather than revive it. Skip Module Federation and Vercel Microfrontends.
- **Pre-work either way:** AI SDK 4 → 7 is three major versions (migration guides 4.1→5.0→6.0→7.0 ship in the package); OpenRouter provider 3.x requires `ai ^7`; tool approval API changed in 7. The zod 3/zod 4 split matters if the registry is shared with the plugin (OpenRouter provider accepts either).

### Gaps
- Did not inspect `apps/plugin/lib/pro-tools.ts` or the Pro OAuth flow in detail; Pro is parked per CLAUDE.md.
- Did not measure the size of the AI SDK 4 → 7 migration across `apps/api` call sites (10+ files import `@repo/ai`).
