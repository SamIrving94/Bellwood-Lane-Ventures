# The AVM backtest: how we know if the valuation engine is any good

_Last verified against the code: 2026-12-13._

The Sep 2026 review (`docs/research/scout-appraisal-review-2026-09.md`)
said the AVM should not change again until it is measured. This is the
measurement. It answers one question, monthly, with real sales: **when
the engine said £X, what did the house actually sell for?**

## The loop

1. **Freeze.** Every `runAVM` call site saves an `AvmSnapshot` the moment
   the number is produced: the input, the full result, the point estimate,
   the range, the offer, the confidence label, the comps path, the engine's
   git sha and the offer-config version. The appraisal fields are never
   edited afterwards. Call sites: `pipeline-appraise` and `lead-appraise`
   crons, the deal "Generate offer" and lead "Appraise" actions, the admin
   backfill and batch appraiser, and the public quote route (through the
   `onAvm` hook on `generateInstantOffer`, so the AVM payload never rides on
   the public response).
2. **Match.** `/cron/avm-backtest` runs on the 28th of each month at 06:00
   UTC, after HM Land Registry publishes the previous month's Price Paid
   Data. For every pending snapshot it pulls that postcode's sales (free
   API, one call per postcode, 250 postcodes per run, 300 ms apart) and
   looks for the **first sale after the appraisal date** at the **same
   house**. Matching reuses the scout's address normaliser: a confident
   score (≥ 0.85) is required, so 12 never pairs with 12A or Flat 12.
3. **Exclude.** Properties we bought (a deal that exchanged or completed
   at that address) are marked `excluded`. Our purchase price is a
   discounted deal, not market value. The resale-based test for those
   deals stays in `scripts/avm-backtest.mts`.
4. **Expire.** A snapshot still unsold 18 months after the appraisal is
   marked `expired`. A sale later than that is a different test.
5. **Report.** The whole matched cohort is rolled up and stored as an
   `AgentEvent` (`avm_backtest`), one deduped founder card is refreshed
   for the month, and the dashboard page reads the latest event.

## What the numbers mean

| Metric | Meaning | Read it as |
|:--|:--|:--|
| Median error (MdAPE) | Half the estimates were closer than this | The headline. Target under 8% |
| Mean error (MAPE) | Average miss, dragged by wild ones | Compare with the median; a big gap means a fat tail |
| Median bias | Where the typical estimate sits vs the sale | Positive leans high. Negative leans low |
| Within 10% / 20% | Share of estimates that close | Industry PE10 / PE20 |
| Range caught the sale | Share of sales inside the low–high range | The range is labelled "80%". If this reads 50%, the label is wrong |

Segments: confidence label, comps path (radius comps / postcode comps /
no comps), source (scout lead / deal / quote / batch / backfill), sale
price band, property type, engine version, floor-area source.

The floor-area segment (`byFloorAreaSource` in the stored rollup) reads
`resultJson.floorAreaSource` off each frozen snapshot:

| Label | Meaning |
|:--|:--|
| `epc_uprn` | Sized from the home's own EPC certificate, by UPRN (from 18 Oct 2026) |
| `propertydata` | Sized by an address match. Before 18 Oct 2026 a leading-house-number match; after, a strict same-home match |
| `caller` | Someone typed the size in |
| `none` | The engine ran with no verified size (`null`) |
| `unknown` | Field missing or not one of the above. Kept apart from `none` on purpose |

Rollups stored before 21 Oct 2026 have no `byFloorAreaSource`; the
dashboard table appears from the next monthly run.

## Worst misses (13 Dec 2026)

Founder ask: "a model running over the top to check the AVM... and be able
to suggest improvements". Each monthly run now also stores **the worst
tenth of the matched sales** (never fewer than 10, never more than 40) and
what they share. It is a place to look, not a finding, and it changes
nothing in the engine.

The split that keeps it honest:

- **Code counts.** `computeWorstMisses` picks the worst misses and, for
  each feature (direction, confidence, comps path, comps used, floor-area
  source, type, sale-price band, source, engine version, postcode area,
  months from appraisal to sale), counts how many of the worst carry a
  value against how many of ALL matched sales do. A value is listed only
  with 3+ of the worst behind it and at 1.5 times its share of the cohort.
- **The model only points.** One call a month (feature `avm_worst_misses`)
  names up to 4 combinations of 1 to 3 features and writes a title, a
  reading and a "to test first". Its input is labels and bands: **no
  address, no postcode, no price**.
- **Code checks the model.** `verifyNotes` counts every combination
  itself. A note is dropped if it cites a miss that is not on the list,
  cites one that does not fit what it names, does not hold up when counted,
  or puts a figure in its own words. How many were proposed and why any
  were dropped is stored, so the read can be measured.
- **It runs last.** The reading, the founder card and the heartbeat are
  stored first. A failed, slow or missing model costs the month nothing;
  the page then shows the counts alone and says why there is no read.

Under 30 matched sales there is no list and no model call. The block is
stored on the `avm_backtest` event as `worstMisses` (`{ facts, read }`); a
miss names its house by snapshot id only, and the dashboard looks the
address up for the founder.

**A suggestion from this read is never a reason to change the AVM.** Try
it on the hold-out first, as below.

## Sample-size honesty

- Under **30** matched sales: no verdict. The card says "too few".
- Under **200**: directional only.
- A **segment** needs about **100** sales before it means anything
  (`MIN_SAMPLE_FOR_SEGMENT`). The dashboard greys out any segment row
  under 100 and marks it "too few".
- The first matches land a few months after the first snapshots. A sale
  takes months to complete and register.

## Where to look

- Dashboard: **Valuation accuracy**, in the menu under Settings and help
  (`/appraisals/backtest`).
- Founder card: one per month, `avm-backtest:<yyyy-mm>`.
- Manual run: `POST https://bellwood-api.vercel.app/cron/avm-backtest`
  with `Authorization: Bearer $CRON_SECRET`.
- Watchdog: heartbeat `avm-backtest`, alert after 35 days of silence.
- **A postcode it could not read is left alone** (13 Dec 2026). The cron
  reads the Land Registry with `fetchPricePaidWithAddresses`, which throws
  on a refused or failed call. Those appraisals are not stamped as checked
  and not written off; they are tried again next run. Before this, a failed
  call looked like "no sales": on 28 Nov 2026 all 75 calls came back 403 and
  the run recorded a clean month.
- **A run that read nothing records no heartbeat**, and its founder card
  says "could not read the Land Registry" instead of "too few to read yet".

## Method changes the backtest must split on

- **18 Oct 2026: floor area from the home's own EPC certificate (by UPRN).**
  Snapshots from then on carry `floorAreaSource: 'epc_uprn'` when that path
  sized the home (else `propertydata` with the strict address match, or
  `caller`). Compare cohorts by engine version (before vs after this commit)
  and by the floor-area segment. Read `epc_uprn` against `propertydata`
  only once each has about 100 matched sales; until then the table is a
  count, not a verdict. `propertydata` mixes the old loose match and the
  new strict one, so pair it with the engine version. Why it was allowed during the freeze: see
  CLAUDE.md, "One override, on measured evidence".
- **25 Oct 2026: size-led blend.** On the radius path, with the subject's
  size known and 4+ comps sized, the £/sqft estimate carries 70%, and
  comps are sized from the EPC register. Those snapshots carry
  `+sqft_led(n)` in `avmSources` and `sqftEvidence.sizeLed: true`; split
  on that and on engine version. Measured before shipping on the hold-out
  (`scripts/avm-holdout.mts`): 209 real sales, median error 15.6% →
  12.3%. The backtest is still the real verdict.
- **13 Dec 2026 (proposed on a draft PR; ships only on the founder's yes):
  the home's own last sale.** When the home has sold before (strict
  `sameHome` match, at least 6 months ago, at least £20k) and the local UK
  HPI for its type is known, that price at today's prices is blended into
  the comp figure: 60% when it sold under 12 years ago, 30% when older
  (`own-sale-blend.ts`). The sale is looked up 31 years back (the HPI starts
  in 1995); the own-sale FLAG still reads only a sale from the last 5 years,
  and now compares it with the comps-only figure. Those snapshots carry
  `+own_sale(60)` or `+own_sale(30)` in `avmSources` and `ownSaleBlend` in
  the result; split on that and on engine version.
  **Why:** the worst misses were flats with no verified size (30.5% median
  error, all over-valued), estate blocks, and small or cheap homes in mixed
  areas. The comps cannot see an estate or a small flat among large ones;
  the home's own sale can. Changing the size maths did not help (every size
  variant was within noise on the design set).
  **Measured first:** weights chosen on 610 OTHER May–Jul 2026 sales in the
  same 14 districts, then checked once on the hold-out's 208: median error
  13.8% → 9.7% (bootstrap −4.0 pts, 95% range −7.4 to −0.7); flats 19.7% →
  12.0%; houses 9.9% → 7.0%; unsized 30.5% → 22.1%. 178 of the 208 had an
  earlier sale; 59 moved over 10 points closer, 6 over 10 points further.
  **Case against:** a home bought cheap and done up since is pulled down
  (safe for a buyer, wrong for a seller wanting a figure); the hold-out does
  not model PropertyData's bedroom filter or the external AVM, so the live
  gain may be smaller. The backtest is still the real verdict.
- **13 Dec 2026, with the own-sale blend: the honest range (display only).**
  The engine's ±3/5/8% band holds well under half of real prices. The lead
  page now shows "8 in 10 homes like this sell within ±X%", X the 80th
  percentile of absolute error on 818 May–Jul 2026 sales for that kind of
  home (`typical-range.ts`):

  | Kind | ±X% | Sales |
  |:---|:---|:---|
  | House, own sale under 12 years | 16% | 171 |
  | House, own sale older | 25% | 145 |
  | House, no usable own sale | 40% | 80 |
  | Flat, own sale under 12 years | 22% | 244 |
  | Flat, own sale older | 36% | 110 |
  | Flat, no usable own sale | 49% | 68 |

  It changes no figure, offer or check. Re-measure the table when the
  method changes, and check it against the backtest's own matched sales
  once there are enough of each kind. Founders only.
- **Proposed, not built (22 Oct 2026): category A, same-type comps only on
  the Land Registry postcode fallback.** Evidence and the case against:
  `docs/proposals/AVM-COMP-FILTER-FIX.md`. (Its second proposal, the
  near-ring weight, was withdrawn on 25 Oct after the hold-out showed no
  gain.)

## Before the backtest reads: the hold-out

`scripts/avm-holdout.mts` values real recent sales as of just before each
sold (comps from the 12 months before, never the sale itself or later
ones), using free Land Registry, postcodes.io and EPC register data, and
reports median error per method variant. It models the radius method; it
does not call production (no PropertyData comps, no bedroom filter, no
external AVM). Use it to compare a proposed change against today before
it ships; the backtest then confirms on our own appraisals.

Choose weights on sales OUTSIDE the hold-out, then read the hold-out once.
The own-sale blend (13 Dec 2026) was tuned on 610 other May–Jul 2026 sales
in the same districts before its 208 were read; tuning on the hold-out
itself would make its number flattering.

## Rules

- **Every new `runAVM` call site must call `saveAvmSnapshot`.** An
  appraisal that is not frozen cannot be judged.
- **Never edit the frozen fields.** Only the outcome columns are appended.
- **Never loosen the match to fuzzy.** A wrong house's price against our
  estimate poisons the one metric this exists to protect.
- **Judge an engine version against its own rows.** The engine-version
  segment is how a change is measured: ship it, wait, compare.

## Key files

| What | Where |
|:--|:--|
| Model | `packages/database/prisma/schema.prisma` → `AvmSnapshot` |
| Freeze helper | `packages/valuation/src/backtest-snapshot.ts` |
| Scorer (MdAPE, bias, PE10/20, coverage) | `packages/valuation/src/backtest.ts` |
| Matcher + report roll-up | `apps/api/app/cron/_lib/avm-backtest.ts` |
| Worst misses: picking and counting | `apps/api/app/cron/_lib/avm-worst-misses.ts` |
| Worst misses: the model read | `apps/api/app/cron/_lib/avm-worst-misses-read.ts` |
| Worst misses: page data | `apps/app/lib/worst-misses-view.ts` |
| Cron | `apps/api/app/cron/avm-backtest/route.ts`, schedule in `apps/api/vercel.json` |
| Dashboard | `apps/app/app/(authenticated)/appraisals/backtest/page.tsx` |
| Tests | `packages/valuation/src/__tests__/backtest*.test.ts`, `apps/api/__tests__/avm-backtest.test.ts`, `avm-worst-misses.test.ts`, `avm-backtest-route.test.ts`, `apps/app/__tests__/worst-misses-view.test.ts` |
