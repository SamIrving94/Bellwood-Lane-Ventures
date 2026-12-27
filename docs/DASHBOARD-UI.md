# How the dashboard is built

_Last verified against the code: 2026-12-27_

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
- **Words grow with the size a person has picked, the gaps hardly do.** Text
  is in rem. Every gap, height and picture comes from `--spacing`, which stops
  at a quarter more than normal (`styles.css`). So a box with words in it takes
  a `min-h-`, never an `h-`. Everything must still fit at twice the size, on a
  phone 320 wide.
- **Undo, not "Are you sure?"** A question only for what cannot be undone.
- **"Seller" and "home"**, not "deal" or "lead". The one exception is
  "enquiry": the form itself.

## The parts

| You need | Use |
|:---|:---|
| A page | `Page` (`page-frame.tsx`): bar, heading, one line on what it is for, width |
| A block on it | `Section`, and `Panel` for the white card |
| Numbers | `Stats` and `Stat` |
| A row that opens a page | `LinkRow`. A person with Call and Email: `PersonRow` |
| A row that opens in place | `FoldRow`, inside `Panel flush` |
| Halves of a page | `Tabs`, with `PAGE_TABS` when they are the page's own row |
| A long list | `SearchField`, "Show more", and `useKeptHere` so Back finds it as it was. Lists that scroll by themselves: `useKeptPlaces` |
| An empty list | `Nothing`: why, and what to do about it |
| A box to fill in | `form.tsx` (`TextField`, `AreaField`, `SelectField`, `MoneyField`), or the `field` class |
| A form over the page | `FormPopUp`, opened by `PopUpButton` |
| A short list or a question over the page | `PopUp`. An answer in it that arrow keys should reach: `data-answer` |
| A small menu beside its button | `MENU` and `MENU_ITEM` (`menu-style.ts`), with `onCloseAutoFocus={backToButton}`. Without that last one the page moves by itself each time the menu closes |
| A long page of settings | `SaveBar` |
| A label | `Pill`. A warning or an answer on the page: `Note` |
| Words that come and go | `tell(words, { hint, action })` (`notice.ts`). Never a toast library |
| A row that is wider than a phone | `useFadeEnds`: the end that is cut off fades (`data-fade-down` for a list) |
| The logo | `Wordmark`. It is drawn, and is the same "k." as the picture on the phone |
| Buttons | `buttonStyle(main)`, `QUIET_BUTTON`, `BAR_BUTTON` (`seller/button-style.ts`). A quiet button on the edge of a page or a card is an `EDGE_BUTTON`, so that its words line up |
| Written text with headings | `Prose`. `wholePage` when nothing else on the page has a heading |

**Colours** are named by what they mean: `good`, `info`, `warn`, `bad`, each
with `-ink`, `-tint`, `-soft` and `-line`. Never a Tailwind colour: it has no
dark twin. Green (`primary`, `link`) is only for things you can press. The
red of the dot (`wax`) is only for the promise.

## The frame

- **`shell/frame.tsx` is our own**: the dark menu on a computer, which shrinks
  to pictures, and the tab bar on a phone, with a Menu that comes up from the
  bottom. Pages go in `shell/nav.ts`. The menu, Find and the "Show me round"
  tours all read it.
- **When a page gets a new name, its old one goes in `was`.** Whoever types the
  old name in Find gets the page, and is told the new name. Words people use
  for it that are nowhere on the screen go in `also`.
- **The menu down the side is `fixed`, not `sticky`.** A browser scrolls the
  page to bring a sticky thing "into view" when the keyboard comes to it, so
  opening the menu under your name moved the page.
- **Open a page from code with `openPage`** (`layers.ts`), never
  `router.push`. Back closes what is open on top first, and only then leaves
  the page.
- **Back names where it goes.** `came-from.ts` remembers the page a person
  came from, so "‹ Inbox" is true.
- **`loading.tsx` draws the page it stands in for**: the same heading and the
  same first words in the same place, then grey shapes made of the page's own
  parts (`shell/bones.tsx`). A new page goes in `page-shapes.ts` with its
  words copied out, and a test fails when the two differ. Words that change
  with the data get their number of lines instead. Measured on a slow line:
  without this, 40 pages dropped 25 to 75 pixels as they arrived.
- **Grey shapes go in `Late`** (`shell/late.tsx`). It holds them back for a
  quarter of a second, and when a page arrives in two parts the second lot
  carries on from the first. A bare `animate-late` starts again, and blinks.
  It also does nothing on a `Bone` itself: the shimmer wins.
- **Containers, not screen sizes.** `board:`, `split:` and `both:` (in
  `styles.css`) ask how wide the page is, because the menu can be open or
  shut.

## Signing in, and "Your account"

Clerk draws these, so our parts cannot be used. `packages/auth/look.ts` is
where they get our colours, our sizes and our words, once, for every one of
them: sign-in, sign-up, a forgotten password, and the account page.

- **Style objects, never class names.** Clerk's own styles sit outside
  Tailwind's layers, so a class does nothing there. Edges and shadows need
  `!important`.
- **On a Clerk button, `--border` and `--accent` are Clerk's own**, and green.
  Use `--input` for an edge and `--muted` for a hover. A test holds this.
- **Its words are ours too** (`localization`). Clerk adds new ones now and
  then: look at a page after bumping it.
- **"Development mode" is left showing** because it is true. What it takes to
  move off it is in `docs/MARKETING-ACCESS.md`.
- A box that does not come says so after 12 seconds, with "Try again".

## A seller

- **Two tabs on a phone, one page on a computer** (`both:`): details on the
  left, the conversation on the right. Link to one with `SellerLink`, and to
  the box to write in with `WriteLink`: each knows which of the two it is on.
- **Who they are to us** comes from `firstName` and `cardName`
  (`@repo/database/person-name`, `lib/seller-people.ts`). Never split a name
  yourself: that is how somebody got "Hi Mr".
- **Dates and places stay whole.** `together()` and `glued()`
  (`lib/words.ts`) keep "Mon 28 Dec", "3 Orchard" and "ME7 2QT" on one line.
  The shared parts do it by themselves when they are given plain words
  (`Page`, `Section`, `FoldRow`, `LinkRow`, `Facts`, `PopUp`, notices). Do it
  by hand for words you draw yourself. Join facts with a comma, not a dot: a
  dot can be left alone at the end of a line.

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
- **Page first, then the save**, when one tap does both (Pass on a scouted
  home): `openPage`, `await nextPage()`, then save. Next holds a page back
  while a save is out, and that was three quarters of a second on a weak
  signal.
- **A second go takes the first failure down.** What starts a save calls
  `tryingAgain(about)`, and gives `sayNotSaved` the same `about`. `useSave`,
  `decider` and `longJob` do it for you.
- **They may have left before it lands.** `attempt` and `tried`
  (`saving.ts`) then ask the page on screen to look again, so a list never
  shows somebody who has been dealt with. Do not call an action without them.
- **Every tap on a seller** goes through `lib/seller-outcome.ts`.
- **Two people share it.** For a long text, send what it started from and
  refuse when that is not the newest (`strategy/actions.ts`). A list the other
  person can change is read again by `keep-fresh.tsx`: add its path to
  `fresh-rules.ts`, and what it shows to `changeStamp` (`lib/changes.ts`).
- **Anything slow, or asked as somebody types, is a route**, not an action
  (`api/find/route.ts` is the pattern). Actions wait in line for each other,
  so a slow one holds up the next tap.

## Traps, each one met

- **The first line of every page and every layout is `await signedInOnly()`**
  (`lib/signed-in.ts`), before it reads anything. The gate in `middleware.ts`
  is the first lock and this is the second. A layout does not cover the page
  inside it, or the other way round: Next draws them at the same time. A list
  in a layout without it went out to a visitor who had not signed in
  (`docs/LEARNINGS.md`, 2026-12-27). `__tests__/second-lock.test.ts` fails when
  one is missing.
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
- **A button that may not shrink pushes the page sideways** at large text.
  `flex-none` and `whitespace-nowrap` both do it: add `max-w-full` and let the
  words wrap. The shared button classes already do.
- **Movement asks first.** `glideTo()` and `isCalm()` (`calm.ts`) keep still
  for somebody whose phone says "Reduce motion".
- **A double tap is one tap.** `double-tap.tsx` stops the second half when what
  was tapped has gone and something else is there. An arrow that is there to be
  tapped fast says `data-again`. A button that stays, and only changes its
  words, needs its own guard (`ONE_TAP_MS`).
- **A page for the ads person** has no founder menu, so `Page` cannot be used
  there (`(marketing-view)`).
- **A page that has moved** goes in `MOVED` in `next.config.ts`.
- **Uploads stop at 4.5 MB** on Vercel. Say 4 MB, and check it on the phone.

## Tours

`guide/tours.ts` says what each tour points at, by its `data-tour` name. When
you move or rename something that has one, `__tests__/tours.test.ts` tells you.
