/**
 * @repo/valuation — AVM orchestrator
 *
 * runAVM() is the single entry point. It:
 *   1. Fetches base valuation (HMLR comps + HPI + EPC) via base-valuation
 *   2. Scores environmental + building risk via risk-scoring
 *   3. Projects 36-month market trend via trend-projection
 *   4. Calculates the risk-adjusted offer via offer-calculation
 *   5. Returns an AvmResultPayload matching the Prisma AvmResult schema
 *
 * The resultJson field contains the full structured output for storage
 * and downstream consumption by Liaison, Counsel, and the board.
 *
 * BELA-12 spec compliance:
 *   - 24-hour turnaround target
 *   - Median error target ≤3.1%
 *   - All 5 environmental factors assessed
 *   - Pre-RICS flags surfaced before survey instruction
 *   - CEO escalation when offer < 60% of AVM
 */

import 'server-only';

import {
  type MarketSignals,
  getHomeDwellingType,
  getHomeLastSale,
  getLocalHpiMove,
  getSubjectMarketSignals,
  namesOneHome,
} from '@repo/property-data';
import {
  type BaseValuationInput,
  type PropertyType,
  getBaseValuation,
} from './base-valuation';
import {
  type InvestmentGrade,
  type OfferResult,
  type SellerType,
  calculateOffer,
} from './offer-calculation';
import { DEFAULT_OFFER_CONFIG, type OfferConfig } from './offer-config';
import {
  type CoalMiningZone,
  type ConstructionType,
  type FloodZone,
  type KnotweedProximity,
  type NoiseBand,
  type RadonCategory,
  type RiskScoringInput,
  scoreRisk,
} from './risk-scoring';
import { type TrendProjection, projectTrend } from './trend-projection';
import { readUncertainty } from './uncertainty';
import {
  type EvidenceChecks,
  type HomeEvidence,
  assessEvidence,
} from './evidence-checks';
import {
  OWN_SALE_LOOKBACK_YEARS,
  type OwnSaleBlend,
  blendOwnSale,
} from './own-sale-blend';
import { type TypicalRange, typicalRange } from './typical-range';

// ---------------------------------------------------------------------------
// Re-exports for consumers
// ---------------------------------------------------------------------------

export type {
  PropertyType,
  BaseValuation,
  ComparableSale,
  ConfidenceLevel,
} from './base-valuation';
export { getDistanceWeightedValuation } from './distance-comps';
export { InsufficientEvidenceError, isInsufficientEvidence } from './evidence';
export type { NoEvidenceReason } from './evidence';
export {
  buildSqftEvidence,
  triangulationWeights,
  sqmToSqft,
  SQFT_PER_SQM,
} from './sqft-comps';
export type {
  SqftEvidence,
  MatchedSqftComp,
  SqftEvidenceSource,
} from './sqft-comps';
export type {
  DistanceWeightedValuation,
  WeightedComp,
  DistanceCompInput,
} from './distance-comps';
export { generateCompRationale } from './comp-rationale-llm';
export {
  blendOwnSale,
  OWN_SALE_LOOKBACK_YEARS,
  OWN_SALE_MIN_MONTHS,
  OWN_SALE_RECENT_YEARS,
  OWN_SALE_WEIGHT_OLD,
  OWN_SALE_WEIGHT_RECENT,
} from './own-sale-blend';
export type { OwnSaleBlend } from './own-sale-blend';
export {
  TYPICAL_RANGE_MEASURED_ON,
  TYPICAL_RANGE_TABLE,
  typicalRange,
  typicalRangeKind,
} from './typical-range';
export type { TypicalRange, TypicalRangeKind } from './typical-range';
export {
  DEEP_APPRAISAL_FEATURE,
  DeepAppraisalSchema,
  formatAvmCrossCheck,
  runDeepAppraisal,
} from './deep-appraisal';
export type {
  AvmCrossCheckInput,
  DeepAppraisal,
  DeepAppraisalInput,
} from './deep-appraisal';
export type {
  RadonCategory,
  CoalMiningZone,
  KnotweedProximity,
  FloodZone,
  NoiseBand,
  ConstructionType,
  RiskScore,
  EnvironmentalScores,
  BuildingCharacteristics,
  FactorScore,
} from './risk-scoring';
export type {
  SellerType,
  InvestmentGrade,
  OfferResult,
  DiscountLine,
} from './offer-calculation';
export { DEFAULT_OFFER_CONFIG, mergeOfferConfig } from './offer-config';
export type { OfferConfig } from './offer-config';
export type { TrendProjection, TrendForecastPoint } from './trend-projection';
export {
  computeBacktest,
  computeBacktestBySegment,
} from './backtest';
export type { BacktestSample, BacktestReport } from './backtest';
export {
  buildAvmSnapshot,
  csaSourceFromLabel,
  currentEngineVersion,
  saveAvmSnapshot,
} from './backtest-snapshot';
export type {
  AvmCsaSource,
  AvmSnapshotRow,
  AvmSnapshotSource,
  AvmSnapshotWriter,
  JsonObject,
  JsonValue,
} from './backtest-snapshot';
export {
  appraiseDeal,
  maxOfferForRoi,
  computeSdltPence,
  computePurchaseLegalsPence,
  DEFAULT_DEAL_COSTS,
} from './deal-model';
export type {
  AcquisitionRoute,
  SdltBand,
  DealCostConfig,
  DealInput,
  DealCostBreakdown,
  CashScenario,
  FinancedScenario,
  DealVerdict,
  DealAppraisal,
  MaxOfferResult,
} from './deal-model';
export {
  estimateGdv,
  appraiseDealFromAvm,
  mapVisualConditionToLevel,
  CONDITION_DISCOUNTS,
  DEFAULT_CONDITION,
} from './gdv';
export type {
  ConditionLevel,
  GdvInput,
  GdvEstimate,
  DealFromAvmInput,
  DealFromAvmResult,
} from './gdv';
export {
  estimateRefurb,
  CONDITION_COST_PER_SQM,
  FLAG_COST,
  DEFAULT_FLOOR_AREA_SQM,
} from './refurb';
export type {
  RefurbInput,
  RefurbLine,
  RefurbEstimate,
  RefurbConfig,
} from './refurb';
export {
  DEFAULT_VALUATION_CONFIG,
  mergeValuationConfig,
} from './valuation-config';
export type { ValuationConfig } from './valuation-config';
export {
  MATERIAL_SHARE_DELTA,
  MATERIAL_SHIFT_RATIO,
  MIN_TREND_SAMPLES,
  compareMedianShift,
  compareShareShift,
  median,
  readUncertainty,
} from './uncertainty';
export type {
  MedianShift,
  ShareShift,
  UncertaintyReading,
} from './uncertainty';
export {
  OWN_SALE_GAP,
  OWN_SALE_MAX_YEARS,
  RING_GAP_MIN,
  RING_THIN_MAX_NEAR,
  assessEvidence,
  readDwellingType,
  typesDisagree,
} from './evidence-checks';
export type {
  EvidenceChecks,
  EvidenceFlag,
  EvidenceFlagCode,
  HomeEvidence,
} from './evidence-checks';

// ---------------------------------------------------------------------------
// Input type
// ---------------------------------------------------------------------------

export interface AvmInput {
  // Property
  postcode: string;
  propertyType: PropertyType;
  address?: string;
  /** The home's UPRN when known: its own EPC certificate gives the size. */
  uprn?: string;
  floorAreaSqm?: number;
  bedrooms?: number;

  // Deal context
  sellerType: SellerType;
  dealId?: string;

  // Environmental data (caller provides from external API lookups)
  radonCategory?: RadonCategory;
  coalMiningZone?: CoalMiningZone;
  knotweedProximity?: KnotweedProximity;
  floodZone?: FloodZone;
  noiseBand?: NoiseBand;

  // Building
  constructionType?: ConstructionType;

  // Optional enrichment
  remainingLeaseYears?: number;
  grossRentalYield?: number;
  investmentGrade?: InvestmentGrade;

  /** Founder-tunable offer policy (margins, guard rails). Defaults built-in. */
  offerConfig?: OfferConfig;
}

// ---------------------------------------------------------------------------
// Output type — matches Prisma AvmResult schema
// ---------------------------------------------------------------------------

/** Shape stored in AvmResult.resultJson */
export interface AvmResultJson {
  // Property identity
  address?: string;
  postcode: string;
  propertyType: PropertyType;
  floorAreaSqm: number | null;
  /** Where floorAreaSqm came from — null means we have no verified size. */
  floorAreaSource: 'caller' | 'epc_uprn' | 'propertydata' | null;
  /** Address the floor area was matched to (carries the house number). */
  resolvedAddress: string | null;
  /** floorAreaSqm in square feet — the unit the founder reads. */
  floorAreaSqft: number | null;
  /** Point estimate ÷ floor area, £/sqft. Null without a verified size. */
  pricePerSqft: number | null;
  bedrooms?: number;
  epcRating: string | null;
  buildEra: string | null;
  constructionType: ConstructionType;

  // AVM estimate
  avmPointEstimate: number;
  avmLow: number;
  avmHigh: number;
  confidenceLevel: string;
  comparableCount: number;
  /**
   * Size economics: our estimate's implied £/m², the area's median £ per
   * SQUARE FOOT (PropertyData /prices-per-sqf), the value that benchmark
   * implies for the verified size, and whether that size anchor actually
   * joined the triangulation (verified size + benchmark + deviation guard).
   */
  pricePerSqm: number | null;
  /**
   * Uncertainty discipline (Zillow lesson): (avmHigh − avmLow) ÷ point
   * estimate. Recorded on every run so portfolio-level widening is trendable.
   */
  intervalWidthRatio: number | null;
  /** The configured throttle bound this run was judged against. */
  uncertaintyMaxWidthRatio: number;
  /**
   * A person must re-check the comparables before any offer, regardless of
   * score: the interval is wider than the bound, OR the evidence disagrees
   * with itself (see `evidenceChecks`). Surfaced, never enforced.
   */
  secondCheckRequired: boolean;
  /** Plain-English reasons behind `secondCheckRequired`, one per cause. */
  secondCheckReasons: string[];
  /**
   * Evidence-disagreement checks (ring gap, own sale, EPC type). Flags only —
   * they never change a figure. Null when the run predates them.
   */
  evidenceChecks: EvidenceChecks | null;
  /**
   * The home's own last sale, moved to today's prices and blended into the
   * figure (own-sale-blend.ts, 13 Dec 2026). Null when it has no usable
   * sale; absent on runs before the blend.
   */
  ownSaleBlend?: OwnSaleBlend | null;
  /**
   * The honest range for the founders: 8 in 10 homes like this sold within
   * ±withinPct% of the figure on real sales (typical-range.ts). Display
   * only; avmLow/avmHigh still feed the checks and the offer. Never shown
   * to a seller. Absent on runs before 13 Dec 2026.
   */
  typicalRange?: TypicalRange | null;
  /** The actual sold comps that drove the estimate (address/price/date/dist). */
  comparables: {
    address: string | null;
    postcode: string | null;
    soldPricePence: number;
    adjustedPricePence: number;
    date: string;
    monthsAgo: number;
    distanceMiles: number | null;
    /** EPC floor area of the comp (m²) when a register row matched. */
    floorAreaSqm: number | null;
    /** Time-adjusted £/sqft of the comp when its size is known. */
    pricePerSqft: number | null;
  }[];
  avmSources: string;
  /**
   * The size pillar — nearby sold £/sqft (comps matched to EPC floor areas)
   * and the estimate it gives for this house. Null when the lookup was
   * skipped; present-but-thin (matchedCount 0) when nothing matched.
   */
  sqftEvidence: {
    poundsPerSqft: number | null;
    nearMedianPerSqft: number | null;
    farMedianPerSqft: number | null;
    matchedCount: number;
    benchmarkPerSqft: number | null;
    /** Rate × subject sqft, in POUNDS. */
    sqftEstimate: number | null;
    source: 'matched_comps' | 'area_benchmark' | null;
    /** Subject size vs the median matched comp, as a fraction (+0.25). */
    sizeVsCompsPct: number | null;
    /** Weight the size estimate carried in the triangulation (0–1). */
    weight: number;
    /**
     * Size led the blend (70%): subject size known and 4+ comps sized
     * (Oct 2026). Absent on older results — read missing as false.
     */
    sizeLed?: boolean;
  } | null;

  // Environmental risk
  environmentalBand: string;
  envScoreTotal: number;
  radonScore: number;
  radonDiscount: number;
  coalMiningScore: number;
  coalMiningDiscount: number;
  knotweedScore: number;
  knotweedDiscount: number;
  floodScore: number;
  floodDiscount: number;
  noiseScore: number;
  noiseDiscount: number;
  totalEnvDiscount: number;

  // Building characteristics
  epcAdjustment: number;
  constructionDiscount: number;
  ageAdjustment: number;
  nonStandardFlag: boolean;

  // Offer
  sellerType: SellerType;
  investmentGrade: InvestmentGrade;
  baseAcquisitionMargin: number;
  baseOffer: number;
  discountLines: OfferResult['discountLines'];
  totalDiscountFraction: number;
  finalOffer: number;
  offerLow: number;
  offerHigh: number;
  requiresCeoEscalation: boolean;
  discountCapped: boolean;
  validUntil: string;
  justification: string;

  // Trend projection
  trendAnnualGrowthRate: number;
  trendNarrative: string;
  forecast12mValue: number;
  forecast24mValue: number;
  forecast36mValue: number;
  forecast36mLow: number;
  forecast36mHigh: number;

  // Pre-RICS flags
  preRicsFlags: string[];

  /**
   * The subject listing's live body language — days on market, price cuts,
   * distress-list membership — plus nearby distress-flagged listings. Null
   * when PropertyData was unreachable (a different fact from "no signals",
   * which is a result with distressListed=false). Surfaced only; never
   * feeds scoring or the offer.
   */
  marketSignals: MarketSignals | null;

  // Meta
  runAt: string;
}

/** Top-level return value — matches fields needed to create a Prisma AvmResult row */
export interface AvmResultPayload {
  /** Undefined until persisted; set by caller after DB insert */
  id?: string;
  dealId?: string;
  postcode: string;
  propertyType: PropertyType;
  /** Composite 0-100 risk score stored in AvmResult.riskScore */
  riskScore: number;
  /** Full structured result stored in AvmResult.resultJson */
  resultJson: AvmResultJson;
  /** Offer valid for 14 days */
  expiresAt: Date;
}

// ---------------------------------------------------------------------------
// Orchestrator
// ---------------------------------------------------------------------------

/**
 * Fetch what the evidence checks need about THIS home: its own recent sale
 * (moved to today's prices by local UK HPI) and its EPC dwelling type. All
 * free government sources. An address that doesn't name one home gets no
 * sale lookup — there is no single home to find.
 */
async function gatherHomeEvidence(input: {
  postcode: string;
  address?: string | null;
  uprn?: string | null;
  propertyType: PropertyType;
}): Promise<HomeEvidence> {
  const address = input.address ?? '';
  const oneHome = namesOneHome(address);
  const now = new Date();
  const [ownSale, dwelling] = await Promise.all([
    oneHome
      ? getHomeLastSale({
          postcode: input.postcode,
          address,
          before: now,
          maxYears: OWN_SALE_LOOKBACK_YEARS,
        })
      : Promise.resolve(null),
    oneHome || input.uprn
      ? getHomeDwellingType({
          postcode: input.postcode,
          address,
          uprn: input.uprn,
        })
      : Promise.resolve(null),
  ]);
  const hpiMove = ownSale
    ? await getLocalHpiMove({
        postcode: input.postcode,
        propertyType: input.propertyType,
        sinceDate: ownSale.date,
        upTo: now,
      })
    : null;
  return {
    namesOneHome: oneHome,
    ownSale: ownSale ? { price: ownSale.price, date: ownSale.date } : null,
    hpiMove: hpiMove ? { ratio: hpiMove.ratio, region: hpiMove.region } : null,
    epcDwellingType: dwelling?.dwellingType ?? null,
  };
}

export async function runAVM(input: AvmInput): Promise<AvmResultPayload> {
  const {
    postcode,
    propertyType,
    address,
    uprn,
    floorAreaSqm,
    bedrooms,
    sellerType,
    dealId,
    radonCategory,
    coalMiningZone,
    knotweedProximity,
    floodZone,
    noiseBand,
    constructionType,
    remainingLeaseYears,
    grossRentalYield,
    investmentGrade,
    offerConfig = DEFAULT_OFFER_CONFIG,
  } = input;

  // Step 1: Base valuation + market signals, fetched concurrently. Signals
  // are display-context (the listing's own body language) — a dark
  // PropertyData call records null rather than failing the valuation.
  const baseValuationInput: BaseValuationInput = {
    postcode,
    propertyType,
    floorAreaSqm,
    bedrooms,
    address,
    uprn,
  };
  // Home-level facts run alongside: the evidence checks, and the home's own
  // last sale for the blend below. A failure here is "no flag, no blend",
  // never a failed valuation.
  const [compValuation, marketSignals, homeEvidence] = await Promise.all([
    getBaseValuation(baseValuationInput),
    getSubjectMarketSignals({ postcode, address }).catch((err) => {
      console.warn(`[runAVM] market signals unavailable for ${postcode}`, err);
      return null;
    }),
    gatherHomeEvidence({ postcode, address, uprn, propertyType }).catch(
      (err) => {
        console.warn(`[runAVM] home evidence unavailable for ${postcode}`, err);
        return null;
      }
    ),
  ]);

  // Step 1b: the home's own last sale (own-sale-blend.ts). The comps cannot
  // see what sets this home apart from its half mile (an estate block, a
  // small flat among larger ones); its own sale can. Measured on the
  // hold-out before shipping: median error 13.8% → 10.0%. It only moves a
  // figure the comps produced, so "no sale, no valuation" still holds.
  const ownSaleBlend = blendOwnSale({
    compEstimate: compValuation.pointEstimate,
    ownSale: homeEvidence?.ownSale,
    hpiMove: homeEvidence?.hpiMove,
    asOf: new Date(),
  });
  const baseValuation = ownSaleBlend
    ? {
        ...compValuation,
        pointEstimate: ownSaleBlend.pointEstimate,
        pricePerSqm:
          compValuation.floorAreaSqm && compValuation.floorAreaSqm > 0
            ? Math.round(ownSaleBlend.pointEstimate / compValuation.floorAreaSqm)
            : compValuation.pricePerSqm,
        pricePerSqft:
          compValuation.floorAreaSqft && compValuation.floorAreaSqft > 0
            ? Math.round(ownSaleBlend.pointEstimate / compValuation.floorAreaSqft)
            : compValuation.pricePerSqft,
        source: `${compValuation.source}+own_sale(${Math.round(ownSaleBlend.weight * 100)})`,
      }
    : compValuation;

  // Step 2: Risk scoring
  const riskInput: RiskScoringInput = {
    postcode,
    epc: baseValuation.epc,
    radonCategory,
    coalMiningZone,
    knotweedProximity,
    floodZone,
    noiseBand,
    constructionType,
  };
  const riskScore = scoreRisk(riskInput);

  // Step 3: 36-month trend projection
  const trend: TrendProjection = projectTrend(
    baseValuation.pointEstimate,
    baseValuation.hpi
  );

  // Step 4: Offer calculation
  const offer: OfferResult = calculateOffer(
    {
      baseValuation,
      riskScore,
      sellerType,
      investmentGrade,
      remainingLeaseYears,
      grossRentalYield,
    },
    offerConfig
  );

  // Step 5: Assemble AvmResultJson
  const env = riskScore.environmental;
  const bld = riskScore.building;
  const runAt = new Date().toISOString();

  const avmLow = Math.round(
    baseValuation.pointEstimate * (1 - baseValuation.confidenceInterval)
  );
  const avmHigh = Math.round(
    baseValuation.pointEstimate * (1 + baseValuation.confidenceInterval)
  );
  const uncertainty = readUncertainty({
    pointEstimate: baseValuation.pointEstimate,
    low: avmLow,
    high: avmHigh,
    comparableCount: baseValuation.comparables.length,
    maxWidthRatio: offerConfig.maxIntervalWidthRatio,
  });
  // Does the evidence disagree with itself? Read AFTER the figure is fixed:
  // these checks only ask a person to look, they never move a number. The
  // own-sale check reads the COMPS-ONLY figure, so it still says when the
  // nearby sales and the home's own sale disagree after the blend.
  const dw = baseValuation.distanceWeighted;
  const evidence = assessEvidence({
    pointEstimate: compValuation.pointEstimate,
    propertyType,
    rings: dw
      ? {
          nearMedian:
            dw.nearMedianPence != null ? dw.nearMedianPence / 100 : null,
          farMedian: dw.farMedianPence != null ? dw.farMedianPence / 100 : null,
          nearCount: dw.nearCount,
          farCount: dw.farCount,
        }
      : null,
    home: homeEvidence,
  });
  const secondCheckReasons = [
    ...(uncertainty.secondCheckRequired
      ? [
          uncertainty.intervalWidthRatio !== null
            ? `The valuation range is ${Math.round(uncertainty.intervalWidthRatio * 100)}% of the estimate, wider than our ${Math.round(uncertainty.maxWidthRatio * 100)}% bound.`
            : 'The valuation range could not be measured.',
        ]
      : []),
    ...evidence.flags.map((f) => f.message),
  ];

  const resultJson: AvmResultJson = {
    address,
    postcode,
    propertyType,
    floorAreaSqm: baseValuation.floorAreaSqm,
    floorAreaSource: baseValuation.floorAreaSource,
    resolvedAddress: baseValuation.resolvedAddress,
    floorAreaSqft: baseValuation.floorAreaSqft,
    pricePerSqft: baseValuation.pricePerSqft,
    bedrooms,
    epcRating: bld.epcBand,
    buildEra: bld.buildEra,
    constructionType: bld.constructionType,

    avmPointEstimate: baseValuation.pointEstimate,
    avmLow,
    avmHigh,
    confidenceLevel: baseValuation.confidenceLevel,
    comparableCount: baseValuation.comparables.length,
    pricePerSqm: baseValuation.pricePerSqm,
    intervalWidthRatio: uncertainty.intervalWidthRatio,
    uncertaintyMaxWidthRatio: uncertainty.maxWidthRatio,
    secondCheckRequired:
      uncertainty.secondCheckRequired || evidence.secondCheckRequired,
    secondCheckReasons,
    evidenceChecks: evidence,
    ownSaleBlend,
    typicalRange: typicalRange({
      pointEstimate: baseValuation.pointEstimate,
      propertyType,
      ownSaleBlend,
    }),
    comparables: baseValuation.comparables.map((c) => ({
      address: c.address,
      postcode: c.postcode,
      soldPricePence: Math.round(c.price * 100),
      adjustedPricePence: Math.round(c.adjustedPrice * 100),
      date: c.date,
      monthsAgo: c.monthsAgo,
      distanceMiles: c.distanceMiles,
      floorAreaSqm: c.floorAreaSqm,
      pricePerSqft: c.pricePerSqft,
    })),
    avmSources: baseValuation.source,
    sqftEvidence: baseValuation.sqft
      ? {
          poundsPerSqft: baseValuation.sqft.poundsPerSqft,
          nearMedianPerSqft: baseValuation.sqft.nearMedianPerSqft,
          farMedianPerSqft: baseValuation.sqft.farMedianPerSqft,
          matchedCount: baseValuation.sqft.matchedCount,
          benchmarkPerSqft: baseValuation.sqft.benchmarkPerSqft,
          sqftEstimate: baseValuation.sqft.sqftEstimate,
          source: baseValuation.sqft.source,
          sizeVsCompsPct: baseValuation.sqft.sizeVsCompsPct,
          weight: baseValuation.sqftWeight,
          sizeLed: baseValuation.sqftSizeLed,
        }
      : null,

    environmentalBand: env.envBand,
    envScoreTotal: env.totalEnvScore,
    radonScore: env.radon.score,
    radonDiscount: env.radon.discountFraction,
    coalMiningScore: env.coalMining.score,
    coalMiningDiscount: env.coalMining.discountFraction,
    knotweedScore: env.knotweed.score,
    knotweedDiscount: env.knotweed.discountFraction,
    floodScore: env.flood.score,
    floodDiscount: env.flood.discountFraction,
    noiseScore: env.noise.score,
    noiseDiscount: env.noise.discountFraction,
    totalEnvDiscount: env.totalEnvDiscount,

    epcAdjustment: bld.epcAdjustment,
    constructionDiscount: bld.constructionDiscount,
    ageAdjustment: bld.ageAdjustment,
    nonStandardFlag: bld.nonStandardFlag,

    sellerType: offer.sellerType,
    investmentGrade: offer.investmentGrade,
    baseAcquisitionMargin: offer.baseAcquisitionMargin,
    baseOffer: offer.baseOffer,
    discountLines: offer.discountLines,
    totalDiscountFraction: offer.totalDiscountFraction,
    finalOffer: offer.finalOffer,
    offerLow: offer.offerLow,
    offerHigh: offer.offerHigh,
    requiresCeoEscalation: offer.requiresCeoEscalation,
    discountCapped: offer.discountCapped,
    validUntil: offer.validUntil,
    justification: offer.justification,

    trendAnnualGrowthRate: trend.annualGrowthRate,
    trendNarrative: trend.narrative,
    forecast12mValue: trend.forecast12m.pointEstimate,
    forecast24mValue: trend.forecast24m.pointEstimate,
    forecast36mValue: trend.forecast36m.pointEstimate,
    forecast36mLow: trend.forecast36m.low80,
    forecast36mHigh: trend.forecast36m.high80,

    preRicsFlags: riskScore.preRicsFlags,

    marketSignals,

    runAt,
  };

  const expiresAt = new Date(`${offer.validUntil}T23:59:59Z`);

  return {
    dealId,
    postcode,
    propertyType,
    riskScore: riskScore.composite,
    resultJson,
    expiresAt,
  };
}
