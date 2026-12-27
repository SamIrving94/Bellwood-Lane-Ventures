# 11. Meta Muse: will the Kept plugin work there?

_Written: 2026-11-29, when the founder asked about Meta's new assistant, Muse._
_Sources checked: 2026-11-29, through web search. Claude's sandbox could not open Meta's pages directly, so open each link below before you act on it._

## Short answer

- **Probably yes.** Meta says Muse connectors can be built on **an API or an MCP server**. The Kept plugin is a standard MCP server, so nothing needs rebuilding.
- **Muse is live in the UK.** Meta's UK launch names UK connector partners, including M&S, Currys, Ocado, Trainline, Argos, Sainsbury's, ASOS and Jet2.
- **To be listed for everyone, it goes through Meta's review**, on the Muse Connector Platform.
- **Adding it yourself by URL:** Meta says Muse supports **custom connectors** for small businesses in the US and Canada. The UK is not confirmed.

## What carries over, and what may not

- **Carries over:** the server, the six tools, the rules (no sign-in, read-only, link only, no personal details taken) and most of the listing pack (checklist step 27: name, descriptions, example prompts, privacy page).
- **May not:** the cards. They are built for ChatGPT and Claude. Muse may show text only. Every tool already returns plain text, so the answers still work.
- **Submission address:** some blogs give one. Don't use a form address from a blog. Start from Meta's own developer site.

## Tracking (fixed in #180)

- Plugin links carry `utm_medium=plugin`. `utm_source` is the calling assistant's own name.
- A Muse client named "meta-..." would have shown as **Meta** in the dashboard's count of where enquiries came from, not as **AI assistant**.
- Now `utm_medium=plugin` decides first, so every plugin link counts as AI assistant. The usage log still keeps the assistant's own name, so Muse traffic can be counted on its own.

## The case against (CLAUDE.md: challenge before building)

- **Strongest case against:** Muse's launch partners are shops and travel. Selling an inherited home is a rarer, heavier decision. Volume could be tiny.
- **The assumption that kills it:** that UK sellers ask Muse about selling a home. There is no data yet.
- **The cost:** one more review queue, and one more listing to keep true when the site's promise changes.
- **Recommendation:** list on Claude first, then ChatGPT. Submit to Muse once the form is open to you: the server needs no changes, so the cost is mostly the form.

## Sources

- Meta, Muse UK launch: https://about.fb.com/news/2026/11/introducing-muse-in-the-uk-a-personal-ai-agent-you-control/
- Meta, Connect 2026 recap (Muse Connector Platform; API or MCP server): https://developers.meta.com/blog/meta-connect-recap/
- Meta, Muse for Small Business (custom connectors, US and Canada): https://about.fb.com/news/2026/09/introducing-muse-small-business/
- Meta, Muse page: https://ai.meta.com/muse/
- Third party, weigh lower: https://stacktr.ee/blog/muse-connector-platform, https://www.tinyfish.ai/blog/best-mcp-servers-for-meta-muse
