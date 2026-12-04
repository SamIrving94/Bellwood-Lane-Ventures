/**
 * Lead Scorer (scorer.ts)
 *
 * Produces a 0–100 composite score + Verdict, built to answer the two questions
 * the business runs on — with every input surfaced for transparency (trust):
 *
 *   Pillar 1 · ACQUISITION LIKELIHOOD (cap 45) — can we buy it cheap / will they
 *     deal? Lead type (probate…), days on market, unmodernised condition, price
 *     reductions, chain-free/cash-only distress, probate execution signals.
 *
 *   Pillar 2 · ROI / DEAL QUALITY (cap 40) — how much do we make? The BMV
 *     discount (asking vs AVM) and deal-model cash ROI. Only known AFTER an
 *     appraisal, so it is added in a SECOND stage (see combineScore). Before
 *     appraisal a provisional equity-vs-area proxy stands in, clearly labelled.
 *
 *   Modifiers — market trend (cap 10) and risk (±10: flood/EPC/lease/planning).
 *
 * Every contribution is captured as a Factor so the UI can render the full
 * "why this score" breakdown verbatim, and the single biggest factor is exposed
 * as the leading indicator. Contact quality is NOT scored (a strong deal with no
 * phone number is still strong); the old "hot probate window" recency bonus is
 * gone (unreliable proxy for motivation).
 */

import type { PricePaid } from '@repo/property-data/src/hmlr';
import { isSyntheticPricePaid } from '@repo/property-data/src/hmlr';
import type { Hpi } from '@repo/property-data/src/hmlr-hpi';
import type { EnrichedLead } from './enrichment';
import {
  MOTIVATION_SIGNAL_LABELS,
  type MotivationSignal,
  motivationBeyondList,
} from './motivation-signals';
import {
  DEFAULT_SCORER_CONFIG,
  type EquityBand,
  type ScorerConfig,
} from './scorer-config';

export { DEFAULT_SCORER_CONFIG } from './scorer-config';
export type { ScorerConfig } from './scorer-config';

export type Verdict =
  | 'STRONG'
  | 'VIABLE'
  | 'THIN'
  | 'PASS'
  | 'INSUFFICIENT_DATA';

/** The pillar/modifier a factor belongs to. */
export type ScoreDimension = 'acquisition' | 'roi' | 'marketTrend' | 'risk';

/** A single signed contribution to the score — the unit of transparency. */
export interface ScoreFactor {
  label: string;
  points: number;
  dimension: ScoreDimension;
  tone?: 'positive' | 'negative' | 'neutral';
  /** True for the pre-appraisal equity proxy standing in for real ROI. */
  provisional?: boolean;
}

export interface ScoreBreakdown {
  acquisition: number;
  roi: number;
  marketTrend: number;
  risk: number;
  total: number;
  verdict: Verdict;
  /** True once the ROI pillar reflects a real appraisal (BMV + cash ROI). */
  appraised: boolean;
  /**
   * `total` renormalised onto the points that were actually EARNABLE for this
   * lead, 0–100 — the number the scouting pipeline's keep/drop gate uses.
   *
   * Why: at sourcing time the ROI pillar (cap 40) is structurally blank, so
   * `total` under-reads every unappraised lead by roughly 40 points and the
   * residual spread is dominated by whether the postcode happened to have
   * price-paid data (a 9-point equity band) or not (a 4-point stub). Comparing
   * that against a post-appraisal band gated on missing data, not lead quality.
   * Dividing by `achievablePoints` removes the blank headroom, so two leads with
   * identical acquisition signals score the same whatever data was available.
   *
   * Once appraised every pillar is live, so this is simply `total` — the raw
   * score and the verdict bands are the comparable scale from then on.
   */
  sourcingScore: number;
  /**
   * The denominator behind `sourcingScore`: acquisition cap + the ROI ceiling
   * that was reachable for this lead + market-trend cap. Risk is excluded on
   * purpose — it is a signed modifier applied to the numerator, not points a
   * lead earns, so counting it would penalise every lead with no risk data.
   */
  achievablePoints: number;
  marketTrendLabel: string;
  riskFlags: string[];
  factors: ScoreFactor[];
  /** The single biggest positive driver — the headline "why". */
  leadingIndicator: ScoreFactor | null;
  rationale: string;
}

export interface LeadSignals {
  reductionCount?: number;
  velocityScore?: number;
  daysOnMarket?: number | null;
  discountPercent?: number | null;
  listingType?: string;
  /** True when the listing is non-residential (pub / shop / office / unit). */
  commercial?: boolean;
  percentOver65?: number | null;
  percentOver75?: number | null;
  floodRisk?: string | null;
  epcRating?: string | null;
  remainingLeaseYears?: number | null;
  tenure?: 'freehold' | 'leasehold' | 'unknown' | null;
  planningRefusalCount?: number;
  marriageValueLease?: boolean;
  leaseUrgency?: number;
  /**
   * Pre-computed ripe-for-modernisation assessment (modernisation.ts),
   * built from the property's OWN EPC + sale history — deliberately not
   * derivable from the postcode-level epcRating above.
   */
  modernisation?: { points: number; reasons: string[] } | null;
  /**
   * What the listing text itself says about the seller (motivation-llm.ts).
   * Only `strong` / `some` reach here; a 'none' read is passed as null.
   */
  motivation?: {
    level: 'strong' | 'some';
    signals: MotivationSignal[];
  } | null;
}

/** ROI inputs from the appraisal (stage 2). */
export interface DealRoiInput {
  /** How far the asking price sits BELOW the AVM market value, as a percent. */
  bmvDiscountPct?: number | null;
  /** Deal-model cash ROI as a percent (e.g. 22 = 22%). */
  cashRoiPct?: number | null;
  /** AVM confidence — gates the ROI credit (a thin AVM makes BMV/ROI unreliable). */
  avmConfidence?: 'high' | 'medium' | 'low' | null;
  /** Number of comps behind the AVM. 0 → no ROI credit (the AVM is a guess). */
  comparableCount?: number | null;
  /**
   * The house-price AVM can't value this property (e.g. a 5+ bed HMO / multi-let,
   * which needs a £/room or yield basis). When true the ROI pillar earns no
   * credit — a house AVM's BMV/ROI on an HMO is meaningless.
   */
  avmUnreliable?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────

function add(
  factors: ScoreFactor[],
  label: string,
  points: number,
  dimension: ScoreDimension,
  tone?: ScoreFactor['tone'],
  provisional?: boolean
): void {
  if (points === 0 && tone !== 'neutral') return;
  factors.push({ label, points, dimension, tone, provisional });
}

/** First band whose threshold the value clears (bands are high → low). */
function pickBand(bands: EquityBand[], value: number): EquityBand | null {
  return (
    bands.find((b) => value >= b.minRatio) ?? bands[bands.length - 1] ?? null
  );
}

function sumDimension(factors: ScoreFactor[], dim: ScoreDimension): number {
  return factors
    .filter((f) => f.dimension === dim)
    .reduce((s, f) => s + f.points, 0);
}

const LISTING_TYPE_LABELS: Record<string, string> = {
  'repossessed-properties': 'Repossessed',
  'quick-sale-properties': 'Quick sale',
  'reduced-properties': 'Price reduced',
  'slow-to-sell-properties': 'Stale listing',
  'derelict-properties': 'Derelict',
  'unmodernised-properties': 'Unmodernised',
  'back-on-market': 'Back on market',
  'properties-with-no-chain': 'No chain',
  'cash-buyers-only-properties': 'Cash only',
  'auction-properties': 'Auction',
  'short-lease-properties': 'Short lease',
  'poor-epc-score': 'Poor EPC',
};

const DISTRESS_LISTINGS = new Set([
  'repossessed-properties',
  'cash-buyers-only-properties',
  'properties-with-no-chain',
  'back-on-market',
]);

function leadTypeLabel(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

// ─────────────────────────────────────────────────────────────────────────
// Pillar 1 — acquisition likelihood
// ─────────────────────────────────────────────────────────────────────────

function scoreAcquisition(
  lead: EnrichedLead,
  signals: LeadSignals | undefined,
  factors: ScoreFactor[],
  config: ScorerConfig
): number {
  const before = factors.length;

  // Lead type (probate…)
  const typeKey = lead.leadType.toLowerCase().replace(/\s+/g, '_');
  const typePoints = config.leadTypeScores[typeKey] ?? config.leadTypeFallback;
  const niceTypeLabel = signals?.listingType
    ? (LISTING_TYPE_LABELS[signals.listingType] ?? leadTypeLabel(typeKey))
    : leadTypeLabel(typeKey);
  add(factors, niceTypeLabel, typePoints, 'acquisition');

  // Days on market — the longer it sits, the more motivated the seller.
  if (typeof signals?.daysOnMarket === 'number' && signals.daysOnMarket > 0) {
    const band = pickBand(config.daysOnMarketBands, signals.daysOnMarket);
    if (band && band.points > 0) {
      add(
        factors,
        `${band.label} (${signals.daysOnMarket}d)`,
        band.points,
        'acquisition'
      );
    }
  }

  // Unmodernised / condition — fewer buyers, priced to move, refurb upside.
  if (signals?.listingType) {
    const condPts = config.conditionScores[signals.listingType];
    if (condPts && condPts > 0) {
      add(
        factors,
        `${LISTING_TYPE_LABELS[signals.listingType] ?? 'Condition'}`,
        condPts,
        'acquisition'
      );
    }
  }

  // Price-reduction velocity (accelerating drops = a seller chasing the market).
  if (signals?.velocityScore && signals.velocityScore > 0) {
    let pts = 0;
    if (signals.velocityScore >= 1.0) pts = config.velocityMax;
    else if (signals.velocityScore >= 0.5)
      pts = Math.round(config.velocityMax * 0.66);
    else if (signals.velocityScore >= 0.2)
      pts = Math.round(config.velocityMax * 0.33);
    else if (signals.velocityScore >= 0.05) pts = 1;
    if (pts > 0) {
      const drops =
        typeof signals.reductionCount === 'number' && signals.reductionCount > 0
          ? ` (${signals.reductionCount} drops)`
          : '';
      add(factors, `Accelerating price drops${drops}`, pts, 'acquisition');
    }
  }

  // Chain-free / cash-only / repossession distress.
  if (signals?.listingType && DISTRESS_LISTINGS.has(signals.listingType)) {
    add(factors, 'Distressed sale signal', config.distressBonus, 'acquisition');
  }

  // Motivation the listing text states outright (LLM read, closed
  // vocabulary). Labelled with the signals so the founder sees WHY.
  // Only what the source list did not already say earns points: the list
  // has paid for its own fact above (lead type, distress bonus).
  const fresh = signals?.motivation
    ? motivationBeyondList(signals.motivation, signals.listingType)
    : null;
  if (fresh) {
    const pts = config.motivationSignalPoints[fresh.level];
    const named = fresh.signals
      .slice(0, 3)
      .map((sig) => MOTIVATION_SIGNAL_LABELS[sig] ?? sig)
      .join(', ');
    add(factors, `Listing text: ${named}`, pts, 'acquisition');
  }

  // Probate execution signals.
  if (lead.solicitorFirm) {
    add(factors, 'Solicitor identified', config.solicitorBonus, 'acquisition');
  }
  if (lead.grantType === 'letters_of_administration') {
    add(
      factors,
      'Letters of administration (unplanned)',
      config.lettersOfAdminBonus,
      'acquisition'
    );
  }

  // Non-residential listings are detected at sourcing and badged in the UI,
  // but the flag never reached the scorer — so a pub ranked against a
  // three-bed semi on equal terms and could take a paid shortlist slot. Kept
  // (the founder wants to see them) but pushed down, not filtered out.
  if (signals?.commercial) {
    add(
      factors,
      'Commercial premises (not a standard residential deal)',
      config.commercialPenalty,
      'acquisition',
      'negative'
    );
  }

  // Short-lease marriage value motivates a sale.
  if (signals?.marriageValueLease) {
    const urgency = Math.min(1, Math.max(0, signals.leaseUrgency ?? 0));
    const pts =
      config.marriageValueBase +
      Math.round(urgency * config.marriageValueUrgencyMax);
    add(
      factors,
      'Short lease motivates sale (marriage value)',
      pts,
      'acquisition'
    );
  }

  // Ripe for modernisation — the refurb-arbitrage thesis as points. The
  // evidence (own EPC band + certificate age, dated heating, long tenure,
  // condition badges) is assembled per lead by assessModernisation and
  // passed in pre-computed, because it needs the property's OWN certificate
  // while signals.epcRating carries the postcode average. This is what
  // stops the scout burying exactly the stock the founder buys: the −4
  // Poor-EPC risk factor above stays honest for the risk verdict, and this
  // outweighs it when the evidence says the discount is fixable.
  if (signals?.modernisation && signals.modernisation.points > 0) {
    add(
      factors,
      `Ripe for modernisation — ${signals.modernisation.reasons[0] ?? 'condition evidence'}`,
      signals.modernisation.points,
      'acquisition',
      'positive'
    );
  }

  // Clamp the pillar to its cap.
  const raw = factors.slice(before).reduce((s, f) => s + f.points, 0);
  const capped = Math.min(config.dimensionCaps.acquisition, raw);
  if (capped < raw) {
    // Trim the overflow off the smallest positive factor so the displayed
    // factors still sum to the shown pillar total (transparency).
    factors.push({
      label: `Acquisition cap (${config.dimensionCaps.acquisition})`,
      points: capped - raw,
      dimension: 'acquisition',
      tone: 'neutral',
    });
  }
  return capped;
}

// ─────────────────────────────────────────────────────────────────────────
// Pillar 2 — ROI / deal quality
// ─────────────────────────────────────────────────────────────────────────

/**
 * Provisional pre-appraisal ROI proxy: estate value vs area average.
 *
 * Returns the CEILING alongside the points, because the sourcing gate scores a
 * lead as a proportion of what it could have earned. How much the proxy could
 * ever have paid depends on which data existed: a lead with an estate value and
 * an area comparable can reach the top equity band, one with no comparable can
 * only ever reach the `equityNoComparable` stub, and one with no value at all
 * can earn nothing. Measuring all three against the full 40-point ROI cap is
 * exactly the flaw that made the old gate a data-availability lottery.
 */
/** Condition badges that count as "the discount has a fixable reason". */
const CONDITION_EVIDENCE_BADGES = new Set([
  'derelict-properties',
  'unmodernised-properties',
  'poor-epc-score',
]);

/**
 * Two-sided pre-appraisal ROI proxy. The old monotonic bands scored value
 * vs area RISING — 1.5× the street earned 15 points while 40% under it
 * earned 3, five-to-one the wrong way round for a below-the-street buyer.
 * Now the DISCOUNT side wins when the condition evidence explains it, the
 * unexplained discount keeps the honest "check why" treatment, and a price
 * under 40% of the street (classifyTrack's house-shape floor) earns a token
 * whatever the evidence — that is usually a flat wearing a house's
 * postcode. Post-appraisal the real BMV/ROI bands replace all of this.
 */
function scoreEquityProxy(
  lead: EnrichedLead,
  pricePaid: PricePaid | null,
  signals: LeadSignals | undefined,
  factors: ScoreFactor[],
  config: ScorerConfig
): { points: number; ceiling: number } {
  if (!lead.estateValuePence) return { points: 0, ceiling: 0 };
  const cap = config.dimensionCaps.roi;
  // Synthetic price-paid records carry a hash-derived avgPrice. Scoring a
  // lead's equity against an invented area average is worse than scoring it
  // against nothing, so treat synthetic exactly as "no comparable".
  const avgAreaPence =
    pricePaid?.avgPrice && !isSyntheticPricePaid(pricePaid)
      ? pricePaid.avgPrice * 100
      : null;
  const ep = config.equityProxy;
  const bestPossible = Math.max(
    ep.discountDeep,
    ep.discountSolid,
    ep.aboveAreaHigh
  );
  if (!avgAreaPence) {
    // The label states WHICH of the two happened — "no comparable came back"
    // and "the comparable that came back was fabricated" are different facts
    // about this lead, and the founder reads this list as evidence.
    const label = isSyntheticPricePaid(pricePaid)
      ? 'Value present, area comp was fallback data — not scored (ROI pending appraisal)'
      : 'Value present, no area comp (ROI pending appraisal)';
    add(factors, label, config.equityNoComparable, 'roi', 'neutral', true);
    return {
      points: config.equityNoComparable,
      ceiling: Math.min(cap, config.equityNoComparable),
    };
  }

  const ratio = lead.estateValuePence / avgAreaPence;
  const discountPct = Math.round((1 - ratio) * 100);
  const hasConditionEvidence = Boolean(
    (signals?.modernisation && signals.modernisation.points > 0) ||
      (signals?.listingType &&
        CONDITION_EVIDENCE_BADGES.has(signals.listingType))
  );

  let pts: number;
  let label: string;
  let tone: ScoreFactor['tone'];
  if (ratio < 0.4) {
    pts = ep.notComparableFloor;
    label = `Far below area (${discountPct}%) — may not be comparable stock`;
    tone = 'neutral';
  } else if (ratio < 0.95 && hasConditionEvidence) {
    pts =
      ratio <= 0.7
        ? ep.discountDeep
        : ratio <= 0.85
          ? ep.discountSolid
          : ep.discountEdge;
    label = `Discounted ${discountPct}% vs area, condition explains it`;
    tone = 'positive';
  } else if (ratio < 0.95) {
    pts = ep.discountNoReason;
    label = `Priced ${discountPct}% below area, no condition reason — check why`;
    tone = 'neutral';
  } else if (ratio < 1.05) {
    pts = ep.nearArea;
    label = 'Priced at the area average (comparable confirms the value)';
    tone = 'neutral';
  } else {
    pts = ratio >= 1.2 ? ep.aboveAreaHigh : ep.aboveArea;
    label =
      ratio >= 1.2
        ? 'High-value vs area (equity, no discount)'
        : 'At or above the area average (equity, no discount)';
    tone = 'neutral';
  }

  add(factors, `${label} (ROI pending appraisal)`, pts, 'roi', tone, true);
  return { points: pts, ceiling: Math.min(cap, Math.max(pts, bestPossible)) };
}

/**
 * Real ROI factors from an appraisal. Returns factors only (dimension 'roi');
 * combineScore folds them into a full breakdown.
 */
export function scoreDealRoi(
  input: DealRoiInput,
  config: ScorerConfig = DEFAULT_SCORER_CONFIG
): ScoreFactor[] {
  const factors: ScoreFactor[] = [];

  // Confidence gate: BMV + cash ROI both rest on the AVM, so a thin/low-
  // confidence AVM makes them unreliable. Damp the credit accordingly — and a
  // 0-comp AVM (a fallback guess) earns NONE. This stops a lead reading STRONG
  // off a single comparable.
  const conf = input.avmConfidence ?? null;
  const unreliable =
    input.comparableCount === 0 || input.avmUnreliable === true;
  const mult = unreliable
    ? 0
    : conf
      ? (config.roiConfidenceMultiplier[conf] ?? 1)
      : 1;
  const damp = (pts: number) => Math.round(pts * mult);
  // Track whether there WAS a credit to damp, so the dampening note fires even
  // when the multiplier zeroes it out (0 comps) — never a silent haircut.
  let hadCredit = false;

  if (typeof input.bmvDiscountPct === 'number') {
    if (input.bmvDiscountPct < 0) {
      // Asking is ABOVE the modelled market value — no BMV credit. (pickBand
      // would otherwise floor to the lowest positive band and wrongly award
      // points to an over-priced listing.)
      add(
        factors,
        `Asking ${Math.abs(input.bmvDiscountPct).toFixed(0)}% ABOVE market — no BMV`,
        0,
        'roi',
        'neutral'
      );
    } else {
      const band = pickBand(config.bmvBands, input.bmvDiscountPct);
      if (band && band.points > 0) {
        hadCredit = true;
        add(
          factors,
          `${band.label} (${input.bmvDiscountPct.toFixed(0)}% BMV)`,
          damp(band.points),
          'roi',
          'positive'
        );
      }
    }
  }
  if (typeof input.cashRoiPct === 'number') {
    if (input.cashRoiPct <= 0) {
      // A loss-making deal earns no ROI credit.
      add(
        factors,
        `Cash ROI ${input.cashRoiPct.toFixed(0)}% — loss, no credit`,
        0,
        'roi',
        'neutral'
      );
    } else {
      const band = pickBand(config.roiBands, input.cashRoiPct);
      if (band && band.points > 0) {
        hadCredit = true;
        add(
          factors,
          `${band.label} (${input.cashRoiPct.toFixed(0)}%)`,
          damp(band.points),
          'roi',
          'positive'
        );
      } else {
        add(
          factors,
          `Cash ROI ${input.cashRoiPct.toFixed(0)}% — below hurdle`,
          0,
          'roi',
          'neutral'
        );
      }
    }
  }

  // Transparency: surface the confidence dampening so the founder sees WHY the
  // ROI credit was reduced (never a silent haircut) — even when it's zeroed.
  if (mult < 1 && hadCredit) {
    const reason = input.avmUnreliable
      ? 'Large/HMO property — house AVM unreliable, ROI not credited'
      : input.comparableCount === 0
        ? 'AVM has 0 comps — ROI credit removed (unreliable)'
        : `AVM confidence ${conf ?? 'low'} — ROI credit ×${mult}`;
    add(factors, reason, 0, 'roi', 'neutral');
  }
  return factors;
}

// ─────────────────────────────────────────────────────────────────────────
// Modifiers — market trend + risk
// ─────────────────────────────────────────────────────────────────────────

function scoreMarketTrend(
  hpi: Hpi | null,
  factors: ScoreFactor[],
  config: ScorerConfig
): { score: number; label: string } {
  const mt = config.marketTrend;
  const trend = hpi?.trend ?? null;
  const map: Record<
    string,
    { pts: number; label: string; tone: ScoreFactor['tone'] }
  > = {
    rising: { pts: mt.rising, label: 'Rising market', tone: 'positive' },
    stable: { pts: mt.stable, label: 'Stable market', tone: 'neutral' },
    declining: {
      pts: mt.declining,
      label: 'Declining market',
      tone: 'neutral',
    },
  };
  const chosen =
    trend && map[trend]
      ? map[trend]
      : {
          pts: mt.unknown,
          label: 'Market trend unknown',
          tone: 'neutral' as const,
        };
  add(
    factors,
    chosen.label,
    Math.min(config.dimensionCaps.marketTrend, chosen.pts),
    'marketTrend',
    chosen.tone
  );
  return {
    score: Math.min(config.dimensionCaps.marketTrend, chosen.pts),
    label: trend ?? 'unknown',
  };
}

function scoreRisk(
  signals: LeadSignals | undefined,
  factors: ScoreFactor[],
  config: ScorerConfig
): { score: number; flags: string[] } {
  const flags: string[] = [];
  if (!signals) return { score: 0, flags };
  const before = factors.length;

  const flood = (signals.floodRisk ?? '').toLowerCase();
  if (flood.includes('high')) {
    add(factors, 'High flood risk', -6, 'risk', 'negative');
    flags.push('flood: high');
  } else if (flood.includes('medium')) {
    add(factors, 'Medium flood risk', -3, 'risk', 'negative');
    flags.push('flood: medium');
  } else if (flood.includes('low')) {
    add(factors, 'Low flood risk', 1, 'risk', 'positive');
  }

  const epc = (signals.epcRating ?? '').toUpperCase();
  if (epc === 'F' || epc === 'G') {
    add(factors, `Poor EPC (${epc})`, -4, 'risk', 'negative');
    flags.push(`EPC ${epc}`);
  } else if (epc === 'E') {
    add(factors, 'Below-par EPC (E)', -2, 'risk', 'negative');
    flags.push('EPC E');
  } else if (epc === 'A' || epc === 'B' || epc === 'C') {
    add(factors, `Good EPC (${epc})`, 2, 'risk', 'positive');
  }

  if (
    signals.tenure === 'leasehold' &&
    typeof signals.remainingLeaseYears === 'number'
  ) {
    if (signals.remainingLeaseYears < 60) {
      add(
        factors,
        `Very short lease (${signals.remainingLeaseYears}y)`,
        -6,
        'risk',
        'negative'
      );
      flags.push(`lease ${signals.remainingLeaseYears}y`);
    } else if (signals.remainingLeaseYears < 80) {
      add(
        factors,
        `Short lease (${signals.remainingLeaseYears}y)`,
        -3,
        'risk',
        'negative'
      );
      flags.push(`lease ${signals.remainingLeaseYears}y`);
    } else if (signals.remainingLeaseYears > 125) {
      add(
        factors,
        `Long lease (${signals.remainingLeaseYears}y)`,
        1,
        'risk',
        'positive'
      );
    }
  } else if (signals.tenure === 'freehold') {
    add(factors, 'Freehold', 2, 'risk', 'positive');
  }

  if (signals.planningRefusalCount && signals.planningRefusalCount >= 3) {
    add(
      factors,
      `${signals.planningRefusalCount} planning refusals nearby`,
      -2,
      'risk',
      'negative'
    );
    flags.push(`${signals.planningRefusalCount} planning refusals nearby`);
  }

  const raw = factors.slice(before).reduce((s, f) => s + f.points, 0);
  const clamped = Math.max(
    config.dimensionCaps.riskMin,
    Math.min(config.dimensionCaps.riskMax, raw)
  );
  return { score: clamped, flags };
}

// ─────────────────────────────────────────────────────────────────────────
// Verdict, leading indicator, rationale
// ─────────────────────────────────────────────────────────────────────────

function verdictFromScore(
  total: number,
  hasCriticalData: boolean,
  config: ScorerConfig
): Verdict {
  if (!hasCriticalData) return 'INSUFFICIENT_DATA';
  if (total >= config.verdictThresholds.strong) return 'STRONG';
  if (total >= config.verdictThresholds.viable) return 'VIABLE';
  if (total >= config.verdictThresholds.thin) return 'THIN';
  return 'PASS';
}

function pickLeadingIndicator(factors: ScoreFactor[]): ScoreFactor | null {
  const positives = factors.filter((f) => f.points > 0);
  if (positives.length === 0) return null;
  return positives.reduce((best, f) => (f.points > best.points ? f : best));
}

function buildRationale(
  verdict: Verdict,
  total: number,
  leading: ScoreFactor | null,
  factors: ScoreFactor[],
  appraised: boolean
): string {
  if (verdict === 'INSUFFICIENT_DATA') {
    return 'Insufficient data to score — missing address or postcode.';
  }
  const word =
    verdict === 'STRONG'
      ? 'Strong'
      : verdict === 'VIABLE'
        ? 'Viable'
        : verdict === 'THIN'
          ? 'Thin'
          : 'Pass';
  const negatives = factors
    .filter((f) => f.points < 0)
    .sort((a, b) => a.points - b.points);
  let s = `${word} lead (${total}/100)`;
  if (leading) s += ` — leading indicator: ${leading.label.toLowerCase()}`;
  if (negatives[0]) s += `; pulled down by ${negatives[0].label.toLowerCase()}`;
  if (!appraised) s += ' (ROI provisional — not yet appraised)';
  return s + '.';
}

/**
 * Assemble a full breakdown from a set of factors.
 *
 * `roiCeiling` is the most the ROI pillar could have paid for THIS lead at THIS
 * stage — the full pillar cap once appraised, or whatever the provisional proxy
 * could reach pre-appraisal. It only feeds the normalised `sourcingScore`;
 * `total` and therefore `verdict` are computed exactly as before, so appraised
 * leads (which the dashboard and downstream crons key off) are untouched.
 */
function assemble(
  factors: ScoreFactor[],
  hasCriticalData: boolean,
  marketTrendLabel: string,
  riskFlags: string[],
  appraised: boolean,
  config: ScorerConfig,
  roiCeiling: number
): ScoreBreakdown {
  const acquisition = Math.min(
    config.dimensionCaps.acquisition,
    sumDimension(factors, 'acquisition')
  );
  const roi = Math.min(config.dimensionCaps.roi, sumDimension(factors, 'roi'));
  const marketTrend = sumDimension(factors, 'marketTrend');
  const risk = Math.max(
    config.dimensionCaps.riskMin,
    Math.min(config.dimensionCaps.riskMax, sumDimension(factors, 'risk'))
  );
  const total = Math.max(
    0,
    Math.min(100, acquisition + roi + marketTrend + risk)
  );
  const verdict = verdictFromScore(total, hasCriticalData, config);
  const leadingIndicator = pickLeadingIndicator(factors);
  const rationale = buildRationale(
    verdict,
    total,
    leadingIndicator,
    factors,
    appraised
  );

  // Guard the divisor: a pathological config (every cap zeroed) must degrade to
  // "score 0", never to NaN/Infinity leaking into the gate.
  const achievablePoints = Math.max(
    1,
    config.dimensionCaps.acquisition +
      Math.max(0, roiCeiling) +
      config.dimensionCaps.marketTrend
  );
  const sourcingScore = appraised
    ? total
    : Math.max(0, Math.min(100, Math.round((total / achievablePoints) * 100)));

  return {
    acquisition,
    roi,
    marketTrend,
    risk,
    total,
    verdict,
    appraised,
    sourcingScore,
    achievablePoints,
    marketTrendLabel,
    riskFlags,
    factors,
    leadingIndicator,
    rationale,
  };
}

// ─────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────

/**
 * Stage 1 — score a lead at sourcing time from cheap signals: acquisition
 * likelihood + market + risk, with a provisional equity proxy for ROI. The
 * real ROI pillar is folded in later by combineScore once the AVM has run.
 *
 * Read `sourcingScore` (not `total`) when deciding whether to KEEP a lead: the
 * ROI pillar is blank here, so `total` is not on the same scale as the verdict
 * bands and comparing it to them gates on missing data. `verdict`/`total` stay
 * as-is for display and for the appraised stage.
 */
export function scoreLead(
  lead: EnrichedLead,
  pricePaid: PricePaid | null,
  hpi: Hpi | null,
  signals?: LeadSignals,
  config: ScorerConfig = DEFAULT_SCORER_CONFIG
): ScoreBreakdown {
  const hasCriticalData = Boolean(lead.address && lead.postcode);
  const factors: ScoreFactor[] = [];

  scoreAcquisition(lead, signals, factors, config);
  const { ceiling: roiCeiling } = scoreEquityProxy(
    lead,
    pricePaid,
    signals,
    factors,
    config
  ); // provisional ROI
  const { label: marketTrendLabel } = scoreMarketTrend(hpi, factors, config);
  const { flags: riskFlags } = scoreRisk(signals, factors, config);

  return assemble(
    factors,
    hasCriticalData,
    marketTrendLabel,
    riskFlags,
    false,
    config,
    roiCeiling
  );
}

/**
 * Stage 2 — fold a real appraisal's ROI into an existing score. Drops the
 * provisional equity proxy, adds the BMV + cash-ROI factors, and recomputes the
 * total, verdict, leading indicator and rationale.
 */
export function combineScore(
  baseFactors: ScoreFactor[],
  roi: DealRoiInput,
  opts: {
    hasCriticalData?: boolean;
    marketTrendLabel?: string;
    riskFlags?: string[];
  } = {},
  config: ScorerConfig = DEFAULT_SCORER_CONFIG
): ScoreBreakdown {
  // Remove any prior ROI factors (the provisional proxy or a stale appraisal).
  const kept = baseFactors.filter((f) => f.dimension !== 'roi');
  const roiFactors = scoreDealRoi(roi, config);
  const factors = [...kept, ...roiFactors];
  return assemble(
    factors,
    opts.hasCriticalData ?? true,
    opts.marketTrendLabel ?? 'unknown',
    opts.riskFlags ?? [],
    true,
    config,
    // Appraised: the whole ROI pillar was reachable, nothing is structurally
    // blank, so the raw total is already the comparable score.
    config.dimensionCaps.roi
  );
}
