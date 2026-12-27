# Kept public site: design standard

_Last verified against the live site: 2026-12-27 (rewritten with the site)._

This is the standard we hold the public website (`apps/web`) to. It exists
because the site has to do one hard thing: earn the trust of grieving, rushed,
or anxious sellers, and of investors. A site that reads as "AI made this in a
weekend" actively destroys that trust.

First impressions form in about 50 milliseconds, on visual factors alone, before
a word is read ([The Financial Brand](https://thefinancialbrand.com/news/digital-marketing-banking/clickable-to-credible-how-design-drives-financial-loyalty-191899)).
Templated, personality-free design "erodes emotional trust" and signals that a
firm is "small, unsophisticated, or outdated" (same source). For us that is not
a style preference. It is a conversion and credibility problem.

## The one rule

> Put something **real and specific** at the centre of every page. A signed
> document, a named person, a real address, live data. Specificity is the thing
> AI and templates cannot fake, and it is what reads as human.

If a section is just arranged words on a flat colour field, it is not finished.

## Type system

The public site does **not** use Inter or a trendy default serif. "Inter for
everything" is a named, repeated signature of AI generated design
([techbytes](https://techbytes.app/posts/escape-ai-slop-frontend-design-guide/),
[dev.to](https://dev.to/alanwest/how-to-fix-the-ai-generated-look-in-your-frontend-1ahh)).

| Role | Face | Why |
|---|---|---|
| Display / headings | **Libre Caslon Text** | English, legal, established. Reads as an old firm, not a startup. |
| Body / UI | **Hanken Grotesk** | KEPT.md's sanctioned swap (Aug 2026): warmer and more drawn than Roboto, which still read as default/template in the founder review. |
| Documents / numerals | **Courier Prime** | A real typed letter. Used for the offer document, refs, figures. |

How it is wired (do not undo this):

- The three faces load once in `packages/design-system/lib/public-fonts.ts`,
  for the public site only, already mapped onto `--font-fraunces` and
  `--font-inter`. The dashboard has its own file.
- **Never** re-import `next/font` inside a page or sub-layout. It double loads
  fonts and fights the root. Inherit the root.

## Palette

The colours and what each is for: `docs/brand/KEPT.md`. As code:
`app/styles.css`. On forest use `leaf-light` and `wax-light`; on the sand sheet
use `leaf-dark` and `wax-dark`: the plain ones cannot be read there.

## The parts

Every page is built from these, so one page's edges, sizes and gaps are the
next one's too. `__tests__/look.test.ts` fails when a page goes its own way.

| Part | Where | For |
|---|---|---|
| `rail` | `app/styles.css` | The one left and right edge |
| `sheet` | `app/styles.css` | A big soft panel; its words stay on the rail |
| `t-display`, `t-title`, `t-sub`, `t-lead`, `t-body`, `t-small` | `app/styles.css` | The only text sizes. In rem, so they grow with a phone's own text setting. Body is 17px, nothing under 14px |
| `link`, `prose-kept` | `app/styles.css` | A link inside words; a long written page |
| `SiteHeader`, `SiteMenu`, `SiteFooter` | `components/` | One of each, on every page |
| `Steps`, `Fold`, `Closing` | `components/page-parts.tsx` | Numbered steps, a question that opens, the end of a page |
| `WrittenPage`, `SorryPage` | `components/` | Legal pages; not found and errors |
| `SellerForm`, `FormBar` | `components/form/` | The enquiry form and the phone's way back to it |
| `TextField`, `TextArea`, `Choices` | `components/form/fields.tsx` | Label above the box, the problem under it. A wrong box stays red with the cursor in it |
| `ReplyTime`, `Say` | `components/reply-time.tsx` | How soon we answer. Knows about a holiday, so never type "within 24 hours" into a page |

### The form's rules

- Name, phone and email first, saved on Continue. Continue never waits.
- **One seller is one enquiry.** The browser makes the enquiry's id
  (`lib/form-draft.ts`) and every send carries it, so a refresh, a lost reply
  or a corrected number lands on the same row (`lib/started-enquiry.ts`).
- What was typed survives a refresh, Back and another page, in that tab only.
- Back goes back one question. The address bar never changes.
- What is wrong is said under its box, in words that say what to do.

### Words about time

Founder, 27 Dec 2026: never a false view of how long things take. We control
our reply, the visit and the offer, so those are promises. We do not control
the probate registry, searches or the other solicitor, so completion is "as
little as two weeks", never a date we guarantee.

## The ten tells we never ship

Each is a verified marker of AI or template generation. If a PR adds one, it
does not merge.

1. **Inter (or a default system font) for everything.** Use the type system above.
2. **Em dashes in UI copy** (labels, chips, greetings, empty states). Use
   periods, commas, or an en dash. Long editorial prose may keep them.
3. **Uniform radius and padding on everything** ("the same 16px radius and 24px
   padding on every element" is a named tell,
   [925studios](https://www.925studios.co/blog/ai-slop-web-design-guide)). Vary
   it with intent — radius scales with the object (founder review, Aug 2026):
   - **Paper artifacts** (offer letter, docket, enquiry form, timeline card)
     are near square: `rounded-[2px]`. Crisp documents.
   - **Section canvases** (the big sheets laid on the desk) are soft:
     `rounded-[20px] md:rounded-[28px]`, borderless, near-full-bleed
     (`max-w-[1500px]`), with the content inside on the shared `max-w-6xl`
     rail so every edge on the page aligns.
   - Buttons are their own radius (pill). No `rounded-2xl`/`rounded-3xl`
     mid-size cards — that's the template zone between the two materials.
4. **Four card / even grids** as the default layout
   ([Medium](https://medium.com/@chiragthummar16/your-ai-built-websites-look-identical-to-everyone-elses-these-10-skills-fix-that-046ddf58e4d5)).
   Prefer asymmetry and editorial rhythm.
5. **Emerald/blue/amber status pills.** Say the status in words.
6. **Emoji as icons.** Use inline SVG or a Courier text mark.
7. **Gradient placeholders instead of photography.** "Specificity signals
   authenticity, and authenticity is what AI cannot generate"
   ([925studios](https://www.925studios.co/blog/ai-slop-web-design-guide)).
   Use a real photo, a real document, or a brand artifact. Never a gradient
   where an image belongs.
8. **The system-font hero**: big text, subtext, button, on a flat field
   ([aiagentskills](https://www.aiagentskills.ai/blog/ai-websites-all-look-the-same)).
   Lead with a real artifact instead.
9. **The faint giant monogram watermark.** Retired.
10. **Capitals and wide letter-spacing.** Use the brand `<Eyebrow>`, which is
    plain sentence case (27 Dec 2026: capitals are hard to read with dyslexia).
11. **Sprinkled italics** (founder review, Aug 2026): the "roman headline +
    italic accent half in green" pattern repeated on every heading is a
    template tell. Headings get contrast from weight and colour, never
    `italic`. Italic is reserved for genuine document conventions only —
    e.g. the offer letter's "Signed for Kept" line.

## The human moves we always make

- A real artifact in the hero (document, photo, named person, live figures).
- On the home page the front door is shown tall and whole, never cropped to a
  strip to win room for the form (27 Dec 2026: we tried it, and it was worse).
- The artifact stays on the first screen on a phone. When a two-column hero
  collapses, place the grid children explicitly so the photograph or document
  lands between the headline and the form, never after it. (Sep 2026 mobile
  review: left to source order, `/sell` opened on a 390px phone as five
  blocks of type and a form, with the door a full screen down.)
- Intentional asymmetry. Hairline rules instead of boxes where possible.
- Real, specific copy with a human voice (the existing `/agents` and `/sell`
  prose is the bar).
- Subtle grain or texture over flat fills where it adds warmth.
- The brand components: `Eyebrow`, `SectionNumber`, `StatusNote`, `Button`,
  `Seal`, `LogoLockup`. Propagate them, do not reinvent them.

## Definition of done (PR checklist)

- [ ] No `next/font` import inside the page or sub-layout.
- [ ] No `emerald`/`blue`/`amber`/`rose` colour classes.
- [ ] No emoji in JSX.
- [ ] No em dashes in labels, buttons, chips, or empty states.
- [ ] No `rounded-2xl`/`rounded-3xl`; radius is intentional, not uniform.
- [ ] Eyebrows use `<Eyebrow>`, not `uppercase tracking-widest`.
- [ ] No gradient standing in for an image.
- [ ] The page leads with something real and specific.
- [ ] At 390px wide, the first screen still shows that real thing, not only type.

## Not on these parts yet

`/viewing`, `/investors`, `/keyhole`, `/portal`, `/partners`, the
seller-disclosure form, and the agent pages that are hidden
(`lib/public-sections.ts`). They still have the older look.

## Photography

One real house photograph (`public/home/threshold.webp`) and one real
portrait. The biggest gap is still real photographs: homes we have bought, and
both founders. Never a stock picture, never a gradient in place of one.
