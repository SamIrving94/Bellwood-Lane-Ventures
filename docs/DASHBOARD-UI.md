# How the dashboard is built

_Last verified against the code: 2026-12-26_

For whoever changes `apps/app` next. The dashboard was rebuilt on 26 Dec 2026
so that every page looks and works the same way. Use these parts and a new
page is finished before you have thought about spacing. Paths are under
`apps/app/app/(authenticated)/`.

## Who it is for

Ant, on a phone, between calls. Sam, who wants it short and plain. So:

- **One job at a time.** The next thing to do is open, the rest is a line.
- **Plain words.** Say what happened and what to do about it. No jargon, no
  database words, no long dashes. "Weak", not "PASS".
- **Text is 17px**, never under 13px. No capitals, no slanted letters. Bold
  for the word that matters. `__tests__/look.test.ts` fails otherwise.
- **Sizes are in rem**, so the phone's own text size works. Everything must
  still fit at twice the size.
- **Undo, not "Are you sure?"** A question only for what cannot be undone.

## The parts

| You need | Use |
|:---|:---|
| A page | `Page` (`page-frame.tsx`): bar, heading, one line on what it is for, width |
| A block on it | `Section`, and `Panel` for the white card |
| Numbers | `Stats` and `Stat` |
| A row that opens a page | `LinkRow`. A person with Call and Email: `PersonRow` |
| A row that opens in place | `FoldRow`, inside `Panel flush` |
| Halves of a page | `Tabs` |
| A long list | `SearchField`, "Show more", and `useKeptHere` so Back finds it as it was |
| An empty list | `Nothing`: why, and what to do about it |
| A box to fill in | `form.tsx` (`TextField`, `AreaField`, `SelectField`, `MoneyField`), or the `field` class |
| A form over the page | `FormPopUp`, opened by `PopUpButton` |
| A menu or a short list over the page | `PopUp` |
| A long page of settings | `SaveBar` |
| A label | `Pill`. A warning or an answer: `Note` |
| Buttons | `buttonStyle(main)`, `QUIET_BUTTON`, `BAR_BUTTON` (`seller/button-style.ts`). A quiet button on the edge of a page or a card is an `EDGE_BUTTON`, so that its words line up |
| Written text with headings | `Prose`. `wholePage` when nothing else on the page has a heading |

**Colours** are named by what they mean: `good`, `info`, `warn`, `bad`, each
with `-ink`, `-tint`, `-soft` and `-line`. Never a Tailwind colour: it has no
dark twin. Green (`primary`, `link`) is only for things you can press. The
red of the dot (`wax`) is only for the promise.

## Saving

- **It shows on the tap and saves behind it.** `useSave` for a button,
  `decider` with `useMoved` for a decision on a list, `FormPopUp` for a form.
  All three say why when it fails, and offer "Try again".
- **Plain state, not `useTransition` or `useOptimistic`.** While a transition
  waits for the server, a tap on a link does nothing.
- **An action answers `{ ok: false, error }` in words** a person can act on.
  A finished build hides the message of anything thrown, unless it is
  `new Say('…')` (`lib/say.ts`).
- **A button in a notice** (Undo, Try again) goes through `thenLookAgain`:
  you may be on another page by then.
- **They may have left before it lands.** `attempt` and `tried`
  (`saving.ts`) then ask the page on screen to look again, so a list never
  shows somebody who has been dealt with. Do not call an action without them.
- **Every tap on a seller** goes through `lib/seller-outcome.ts`.
- **Two people share it.** For a long text, send what it started from and
  refuse when that is not the newest (`strategy/actions.ts`).

## Traps, each one met

- **Test taps on a finished build** (`next build`, `next start`), with the
  network slow and then off. `pnpm dev` hides the worst faults: see
  `docs/LEARNINGS.md`, 2026-12-26.
- **A person's name never goes in a web address**, not even a search, and not
  in the tab's title: visitor counters can send both on.
- **A fade ends with `backwards`, never `both`.** Chrome can lose one that is
  held at its end, and that part of the page stays blank. `look.test.ts`
  looks for it.
- **`min-w-48` runs off a phone** at large text. `min-w-[min(100%,12rem)]`
  does not.
- **A page for the ads person** has no founder menu, so `Page` cannot be used
  there (`(marketing-view)`).
- **A page that has moved** goes in `MOVED` in `next.config.ts`.
- **Uploads stop at 4.5 MB** on Vercel. Say 4 MB, and check it on the phone.

## Tours

`guide/tours.ts` says what each tour points at, by its `data-tour` name. When
you move or rename something that has one, `__tests__/tours.test.ts` tells you.
