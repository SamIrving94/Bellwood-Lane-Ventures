# Scout test set

**What this is:** a list of real listing blurbs that **you** have labelled.
We replay them against the model. It tells us how often the scout's read
agrees with you.

**Why:** the scout's model read adds points to a lead. Until Dec 2026
nothing checked whether that read was right.

## The three steps

### 1. Pull listings (2 minutes, no cost)

```sh
npx tsx scripts/run-with-prod-env.mts scripts/scout-eval-export.mts
```

- Reads the leads table. **Changes nothing** in the database.
- Writes `packages/scouting/evals/motivation.cases.jsonl`.
- Safe to run again. It keeps your labels and only adds new listings.

### 2. Label them (about 1 hour for 100)

Open the file. Each line is one listing. Change `"label": null` to one of:

| Label | Use it when the blurb… |
|:---|:---|
| `"strong"` | **states a reason** to sell fast or cheap. Executors, repossession, cash buyers only, quick sale wanted, relocating, divorce, landlord selling up, vacant with no chain. |
| `"some"` | has a **softer hint** only. No onward chain, needs modernising, tenant in situ, short lease, was at auction. |
| `"none"` | has **nothing**. "Must be seen" and "priced to sell" are filler. Most listings are this. |

Rules:

- **Judge the text only.** Not the price, not the photos, not what you know.
- **Go with your first read.** If you are unsure, pick the lower one.
- `"note"` is for you. The model never sees it.
- Leave `null` on any line you want to skip. Skipped lines are not scored.

### 3. Run it (pennies)

```sh
npx tsx scripts/scout-eval-motivation.mts
```

Compare two models:

```sh
npx tsx scripts/scout-eval-motivation.mts --models anthropic/claude-haiku-4.5,<another model id>
```

Try it first on the invented examples:

```sh
npx tsx scripts/scout-eval-motivation.mts --cases packages/scouting/evals/motivation.cases.example.jsonl
```

Needs `OPENROUTER_API_KEY` (in `apps/api/.env.local`). A model id that
OpenRouter does not list is refused before any money is spent.

## How to read the result

| Line | Meaning | Bad number means |
|:---|:---|:---|
| **"Strong" it got right** | Of the listings the model called strong, how many you agree with. | It wastes shortlist places. |
| **Your "strong" it found** | Of the listings you called strong, how many the model found. | It loses leads. |
| **Quote found in the text** | The model must quote the listing. This counts quotes that really are in it. | It is making evidence up. |
| **Disagreements** | Every listing where you and the model differ. | Read these first. They show *why*. |

There is **no single accuracy score**, on purpose. Most listings are
"none". A model that said "none" to everything would score high and find
nothing.

## Limits to know

- **The set leans towards good leads.** The leads table only holds
  listings the scout kept. Listings it read and threw away are not stored.
  So this set cannot show a signal the scout missed on a rejected listing.
- **Under about 30 labelled cases the numbers mean little.** Aim for 100.
- **Your labels are the answer key.** If two of you label, expect to
  disagree on some. That is normal. Note the hard ones.

## What is in git and what is not

| File | In git? | Why |
|:---|:---|:---|
| `motivation.cases.example.jsonl` | Yes | Invented blurbs. Shows the shape. |
| `motivation.cases.jsonl` | **No** | Real addresses. Keep a copy somewhere safe. |
| `results/` | **No** | Real addresses in the disagreement lists. |

## Where the code lives

- Prompt and answer checks: `packages/scouting/src/motivation-prompt.ts`.
  The live scout and the test set both import it, so they cannot drift.
- Quote check: `packages/scouting/src/quote-check.ts`.
- Scoring arithmetic: `packages/scouting/src/motivation-eval.ts`.

_Not built yet:_ test sets for the dealbreaker screen and for Gazette /
charge notices (report ranks 1 and 2).
