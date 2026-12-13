/**
 * @repo/scouting — Lead Acquisition Pipeline
 *
 * Entry point for the Bellwood Ventures scouting package.
 * Orchestrates probate data fetching, GDPR sanitisation,
 * enrichment (tier 1/2/3 cascade), scoring, and DB-ready output.
 *
 * Usage:
 *   import { runScoutingPipeline } from '@repo/scouting';
 *   const result = await runScoutingPipeline({ limit: 50 });
 */

import 'server-only';

import {
  filterCompaniesByDistrict,
  searchDissolvedPropertyCompanies,
} from '@repo/property-data/src/companies-house';
import { getPricePaid } from '@repo/property-data/src/hmlr';
import { getHousepriceIndex } from '@repo/property-data/src/hmlr-hpi';
import {
  SOURCED_LIST_TYPES,
  getAccountCredits,
  getDemographics,
  getEpcByPostcode,
  getFloodRisk,
  getHmoRegister,
  getPlanningApplications,
  getSourcedPropertiesMulti,
  getTenureByPostcode,
} from '@repo/property-data/src/propertydata';

import { getEpcData } from '@repo/property-data/src/epc';
import {
  isSyntheticPricePaid,
  realTransactions,
} from '@repo/property-data/src/hmlr';
import { normaliseUkAddress } from './address-normalise';
import { fetchCompaniesHouseDistressLeads } from './companies-house-charges';
import {
  type EnrichmentSummary,
  baseFromProbateLead,
  checkEnrichmentHealth,
  enrichLeads,
  summariseEnrichment,
} from './enrichment';
import { fetchGazetteProbateNotices } from './gazette';
import { matchProbateAddressToSale } from './hmlr-match';
import { leadTypeForListing } from './lead-type';
import { assessModernisation, listingConditionText } from './modernisation';
import { readListingMotivation } from './motivation-llm';
import {
  type MotivationRead,
  type MotivationSignal,
  strongerLeadType,
} from './motivation-signals';
import { fetchPlanningConsentLeads } from './planning-consents';
import { fetchProbateGrants } from './probate-data';
import { enrichRationaleWithLlm } from './rationale-llm';
import { auditProtectedFields, sanitisePayload } from './rbac';
import { fetchReceivershipLeads } from './receiverships';
import { scoreLead } from './scorer';
import { DEFAULT_SCORER_CONFIG, type ScorerConfig } from './scorer-config';
import { fetchShortLeaseLeads } from './short-lease';
import {
  type SourceHealthEntry,
  buildSourceHealth,
  summariseSourceHealth,
} from './source-health';
import {
  classifyTrack,
  isBlockText,
  isCornerstoneValue,
  isPotentialPrimeCapture,
  outwardCode,
  primeOpportunityForTrack,
  targetDistrictsFromSeeds,
  toDistrictSet,
} from './track';

/**
 * Default for `ScoutingPipelineOptions.noticeReserve`. Small on purpose: an
 * area scan of a week of notices finds a handful in a typical patch, and
 * each reserved place is one more paid postcode enrichment per run.
 */
export const DEFAULT_NOTICE_RESERVE = 10;

/**
 * Hard ceiling on the deduped candidate pool carried into ranking.
 *
 * This bounds CPU and memory only — provisional ranking is pure computation
 * with no network calls, so a large pool costs nothing in credits. It exists
 * purely so a misconfigured radius can't drag a whole region into memory. Set
 * far above real volume (~180/day observed) to stay inert in normal operation.
 */
const CANDIDATE_POOL_CAP = 500;

/**
 * How many ranked candidates to keep, given a per-run limit.
 *
 * A plain `.slice(0, limit)` cuts mid-tie. Production on 30 Jul 2026 logged
 * `cutoff 35, best dropped 35` — the 30th property kept and the 31st dropped
 * scored IDENTICALLY, and which one survived came down to source order. That
 * is the arbitrary cut the ranking was meant to remove, just moved along one
 * step.
 *
 * So the shortlist extends past `limit` while the score is still tied with the
 * cutoff — but bounded, because ties are exactly where a cap earns its keep:
 * provisional scores are coarse, so a large cohort can land on a single value,
 * and enriching an unbounded tie band would blow both the credit and time
 * budgets. Overflow is capped at half the limit: enough to take a normal tie
 * whole, small enough that the worst case is a predictable 1.5x spend.
 *
 * `scores` must be sorted descending. Exported so the pipeline and its tests
 * share one implementation rather than two that can drift.
 */
export function shortlistCutoff(
  scores: readonly number[],
  limit: number
): { keepCount: number; tiesKept: number } {
  const base = Math.min(limit, scores.length);
  const cutoffScore = scores[limit - 1];
  let keepCount = base;

  if (cutoffScore !== undefined) {
    const hardMax = Math.min(scores.length, limit + Math.ceil(limit / 2));
    while (keepCount < hardMax && scores[keepCount] === cutoffScore) {
      keepCount++;
    }
  }

  return { keepCount, tiesKept: keepCount - base };
}

export interface ShortlistSelection {
  /** Aligned with the ranked input: true = keep (enrich + score) this one. */
  keep: boolean[];
  /** Prime/block capture candidates kept outside the volume competition. */
  guaranteedKept: number;
  /** Capture candidates dropped by the runaway guard — should be 0. */
  guaranteedDropped: number;
  /** Volume candidates kept via ranked competition (includes tie overflow). */
  rankedKept: number;
  tiesKept: number;
  /** Score of the last volume candidate kept / best one dropped (logging). */
  cutoffScore: number | undefined;
  bestDroppedScore: number | undefined;
  tieBandTruncated: boolean;
}

/**
 * Choose which ranked candidates to spend enrichment credits on.
 *
 * Two doors in:
 *
 * - **Capture** (`guaranteed`): prime/block candidates — identified from free
 *   signals by `isPotentialPrimeCapture` — are kept WITHOUT competing for the
 *   volume slots. The provisional scorer is the volume scorer, and it is
 *   structurally blind to ticket size; letting scarce prime stock fight £180k
 *   terraces for slots is how a £2M house gets ranked out unseen. Capture is
 *   bounded at `limit` EXTRA places purely as a runaway guard (a pathological
 *   seed config, not a real day); hitting it is loudly reported so the cap
 *   can never truncate in silence.
 * - **Competition**: everything else goes through `shortlistCutoff` exactly
 *   as before — top `limit` by provisional score, ties at the cutoff kept.
 *
 * `entries` must be sorted by provisional score, descending. Pure and
 * exported so the pipeline and its tests share one implementation.
 */
export function selectShortlist(
  entries: ReadonlyArray<{ provisionalScore: number; guaranteed: boolean }>,
  limit: number
): ShortlistSelection {
  const keep: boolean[] = new Array(entries.length).fill(false);
  const guaranteedCap = limit;
  let guaranteedKept = 0;
  let guaranteedDropped = 0;
  const volume: Array<{ index: number; score: number }> = [];

  entries.forEach((entry, i) => {
    if (entry.guaranteed) {
      // Sorted input ⇒ if the guard ever bites, it keeps the best-scoring
      // capture candidates and drops the weakest.
      if (guaranteedKept < guaranteedCap) {
        keep[i] = true;
        guaranteedKept++;
      } else {
        guaranteedDropped++;
      }
    } else {
      volume.push({ index: i, score: entry.provisionalScore });
    }
  });

  const volumeScores = volume.map((v) => v.score);
  const { keepCount, tiesKept } = shortlistCutoff(volumeScores, limit);
  for (const v of volume.slice(0, keepCount)) {
    keep[v.index] = true;
  }

  const cutoffScore = keepCount > 0 ? volumeScores[keepCount - 1] : undefined;
  const bestDroppedScore = volumeScores[keepCount];
  return {
    keep,
    guaranteedKept,
    guaranteedDropped,
    rankedKept: keepCount,
    tiesKept,
    cutoffScore,
    bestDroppedScore,
    tieBandTruncated:
      bestDroppedScore !== undefined && bestDroppedScore === cutoffScore,
  };
}

/** Return the most-frequent value in an array (first wins on tie). */
function mostCommon<T extends string>(items: T[]): T | null {
  if (items.length === 0) return null;
  const counts = new Map<T, number>();
  for (const v of items) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: T | null = null;
  let bestCount = 0;
  for (const [v, c] of counts) {
    if (c > bestCount) {
      best = v;
      bestCount = c;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Re-exports (public API surface)
// ---------------------------------------------------------------------------

export { fetchProbateGrants } from './probate-data';
export { fetchGazetteProbateNotices } from './gazette';
export { matchProbateAddressToSale } from './hmlr-match';
export type { ProbateSaleMatch } from './hmlr-match';
export {
  normaliseUkAddress,
  addressMatchScore,
  classifyConfidence,
  extractPostcode,
} from './address-normalise';
export type { NormalisedAddress, MatchConfidence } from './address-normalise';
export { fetchShortLeaseLeads } from './short-lease';
export type {
  ShortLeaseSeed,
  ShortLeaseRawLead,
  ShortLeaseScoutResult,
} from './short-lease';
export { fetchCompaniesHouseDistressLeads } from './companies-house-charges';
export type {
  ChDistressRawLead,
  ChDistressScoutResult,
  ChDistressScoutOptions,
} from './companies-house-charges';
export {
  companyNumberFromResourceUri,
  drainCompaniesHouseStream,
  fetchCompanyCharges,
  fetchCompanyProfile,
  filterToDistricts,
  isPropertyCompany,
  leadTypeForInsolvencyCase,
  minePropertiesFromParticulars,
  parseChargeItem,
  parseStreamLine,
  PROPERTY_SIC_CODES,
} from './ch-stream';
export type {
  ChChargeItem,
  ChCompanyProfile,
  ChStreamEvent,
  ChStreamName,
  MinedProperty,
  StreamDrainResult,
} from './ch-stream';
export { fetchReceivershipLeads } from './receiverships';
export type {
  ReceivershipRawLead,
  ReceivershipScoutResult,
  ReceivershipScoutOptions,
} from './receiverships';
export {
  fetchPlanningConsentLeads,
  parseBrownfieldPage,
} from './planning-consents';
export type {
  PlanningConsentRawLead,
  PlanningConsentsScoutResult,
  PlanningConsentsScoutOptions,
} from './planning-consents';
export {
  baseFromProbateLead,
  checkEnrichmentHealth,
  enrichLeads,
  summariseEnrichment,
} from './enrichment';
export {
  buildSourceHealth,
  DISCOVERY_SOURCES,
  summariseSourceHealth,
} from './source-health';
export type {
  SourceHealthEntry,
  SourceHealthSummary,
  SourceStatus,
} from './source-health';
export { leadTypeForListing, LISTING_LEAD_TYPE_MAP } from './lead-type';
export { scoreLead, scoreDealRoi, combineScore } from './scorer';
export type {
  ScoreFactor,
  ScoreDimension,
  ScoreBreakdown,
  DealRoiInput,
} from './scorer';
export {
  DEFAULT_SCORER_CONFIG,
  mergeScorerConfig,
  type ScorerConfig,
} from './scorer-config';
export { sanitisePayload, auditProtectedFields } from './rbac';
export { enrichRationaleWithLlm } from './rationale-llm';
export {
  assessPrimeOpportunity,
  AUCTION_GUIDE_HEADROOM,
  classifyAuctionTrack,
  classifyTrack,
  CORNERSTONE_MIN_VALUE_PENCE,
  isCornerstoneValue,
  toDistrictSet,
  isBlockText,
  isPotentialPrimeCapture,
  isPrimeDistrict,
  LONDON_PRIME_DISTRICTS,
  MIN_MEANINGFUL_DISCOUNT,
  outwardCode,
  PRIME_CAPTURE_VALUE_MIN_RATIO,
  PRIME_DISCOUNT_MIN_RATIO,
  PRIME_MIN_VALUE_PENCE,
  scanDistrictsFromAreas,
  type DealTrackValue,
  type PrimeOpportunity,
} from './track';
export {
  assessModernisation,
  MODERNISATION_MAX_POINTS,
  MODERNISATION_RIPE_POINTS,
  type ModernisationAssessment,
  type ModernisationInput,
} from './modernisation';
export { dedupeDealbreakerRules, screenDealbreakers } from './dealbreakers';
export {
  MAX_MOTIVATION_READS_PER_RUN,
  MOTIVATION_FEATURE,
  readListingMotivation,
} from './motivation-llm';
export type { MotivationCandidate } from './motivation-llm';
export { quoteAppearsIn } from './quote-check';
export {
  buildScoutScoreSnapshot,
  currentScoutEngineVersion,
  leadKey,
  saveScoutScoreSnapshots,
} from './score-snapshot';
export type {
  ScoutScoreSnapshotRow,
  ScoutScoreSnapshotWriter,
  SnapshotLead,
} from './score-snapshot';
export {
  MOTIVATION_LEAD_TYPES,
  MOTIVATION_SIGNAL_LABELS,
  MOTIVATION_SIGNALS,
  strongerLeadType,
} from './motivation-signals';
export type {
  MotivationLeadType,
  MotivationLevel,
  MotivationRead,
  MotivationSignal,
} from './motivation-signals';
export type { DealbreakerCandidate, DealbreakerHit } from './dealbreakers';
export {
  applySuggestionChange,
  buildScorerSuggestions,
  nudgeValue,
} from './calibration-suggestions';
export type {
  FactorBiasRow,
  ScorerSuggestion,
  SuggestionChange,
} from './calibration-suggestions';

export type { ProbateLead } from './probate-data';
export type {
  EnrichedLead,
  EnrichmentHealth,
  EnrichmentSummary,
} from './enrichment';
export type { Verdict } from './scorer';

// ---------------------------------------------------------------------------
// ScoutLead — matches packages/database/prisma/schema.prisma ScoutLead model
// ---------------------------------------------------------------------------

export interface ScoutLead {
  runDate: Date;
  source: string;
  address: string;
  postcode: string;
  leadType: string;
  /** Two-track classification — see ./track.ts. */
  track: 'volume' | 'prime' | 'block';
  estimatedEquityPence: number | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  leadScore: number;
  verdict: 'STRONG' | 'VIABLE' | 'THIN' | 'PASS' | 'INSUFFICIENT_DATA';
  marketTrend: string | null;
  sourceTrail: string | null;
  rawPayload: Record<string, unknown> | null;
  status: 'new';
  /** Version of the EvalConfig that produced this score (null = hard-coded defaults). */
  evalConfigVersion: number | null;
}

// ---------------------------------------------------------------------------
// Pipeline options
// ---------------------------------------------------------------------------

export interface ScoutingPipelineOptions {
  /** ISO date string; fetch grants issued after this date. Default: 90 days ago. */
  sinceDate?: string;
  /** Max leads to fetch per run. Default: 50. */
  limit?: number;
  /**
   * LEGACY raw-score floor, applied to `leadScore` (the un-normalised total).
   * Default 0 = no raw floor; the real keep/drop decision is `sourcingThreshold`
   * below. Kept because it used to BE the gate: callers that explicitly pass 0
   * ("catch everything", e.g. the scout-debug route) still get everything, since
   * an explicit 0 also disables the sourcing gate.
   *
   * @deprecated Prefer `sourcingThreshold` / `ScorerConfig.sourcingThreshold`.
   */
  minScore?: number;
  /**
   * Minimum NORMALISED pre-appraisal score (0–100) a lead must clear to be
   * returned. Defaults to the active `ScorerConfig.sourcingThreshold`, so the
   * founder can retune the gate from the EvalConfig table without a deploy.
   */
  sourcingThreshold?: number;
  /**
   * Districts the founder has marked as prime-focus areas. EXTENDS the
   * built-in LONDON_PRIME_DISTRICTS geography: an explicit founder choice is
   * never overruled by the default list. Without this, marking DA12 as a
   * prime area scanned it daily while the classifier filed every DA12 lead
   * as volume.
   */
  primeDistricts?: string[];
  /** Whether to include raw payload in output. Default: true. */
  includeRawPayload?: boolean;
  /**
   * Legacy: postcode districts. PropertyData rejects districts on
   * /sourced-properties, so prefer `scanSeeds` instead. Kept for
   * backward compat with older callers.
   */
  sourcedPropertyPostcodes?: string[];
  /**
   * Scan seeds for PropertyData /sourced-properties. Each seed is a
   * full UK postcode (e.g. "M14 5LL") plus a radius in miles. The cron
   * fires one /sourced-properties call per seed. `isPrime` marks a seed
   * the founder tracks as prime — those scan a WIDER set of distress
   * lists (chain-free, cash-only, poor-EPC) because in prime districts
   * they are the classic executor / stuck-owner / needs-work signals the
   * prime book hunts for.
   */
  scanSeeds?: Array<{
    label?: string;
    postcode: string;
    radiusMiles: number;
    isPrime?: boolean;
  }>;
  /**
   * Full UK postcodes to scan for short-lease leads (PropertyData /freeholds).
   * When omitted, the postcodes from `scanSeeds` are reused. Pass an explicit
   * empty array to disable the short-lease source entirely.
   */
  shortLeaseSeeds?: Array<{ label?: string; postcode: string }>;
  /**
   * Opt-in switch for the short-lease scout. When true, the pipeline scans
   * `shortLeaseSeeds` (or the scanSeeds postcodes) for leasehold properties
   * near/under the 80-year marriage-value line and emits them as lease-expiry
   * leads. Defaults false to preserve existing behaviour exactly.
   */
  scanShortLeases?: boolean;
  /** Upper bound (remaining years) for a short-lease lead. Default 85. */
  shortLeaseCeilingYears?: number;
  /**
   * Active scorer config (weights/thresholds) loaded from the EvalConfig table.
   * When omitted, the scorer uses its hard-coded DEFAULT_SCORER_CONFIG.
   */
  scorerConfig?: ScorerConfig;
  /**
   * Version number of the EvalConfig used. Stamped onto every persisted lead
   * so calibration can attribute a score to the config that produced it.
   * Null when scoring with hard-coded defaults.
   */
  evalConfigVersion?: number | null;
  /**
   * When true, the pipeline runs an extra Claude call for STRONG-verdict
   * leads and stamps a plain-English rationale onto `rawPayload.rationaleLlm`.
   * Defaults false — caller (the scouting cron) opts in.
   *
   * Cost-safe: STRONG-only means typically <20 calls per cron run.
   */
  enrichRationaleLlm?: boolean;
  /**
   * When true, every listing with a real description gets a batched Haiku
   * read for motivation the TEXT states (executor sale, cash buyers only,
   * relocation…). Upgrades the lead type when the text names a stronger
   * reason than the source list implied, and adds a capped acquisition
   * factor. Runs BEFORE the shortlist so it changes which leads get the
   * paid enrichment — that is the point. See motivation-llm.ts.
   *
   * Defaults false — the scouting cron opts in. ~30 Haiku calls a day.
   */
  readMotivationLlm?: boolean;
  /**
   * Skip the slow, low-yield PropertyData sources (planning-applications +
   * national-HMO-register) and the Companies-House dissolved-company scan.
   * Each planning/HMO loop carries ~11s + 2.7s/seed of MANDATORY rate-limit
   * sleeps plus serial API calls, for sources that in practice produce almost
   * no qualified leads (sourced-properties is the productive feed). The daily
   * cron sets this true so the pipeline reliably finishes — and persists +
   * surfaces leads — inside the function's time budget. HMCTS + Gazette +
   * sourced-properties still run.
   */
  skipSlowSources?: boolean;
  /**
   * Hard wall-clock deadline (epoch ms) for the PAID enrichment phases.
   * When the clock passes it, the pipeline stops starting new PropertyData /
   * HMLR work (short-lease scan, planning/HMO loops, per-postcode
   * enrichment, per-lead comparable lookups) and finishes with whatever it
   * already has — so the caller ALWAYS gets leads back to persist.
   *
   * Why this exists: scoring polish is optional, the day's leads are not.
   * From 24–27 Aug 2026 the daily run outgrew the 800s function budget
   * (prime seeds → 935 listings → 60-lead shortlist → rate-limited
   * enrichment) and was killed by the platform BEFORE persistence, so four
   * days of leads evaporated with a 504 and no heartbeat. A truncated run
   * reports what it skipped via `truncatedByDeadline`.
   *
   * Undefined = no deadline (previous behaviour).
   */
  deadlineMs?: number;
  /**
   * How many in-area Gazette probate notices get a shortlist place of their
   * own each run, outside the score competition (see "The notice door" in
   * runScoutingPipeline). Each place costs one postcode enrichment (about
   * four rate-limited PropertyData calls, plus the comparable lookups), so
   * this is a spend cap as much as a quota. 0 switches the door off: notices
   * then compete on provisional score as before, and in practice lose.
   */
  noticeReserve?: number;
}

export interface ScoutingPipelineResult {
  runDate: Date;
  fetched: number;
  enriched: number;
  scored: number;
  leads: ScoutLead[];
  /** Counts by verdict */
  summary: {
    STRONG: number;
    VIABLE: number;
    THIN: number;
    PASS: number;
    INSUFFICIENT_DATA: number;
  };
  /** GDPR audit: list of protected fields stripped from any payload */
  gdprStripped: string[];
  /** Per-source breakdown so we can debug which source produced what. */
  sources: {
    hmcts: number;
    gazette: number;
    propertydata: number;
    planning: number;
    hmo: number;
    dissolved: number;
    chDistress: number;
    shortLease: number;
    staleListings: number;
    /** Deduped candidates considered for the shortlist, before the cap. */
    candidatePool: number;
    /** Size of the shortlist actually enriched + scored (== `limit` when capped). */
    afterDedupe: number;
    /** Candidates dropped by the cap — ranked out, never enriched. */
    droppedByCap: number;
    /**
     * Prime/block capture candidates guaranteed a shortlist slot outside the
     * volume competition — the leads the per-run limit does NOT apply to.
     */
    primeGuaranteed: number;
    /**
     * Extra candidates kept because they tied with the cutoff score. Cutting
     * mid-tie is arbitrary, so the shortlist extends past `limit` (bounded)
     * while the score is unchanged.
     */
    tiesKept: number;
    postcodesScanned: number;
  };
  /**
   * Per-seed outcome of the /sourced-properties sweep. `sourceErrors`
   * records only the FIRST failure across all seeds, which meant a run
   * scanning six areas could fail five of them and report one line. The
   * cron uses this to write a truthful lastProbe back onto every scanned
   * area — including clearing a stale error when a seed succeeds.
   */
  seedOutcomes: Array<{
    label: string;
    postcode: string;
    listingCount: number;
    error: string | null;
  }>;
  /** Per-source errors (truncated) for diagnostic surfacing. */
  sourceErrors: {
    hmcts?: string;
    gazette?: string;
    propertydata?: string;
    planning?: string;
    hmo?: string;
    dissolved?: string;
    chDistress?: string;
    receivership?: string;
    planningConsents?: string;
    staleListings?: string;
    shortLease?: string;
    enrichment?: string;
  };
  /**
   * Per-source status for this run. Unlike `sourceErrors` (which only sees
   * sources that threw), this covers unset API keys and deliberately skipped
   * sources too — so a silently-dark feed can't hide behind a healthy-looking
   * lead count.
   */
  sourceHealth: SourceHealthEntry[];
  /**
   * Paid phases skipped because the run hit `deadlineMs`. Empty on a full
   * run. Non-empty means the leads are real but some carry less enrichment
   * polish than usual — never a reason to distrust the leads themselves.
   */
  truncatedByDeadline: string[];
  /**
   * In-area Gazette notices given a reserved shortlist place this run
   * (≤ `noticeReserve`). 0 with Gazette notices fetched means none of them
   * was in a district we scan.
   */
  noticesReserved: number;
  /** Contact-enrichment tier distribution + hit-rate for this run. */
  enrichment: EnrichmentSummary;
  /**
   * Listing-text motivation read (motivation-llm.ts): listings read, how
   * many showed strong / some motivation, and lead types upgraded on the
   * strength of the text. All zero when the read is off or unavailable.
   */
  motivationReads: {
    read: number;
    strong: number;
    some: number;
    upgraded: number;
    /** Reads whose evidence quote was not found in the listing text. */
    quoteUnverified: number;
  };
}

// ---------------------------------------------------------------------------
// Pipeline
// ---------------------------------------------------------------------------

/**
 * Run the full scouting pipeline for one execution window.
 *
 * Steps:
 *   1. Fetch probate grants
 *   2. Sanitise raw payloads (GDPR)
 *   3. Enrich via tier 1/2/3 cascade
 *   4. Score each lead (motivation × equity × market × contact)
 *   5. Return ScoutLead-shaped objects ready for DB upsert
 */
export async function runScoutingPipeline(
  options: ScoutingPipelineOptions = {}
): Promise<ScoutingPipelineResult> {
  const {
    sinceDate,
    limit = 50,
    minScore = 0,
    includeRawPayload = true,
    sourcedPropertyPostcodes = [],
    primeDistricts = [],
    scanSeeds = [],
    shortLeaseSeeds,
    scanShortLeases = false,
    shortLeaseCeilingYears,
    scorerConfig = DEFAULT_SCORER_CONFIG,
    evalConfigVersion = null,
    enrichRationaleLlm = false,
    readMotivationLlm = false,
    skipSlowSources = false,
    deadlineMs,
    noticeReserve = DEFAULT_NOTICE_RESERVE,
  } = options;

  // Deadline guard — see ScoutingPipelineOptions.deadlineMs. Records WHICH
  // phase was cut (once per phase) so the caller can surface a truthful
  // "run truncated" note instead of a silent quality drop.
  const truncatedByDeadline: string[] = [];
  const pastDeadline = (phase: string): boolean => {
    if (deadlineMs === undefined || Date.now() < deadlineMs) {
      return false;
    }
    if (!truncatedByDeadline.includes(phase)) {
      truncatedByDeadline.push(phase);
    }
    return true;
  };

  // ── Sourcing gate ────────────────────────────────────────────────────
  // The keep/drop decision is made on the NORMALISED pre-appraisal score
  // (ScoreBreakdown.sourcingScore), not on the raw total against the verdict
  // bands: pre-appraisal the ROI pillar is blank, so a raw-total gate sorted
  // leads by whether their postcode had price-paid data rather than by quality.
  // Explicit `minScore: 0` is honoured as the old "catch everything" switch.
  const sourcingThreshold =
    options.sourcingThreshold ??
    (options.minScore === 0 ? 0 : scorerConfig.sourcingThreshold);

  const runDate = new Date();
  const allGdprStripped: string[] = [];

  // Step 1 — Fetch from all sources in parallel. Capture errors per source.
  const seedOutcomes: Array<{
    label: string;
    postcode: string;
    listingCount: number;
    error: string | null;
  }> = [];
  const sourceErrors: {
    hmcts?: string;
    gazette?: string;
    propertydata?: string;
    planning?: string;
    hmo?: string;
    dissolved?: string;
    chDistress?: string;
    receivership?: string;
    planningConsents?: string;
    staleListings?: string;
    shortLease?: string;
    enrichment?: string;
  } = {};

  // Pre-flight: if we have postcodes to scan, verify PropertyData is reachable
  // by hitting the (free) /account/credits endpoint. This catches the most
  // common silent failure: PROPERTYDATA_API_KEY missing on the API project.
  if (sourcedPropertyPostcodes.length > 0 || scanSeeds.length > 0) {
    const credits = await getAccountCredits().catch((err) => {
      sourceErrors.propertydata = `account-credits check failed: ${(err as Error)?.message ?? String(err)}`;
      return null;
    });
    if (!credits) {
      sourceErrors.propertydata =
        sourceErrors.propertydata ??
        'PROPERTYDATA_API_KEY missing or invalid on bellwood-api (account-credits returned null)';
    } else if (credits.result) {
      const remaining = (credits.result as { credits_remaining?: number })
        .credits_remaining;
      if (typeof remaining === 'number' && remaining <= 0) {
        sourceErrors.propertydata = `PropertyData credits exhausted (${remaining} remaining)`;
      }
    }
  }

  // Combine legacy districts (best-effort) + new scan seeds (proper).
  const founderPrimeDistricts = toDistrictSet(primeDistricts);

  type SeedCall = {
    label: string;
    postcode: string;
    radiusMiles?: number;
    isPrime?: boolean;
  };
  const allSeeds: SeedCall[] = [
    ...sourcedPropertyPostcodes.map((pc) => ({ label: pc, postcode: pc })),
    ...scanSeeds.map((s) => ({
      label: s.label ?? s.postcode,
      postcode: s.postcode,
      radiusMiles: s.radiusMiles,
      isPrime: s.isPrime === true,
    })),
  ];

  // Prime seeds scan every distress list except the two covered by dedicated
  // scouts (auction lots by @repo/auctions, short leases by the short-lease
  // scout). The three lists this adds over the volume default — chain-free,
  // cash-buyers-only, poor-EPC — are the classic prime-district signals:
  // executor sales sit chain-free, unmortgageable wrecks go cash-only, and
  // poor-EPC is one of the three condition badges the prime-opportunity
  // thesis (see track.ts REFURB_LISTING_TYPES) keys on — a badge that could
  // otherwise never arrive, because the default list doesn't request it.
  // Cost: ~3 extra credits + ~8s per prime seed per run, each call cached 24h.
  const PRIME_SEED_LISTS = SOURCED_LIST_TYPES.filter(
    (t) => t !== 'auction-properties' && t !== 'short-lease-properties'
  );

  // Postcode districts our scan seeds cover — used to keep Companies House
  // sources (charges/insolvency + dissolved) and Gazette probate notices
  // inside our patch.
  const targetDistricts = targetDistrictsFromSeeds(
    allSeeds.map((s) => s.postcode)
  );
  const targetDistrictSet = new Set(targetDistricts);

  // We split sources by rate-limit dependency:
  //  - HMCTS + Gazette + Companies House are external (no PropertyData rate
  //    limit; CH has its own 600 req/5min pool) → parallel
  //  - PropertyData sources (sourced/planning/HMO) → serial to stay under
  //    the "4 calls / 10s" rate limit
  const [
    hmctsGrants,
    gazetteGrants,
    chDistressResult,
    receivershipResult,
    planningConsentsResult,
  ] = await Promise.all([
    fetchProbateGrants(sinceDate, limit).catch((err) => {
      const msg = (err as Error)?.message ?? String(err);
      sourceErrors.hmcts = msg.slice(0, 200);
      console.warn('[scouting] HMCTS source failed', err);
      return [];
    }),
    // Kept to the districts we scan (when any are configured): the feed is
    // national, and an out-of-area notice costs a paid enrichment for a
    // home we would not buy. See GazetteFetchOptions.districts.
    fetchGazetteProbateNotices(30, limit, {
      districts: targetDistricts,
    }).catch((err) => {
      const msg = (err as Error)?.message ?? String(err);
      sourceErrors.gazette = msg.slice(0, 200);
      console.warn('[scouting] Gazette source failed', err);
      return [];
    }),
    // Companies House distress signals: fresh charges (new lender security =
    // bridging/distress) + insolvency filings against property companies.
    // Throws on a missing COMPANIES_HOUSE_API_KEY / dead search endpoint so
    // this .catch records it — one deduped founder action, never a silent
    // skip (same contract as gazette/hmcts).
    // Skipped (empty result) when no seeds are configured — a nationwide
    // poll would emit leads outside our patch, and the missing-seed state is
    // already surfaced via sourceErrors.propertydata below.
    (targetDistricts.length === 0
      ? Promise.resolve({ leads: [], scanned: 0 } as Awaited<
          ReturnType<typeof fetchCompaniesHouseDistressLeads>
        >)
      : fetchCompaniesHouseDistressLeads({ districts: targetDistricts })
    ).catch((err) => {
      const msg = (err as Error)?.message ?? String(err);
      sourceErrors.chDistress = msg.slice(0, 200);
      console.warn('[scouting] Companies House distress source failed', err);
      return { leads: [], scanned: 0 } as Awaited<
        ReturnType<typeof fetchCompaniesHouseDistressLeads>
      >;
    }),
    // Gazette receivership/administration notices → CH charge particulars →
    // property addresses. NOT district-filtered: receivership stock is scarce
    // and the receiver must sell — a lead outside our patch is still worth a
    // founder glance (prime/block candidates especially).
    fetchReceivershipLeads().catch((err) => {
      const msg = (err as Error)?.message ?? String(err);
      sourceErrors.receivership = msg.slice(0, 200);
      console.warn('[scouting] receivership source failed', err);
      return {
        leads: [],
        noticesScanned: 0,
        companiesPolled: 0,
      } as Awaited<ReturnType<typeof fetchReceivershipLeads>>;
    }),
    // Brownfield register — stalled consents. Weekly (Wednesdays); other
    // days it self-reports skipped so health shows "skipped", not dark.
    // Ranked in-patch-first and capped to a founder-reviewable batch.
    fetchPlanningConsentLeads({ priorityDistricts: targetDistricts }).catch(
      (err) => {
        const msg = (err as Error)?.message ?? String(err);
        sourceErrors.planningConsents = msg.slice(0, 200);
        console.warn('[scouting] planning-consents source failed', err);
        return {
          leads: [],
          sitesScanned: 0,
          pagesFetched: 0,
          droppedBelowCap: 0,
        } as Awaited<ReturnType<typeof fetchPlanningConsentLeads>>;
      }
    ),
  ]);
  const chDistressLeads = chDistressResult.leads;
  // Partial-failure surfacing (per-company poll errors, key still valid).
  if (chDistressResult.error && !sourceErrors.chDistress) {
    sourceErrors.chDistress = chDistressResult.error;
  }
  const receivershipLeads = receivershipResult.leads;
  if (receivershipResult.error && !sourceErrors.receivership) {
    sourceErrors.receivership = receivershipResult.error;
  }
  const planningConsentLeads = planningConsentsResult.leads;
  if (planningConsentsResult.error && !sourceErrors.planningConsents) {
    sourceErrors.planningConsents = planningConsentsResult.error;
  }

  // ── PropertyData sources — serial (rate-limit constrained) ─────────
  const sourcedFromPostcodes = await (async () => {
    const all: Array<{
      probateRef: string;
      address: string;
      postcode: string;
      grantDate: string;
      executorName: null;
      solicitorFirm: string | null;
      estateValuePence: number | null;
      grantType: 'unknown';
      source: string;
      /**
       * Motivation implied by the distress list this property came from.
       * Required, not optional: omitting it is what silently defaulted
       * every listing to 'probate'.
       */
      leadTypeHint: string;
      daysSinceGrant: number;
      /** Rich PropertyData fields — flow through rawPayload to the UI. */
      propertyData?: {
        id: string | null;
        listingType: string;
        listingUrl: string | null;
        imageUrl: string | null;
        summary: string | null;
        pricePence: number | null;
        originalPricePence: number | null;
        discountPercent: number | null;
        reductionCount: number;
        velocityScore: number;
        bedrooms: number | null;
        propertyType: string | null;
        daysOnMarket: number | null;
        daysSincePriceChange: number | null;
        preciseAddress: string | null;
        /** Listing-stated floor area in sqft (agent-declared, not EPC). */
        listingSqft: number | null;
        /** True for non-residential (pub/office/shop/unit) — kept but badged. */
        commercial?: boolean;
      };
    }> = [];
    for (const seed of allSeeds) {
      try {
        const properties = await getSourcedPropertiesMulti(seed.postcode, {
          radiusMiles: seed.radiusMiles,
          ...(seed.isPrime ? { lists: PRIME_SEED_LISTS } : {}),
        });
        seedOutcomes.push({
          label: seed.label,
          postcode: seed.postcode,
          listingCount: properties.length,
          error: null,
        });
        for (const p of properties) {
          const addrL = p.address.toLowerCase();
          const typeL = (p.propertyType ?? '').toLowerCase();
          // Block-of-flats / portfolio language — checked FIRST because the
          // block track deliberately overrides the drops and flags below: a
          // "development site" that is actually a freehold block is a deal,
          // and "units 1-6" must not trip the commercial `unit` keyword.
          const blockLike = isBlockText(
            `${p.address} ${p.summary ?? ''} ${p.propertyType ?? ''}`
          );
          // DROP non-dealable listings — land, garages, new-build plots,
          // development sites: there's no house to buy / refurb / flip, and the
          // AVM values them as a house (nonsense). Word-boundary matched so
          // real streets like "Corkland Road" are NOT caught.
          if (
            !blockLike &&
            (/^\s*(plot|land)\b/.test(addrL) ||
              /\bland and garages?\b/.test(addrL) ||
              /\bgarages?\s+(on|at|to|adjacent)\b/.test(addrL) ||
              /\bdevelopment site\b|\bbuilding plot\b/.test(addrL) ||
              typeL.includes('land') ||
              typeL.includes('garage'))
          ) {
            continue;
          }
          // DROP listings PropertyData flags as SSTC. We already send
          // exclude_sstc=1 at fetch time, but the flag still comes back set
          // on some rows — already under offer means every credit spent
          // downstream (snapshot, AVM, vision) is wasted.
          if (p.sstc === true) {
            continue;
          }
          // FLAG commercial (pub / bar / office / shop / unit) — keep the lead
          // (the founder wants to see them) but mark it so the UI can badge it
          // and it's clear it isn't a standard residential deal.
          const commercial =
            !blockLike &&
            (typeL.includes('commercial') ||
              /\b(pub|bar|tavern|inn|brewery|brewdog|restaurant|cafe|café|office|shop|retail|unit|warehouse|industrial|licensed premises|public house)\b/.test(
                addrL
              ));
          all.push({
            probateRef: `pd-${seed.label}-${p.id ?? p.address.slice(0, 16).replace(/\s+/g, '_')}`,
            address: p.address,
            postcode: p.postcode,
            grantDate: new Date().toISOString().slice(0, 10),
            executorName: null,
            solicitorFirm: null,
            estateValuePence: p.originalPricePence ?? p.pricePence,
            grantType: 'unknown' as const,
            source: `propertydata_${p.listingType}`,
            // Without an explicit hint `enrichLead` defaults to 'probate',
            // which handed every listing on the market a 20-point probate
            // credit it had not earned. Derive the type from the distress
            // list the property actually came from instead — see
            // ./lead-type.ts.
            leadTypeHint: leadTypeForListing(p.listingType),
            daysSinceGrant: p.daysOnMarket ?? 0,
            propertyData: {
              id: p.id,
              listingType: p.listingType,
              listingUrl: p.listingUrl,
              imageUrl: p.imageUrl,
              summary: p.summary,
              pricePence: p.pricePence,
              originalPricePence: p.originalPricePence,
              discountPercent: p.discountPercent,
              reductionCount: p.reductionCount,
              velocityScore: p.velocityScore,
              bedrooms: p.bedrooms,
              propertyType: p.propertyType,
              daysOnMarket: p.daysOnMarket,
              daysSincePriceChange: p.daysSincePriceChange,
              preciseAddress: p.preciseAddress,
              listingSqft: p.listingSqft,
              commercial,
            },
          });
        }
      } catch (err) {
        const msg = (err as Error)?.message ?? String(err);
        seedOutcomes.push({
          label: seed.label,
          postcode: seed.postcode,
          listingCount: 0,
          error: msg.slice(0, 300),
        });
        if (!sourceErrors.propertydata) {
          sourceErrors.propertydata = `${seed.label}: ${msg.slice(0, 150)}`;
        }
        console.warn(
          `[scouting] /sourced-properties failed for ${seed.label}`,
          err
        );
      }
    }
    return all;
  })();

  // Helper for the planning + HMO source shape (matches probateRef contract)
  type RawGrant = {
    probateRef: string;
    address: string;
    postcode: string;
    grantDate: string;
    executorName: null;
    solicitorFirm: string | null;
    estateValuePence: number | null;
    grantType: 'unknown';
    source: string;
    daysSinceGrant: number;
    /** Rich planning fields when source = planning_* */
    planning?: {
      reference: string;
      authority: string | null;
      proposal: string | null;
      category: string | null;
      status: string | null;
      decision: string | null;
      decisionRating: string | null;
      receivedAt: string | null;
      decidedAt: string | null;
      url: string | null;
      sellerSignalScore: number;
    };
    /** Rich HMO fields when source = hmo_* */
    hmo?: {
      reference: string;
      council: string | null;
      licenceType: string | null;
      licenceExpiry: string | null;
      licenceExpiringSoon: boolean;
    };
    /** Rich dissolved-company fields when source = dissolved_company */
    dissolvedCompany?: {
      companyNumber: string;
      companyName: string;
      dissolvedAt: string | null;
      sicCodes: string[];
      registeredAddress: string | null;
    };
  };

  // Throttle between PropertyData calls to stay within rate limit.
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  // ── /planning-applications — serial after sourced ───────────────────
  const planningGrants: RawGrant[] = [];
  for (
    let i = 0;
    !skipSlowSources && i < allSeeds.length && !pastDeadline('planning');
    i++
  ) {
    const seed = allSeeds[i]!;
    // First iteration: wait long enough for the sourced phase's rate-limit
    // window to clear (PropertyData allows 4 calls / 10s).
    await sleep(i === 0 ? 11000 : 2700);
    try {
      const apps = await getPlanningApplications(seed.postcode, {
        radiusMiles: seed.radiusMiles,
      });
      for (const app of apps) {
        if (app.sellerSignalScore < 45) continue;
        const pc = app.postcode ?? seed.postcode.split(' ')[0]!;
        planningGrants.push({
          probateRef: `pln-${seed.label}-${app.reference.slice(0, 24).replace(/\s+/g, '_')}`,
          address: app.address,
          postcode: pc,
          grantDate: app.decidedAt ?? new Date().toISOString().slice(0, 10),
          executorName: null,
          solicitorFirm: null,
          estateValuePence: null,
          grantType: 'unknown' as const,
          source: `planning_${app.decisionRating ?? 'pending'}`,
          daysSinceGrant: 0,
          planning: {
            reference: app.reference,
            authority: app.authority,
            proposal: app.proposal,
            category: app.category,
            status: app.status,
            decision: app.decision,
            decisionRating: app.decisionRating,
            receivedAt: app.receivedAt,
            decidedAt: app.decidedAt,
            url: app.url,
            sellerSignalScore: app.sellerSignalScore,
          },
        });
      }
    } catch (err) {
      const msg = (err as Error)?.message ?? String(err);
      if (!sourceErrors.planning) {
        sourceErrors.planning = `${seed.label}: ${msg.slice(0, 150)}`;
      }
    }
  }

  // ── /national-hmo-register — serial after planning ──────────────────
  const hmoGrants: RawGrant[] = [];
  for (
    let i = 0;
    !skipSlowSources && i < allSeeds.length && !pastDeadline('hmo');
    i++
  ) {
    const seed = allSeeds[i]!;
    await sleep(i === 0 ? 11000 : 2700);
    try {
      const hmos = await getHmoRegister(seed.postcode, {
        radiusMiles: seed.radiusMiles,
      });
      for (const hmo of hmos) {
        const pcMatch = hmo.address.match(
          /[A-Z]{1,2}\d{1,2}[A-Z]?\s?\d[A-Z]{2}/
        );
        const pc = pcMatch ? pcMatch[0] : seed.postcode.split(' ')[0]!;
        hmoGrants.push({
          probateRef: `hmo-${seed.label}-${hmo.reference.slice(0, 24).replace(/\s+/g, '_')}`,
          address: hmo.address,
          postcode: pc,
          grantDate: new Date().toISOString().slice(0, 10),
          executorName: null,
          solicitorFirm: null,
          estateValuePence: null,
          grantType: 'unknown' as const,
          source: hmo.licenceExpiringSoon
            ? 'hmo_licence_expiring'
            : 'hmo_register',
          daysSinceGrant: 0,
          hmo: {
            reference: hmo.reference,
            council: hmo.council,
            licenceType: hmo.licenceType,
            licenceExpiry: hmo.licenceExpiry,
            licenceExpiringSoon: hmo.licenceExpiringSoon,
          },
        });
      }
    } catch (err) {
      const msg = (err as Error)?.message ?? String(err);
      if (!sourceErrors.hmo) {
        sourceErrors.hmo = `${seed.label}: ${msg.slice(0, 150)}`;
      }
    }
  }

  // ── Companies House — dissolved property companies in our districts ─
  // Distinct rate-limit pool from PropertyData (different API), runs in
  // parallel with HMO loop safely. No-ops if COMPANIES_HOUSE_API_KEY unset.
  const dissolvedGrants: RawGrant[] = [];
  if (!skipSlowSources)
    try {
      const all = await searchDissolvedPropertyCompanies({ limit: 100 });
      const inArea = filterCompaniesByDistrict(all, targetDistricts);
      for (const c of inArea) {
        if (!c.registeredAddress || !c.registeredPostcode) continue;
        dissolvedGrants.push({
          probateRef: `dis-${c.companyNumber}`,
          address: c.registeredAddress,
          postcode: c.registeredPostcode,
          grantDate: c.dissolvedAt ?? new Date().toISOString().slice(0, 10),
          executorName: null,
          solicitorFirm: c.companyName,
          estateValuePence: null,
          grantType: 'unknown' as const,
          source: 'companies_house_dissolved',
          daysSinceGrant: c.dissolvedAt
            ? Math.max(
                0,
                Math.floor(
                  (Date.now() - new Date(c.dissolvedAt).getTime()) /
                    (1000 * 60 * 60 * 24)
                )
              )
            : 0,
          dissolvedCompany: {
            companyNumber: c.companyNumber,
            companyName: c.companyName,
            dissolvedAt: c.dissolvedAt,
            sicCodes: c.sicCodes,
            registeredAddress: c.registeredAddress,
          },
        });
      }
    } catch (err) {
      const msg = (err as Error)?.message ?? String(err);
      sourceErrors.dissolved = msg.slice(0, 200);
    }

  // ── Short-lease scout — opt-in (PropertyData /freeholds) ────────────
  // Surfaces leasehold flats near/under the 80-year marriage-value line: a
  // strong motivated-seller signal (hard to mortgage → hard to sell on-market
  // → open to a fast direct sale). Off by default; runs only when the caller
  // sets scanShortLeases, reusing the scanSeeds postcodes unless given its own.
  // Each /freeholds call is PropertyData rate-limited, so we throttle like the
  // other PropertyData loops.
  type ShortLeaseGrant = {
    probateRef: string;
    address: string;
    postcode: string;
    grantDate: string;
    executorName: null;
    solicitorFirm: string | null;
    estateValuePence: number | null;
    grantType: 'unknown';
    source: string;
    daysSinceGrant: number;
    leadTypeHint: 'lease_expiry';
    leaseSignal: {
      remainingLeaseYears: number;
      band: string;
      marriageValue: boolean;
      urgency: number;
      groundRentPerYear: number | null;
      serviceChargePerYear: number | null;
      label: string;
    };
  };
  let shortLeaseGrants: ShortLeaseGrant[] = [];
  if (scanShortLeases) {
    const leaseSeeds =
      shortLeaseSeeds ??
      allSeeds.map((s) => ({ label: s.label, postcode: s.postcode }));
    const collected: ShortLeaseGrant[] = [];
    for (let i = 0; i < leaseSeeds.length; i++) {
      // The short-lease scan is the first paid loop the deadline can cut:
      // one throttled /freeholds call per seed adds up across 18 seeds, and
      // these are supplementary leads — never worth losing the run over.
      if (pastDeadline('shortLease')) break;
      // Space calls to respect the 4-calls/10s PropertyData limit (mirrors the
      // planning/HMO loops).
      if (i > 0) await sleep(2700);
      const res = await fetchShortLeaseLeads([leaseSeeds[i]!], {
        ceilingYears: shortLeaseCeilingYears,
        asOf: runDate,
      });
      collected.push(...(res.leads as ShortLeaseGrant[]));
      if (res.error && !sourceErrors.shortLease) {
        sourceErrors.shortLease = res.error;
      }
    }
    shortLeaseGrants = collected;
  }

  // If we have no seeds at all, flag it as a config issue.
  if (allSeeds.length === 0 && !sourceErrors.propertydata) {
    sourceErrors.propertydata =
      'no scan seeds configured — add full-postcode seeds in /settings/scouting';
  }

  // De-duplicate on the NORMALISED address (house number|street|postcode), so
  // comma/spacing variants of the same property — "Abbey View, Leeds, LS5" vs
  // "Abbey View, Leeds LS5" — collapse instead of both showing.
  const seen = new Set<string>();
  const candidates = [
    ...hmctsGrants,
    ...gazetteGrants,
    ...sourcedFromPostcodes,
    ...planningGrants,
    ...hmoGrants,
    ...dissolvedGrants,
    ...chDistressLeads,
    ...receivershipLeads,
    ...planningConsentLeads,
    ...shortLeaseGrants,
  ]
    .filter((g) => {
      const n = normaliseUkAddress(`${g.address}, ${g.postcode}`);
      const key =
        n.key || `${g.address.toLowerCase()}|${g.postcode.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, CANDIDATE_POOL_CAP);

  console.info(
    `[scouting] sources: hmcts=${hmctsGrants.length} gazette=${gazetteGrants.length} (in ${targetDistricts.length} scan district${targetDistricts.length === 1 ? '' : 's'}) propertydata=${sourcedFromPostcodes.length} planning=${planningGrants.length} hmo=${hmoGrants.length} chDistress=${chDistressLeads.length} receivership=${receivershipLeads.length} planningConsents=${planningConsentLeads.length}${planningConsentsResult.skipped ? ' (skipped)' : ''} shortLease=${shortLeaseGrants.length} (candidate pool after dedupe: ${candidates.length})`
  );

  // Build signals lookup BEFORE enrichment (we lose rawGrant after enrich).
  // Keyed by probateRef so we can rejoin even when enrichLeads drops rows.
  // Built over the WHOLE candidate pool, not the shortlist: these signals are
  // free (they arrived with the listing payload) and they are exactly what the
  // provisional ranking below needs in order to choose the shortlist.
  const signalsByRef = new Map<
    string,
    {
      reductionCount?: number;
      velocityScore?: number;
      daysOnMarket?: number | null;
      discountPercent?: number | null;
      listingType?: string;
      commercial?: boolean;
      /** Per-lead lease data (from the short-lease source) — takes precedence
       *  over postcode-level tenure enrichment when scoring. */
      tenure?: 'freehold' | 'leasehold' | 'unknown';
      remainingLeaseYears?: number | null;
      marriageValueLease?: boolean;
      leaseUrgency?: number;
      motivation?: {
        level: 'strong' | 'some';
        signals: MotivationSignal[];
      } | null;
    }
  >();
  for (const g of candidates) {
    const lease = (
      g as {
        leaseSignal?: {
          remainingLeaseYears?: number;
          marriageValue?: boolean;
          urgency?: number;
        };
      }
    ).leaseSignal;
    if (lease && typeof lease.remainingLeaseYears === 'number') {
      signalsByRef.set(g.probateRef, {
        listingType: 'short-lease-properties',
        tenure: 'leasehold',
        remainingLeaseYears: lease.remainingLeaseYears,
        marriageValueLease: lease.marriageValue ?? false,
        leaseUrgency: typeof lease.urgency === 'number' ? lease.urgency : 0,
      });
      continue;
    }
    const pd = (g as { propertyData?: Record<string, unknown> }).propertyData;
    if (pd) {
      signalsByRef.set(g.probateRef, {
        reductionCount:
          typeof pd.reductionCount === 'number'
            ? (pd.reductionCount as number)
            : undefined,
        velocityScore:
          typeof pd.velocityScore === 'number'
            ? (pd.velocityScore as number)
            : undefined,
        daysOnMarket:
          typeof pd.daysOnMarket === 'number'
            ? (pd.daysOnMarket as number)
            : null,
        discountPercent:
          typeof pd.discountPercent === 'number'
            ? (pd.discountPercent as number)
            : null,
        listingType:
          typeof pd.listingType === 'string'
            ? (pd.listingType as string)
            : undefined,
        commercial: pd.commercial === true,
      });
    }
  }

  // ── Motivation read — what the listing text says about the seller ───
  //
  // Runs on the FULL candidate pool, before the shortlist, so a "reduced"
  // listing whose description reads "executor sale, cash buyers only" can
  // win a paid enrichment slot it would otherwise lose to a plain price
  // cut. Cheap (Haiku, batched), bounded (per-run cap + deadline hook),
  // graceful (no key / failure → no reads → identical to today).
  const motivationReads = {
    read: 0,
    strong: 0,
    some: 0,
    upgraded: 0,
    // Reads with a signal whose evidence quote is NOT in the listing text.
    // Measured only (quote-check.ts): it does not change a score yet.
    quoteUnverified: 0,
  };
  if (readMotivationLlm && !pastDeadline('motivationRead')) {
    const readable = candidates.flatMap((g) => {
      const pd = (
        g as {
          propertyData?: {
            summary?: string | null;
            listingType?: string | null;
            propertyType?: string | null;
          };
        }
      ).propertyData;
      return pd?.summary
        ? [
            {
              ref: g.probateRef,
              address: g.address,
              summary: pd.summary,
              listingType: pd.listingType ?? null,
              propertyType: pd.propertyType ?? null,
            },
          ]
        : [];
    });
    const reads = await readListingMotivation(readable, {
      shouldStop: () => pastDeadline('motivationRead'),
    });
    for (const g of candidates) {
      const read = reads.get(g.probateRef);
      if (!read) {
        continue;
      }
      motivationReads.read++;
      // Verbatim onto the grant → sanitisePayload → rawPayload, so the lead
      // page shows the quote the call was made on.
      (g as { motivationRead?: MotivationRead }).motivationRead = read;
      if (read.level === 'none') {
        continue;
      }
      motivationReads[read.level]++;
      if (read.evidenceVerified === false) {
        motivationReads.quoteUnverified++;
      }
      const sig = signalsByRef.get(g.probateRef);
      if (sig) {
        sig.motivation = { level: read.level, signals: read.signals };
      }
      const hinted = g as { leadTypeHint?: string };
      if (hinted.leadTypeHint) {
        const upgraded = strongerLeadType(
          hinted.leadTypeHint,
          read,
          scorerConfig.leadTypeScores,
          scorerConfig.leadTypeFallback
        );
        if (upgraded !== hinted.leadTypeHint) {
          hinted.leadTypeHint = upgraded;
          motivationReads.upgraded++;
        }
      }
    }
    if (motivationReads.read > 0) {
      console.info(
        `[scouting] motivation read: ${motivationReads.read} listings, ${motivationReads.strong} strong, ${motivationReads.some} some, ${motivationReads.upgraded} lead types upgraded, ${motivationReads.quoteUnverified} with a quote not found in the text`
      );
    }
  }

  // ── Shortlist — rank the whole pool, THEN spend credits on the best ───
  //
  // The cap used to be a `.slice(0, limit)` on the deduped pool, i.e. "keep
  // whatever PropertyData happened to return first". On a 180-property day
  // that discarded 150 properties unscored, on no criterion at all — the
  // retained 30 were an arbitrary sample, not the best 30.
  //
  // We can't simply score everything and then cap: scoring needs per-postcode
  // enrichment (demographics + flood + EPC + tenure ≈ 9 credits per unique
  // postcode) plus contact enrichment per lead. Widening that to the full pool
  // would multiply the daily credit burn several times over.
  //
  // So rank first on what is already free. Every listing-derived signal —
  // price reductions, discount depth, days on market, velocity, lease term —
  // arrived with the payload we have already paid for, and `leadType` is
  // derived purely from the source. Those are precisely the discriminating
  // features. What the provisional pass misses (postcode demographics, flood,
  // EPC, HPI trend) is postcode-level, and therefore nearly constant across
  // leads within a single scan area — it barely separates candidates that sit
  // in the same few postcodes anyway.
  //
  // Net effect: identical credit spend, but the `limit` leads we pay to
  // enrich are now the most promising in the pool rather than the first ones
  // off the wire. Same scorer, so ranking can't drift from final scoring.
  // ── The notice door ─────────────────────────────────────────────────
  // A probate notice is off-market: no asking price, no reductions, no days
  // on market. The provisional scorer credits exactly those, so a fresh
  // notice scores 25 where any reduced listing scores 34 to 42 (measured,
  // Dec 2026), and with hundreds of listings competing for `limit` places a
  // notice could never be shortlisted. At the 3 Dec reading all 262 stored
  // leads were listings; notices had stored none. They are also the leads
  // the scout exists to find ("before the property hits the open market").
  //
  // So the newest in-area Gazette notices get a place of their own, outside
  // the competition, the way prime capture does. Bounded by `noticeReserve`
  // because every place costs a paid postcode enrichment. Only notices whose
  // district we scan qualify: with no districts configured the feed is
  // national and nothing is reserved.
  const reservedNoticeRefs = new Set<string>();
  // Read off the de-duplicated pool, in feed order (newest first).
  for (const g of candidates) {
    if (g.source !== 'gazette') continue;
    if (reservedNoticeRefs.size >= noticeReserve) break;
    const district = outwardCode(g.postcode);
    if (district && targetDistrictSet.has(district)) {
      reservedNoticeRefs.add(g.probateRef);
    }
  }

  const ranked = candidates
    .map((grant) => {
      // Free-signal capture check — see isPotentialPrimeCapture. This must
      // run BEFORE the cap, not after enrichment: the provisional scorer is
      // the volume scorer, and prime stock loses that competition precisely
      // because nothing in it credits ticket size. Text/type come from the
      // listing payload when present (sourced leads); notice-only leads
      // (probate, receivership, charges) are judged on postcode + value.
      const pd = (
        grant as {
          propertyData?: {
            summary?: string | null;
            propertyType?: string | null;
          };
        }
      ).propertyData;
      return {
        grant,
        guaranteed:
          reservedNoticeRefs.has(grant.probateRef) ||
          isPotentialPrimeCapture({
            valuePence: grant.estateValuePence,
            text: `${grant.address} ${pd?.summary ?? ''}`,
            propertyType: pd?.propertyType ?? null,
            postcode: grant.postcode,
            primeDistricts: founderPrimeDistricts,
          }),
        provisionalScore: scoreLead(
          {
            ...baseFromProbateLead(grant),
            contactName: null,
            contactPhone: null,
            contactEmail: null,
            enrichmentTier: 3 as const,
            sourceTrail: grant.source,
          },
          null, // no price-paid lookup — costs credits, deferred to the shortlist
          null, // no HPI lookup — same
          signalsByRef.get(grant.probateRef),
          scorerConfig
        ).total,
      };
    })
    // Stable sort: equal-scoring candidates keep their original source order.
    .sort((a, b) => b.provisionalScore - a.provisionalScore);

  // Two doors in: prime/block capture candidates are kept OUTSIDE the volume
  // competition (the per-run limit does not apply to them — scarce stock is
  // captured first and judged after enrichment); everything else competes for
  // `limit` slots with ties at the cutoff kept. See selectShortlist.
  const selection = selectShortlist(ranked, limit);
  const rawGrants = ranked
    .filter((_, i) => selection.keep[i])
    .map((r) => r.grant);
  const droppedByCap = ranked.length - rawGrants.length;
  const { tiesKept, tieBandTruncated } = selection;

  if (selection.guaranteedDropped > 0) {
    // The runaway guard bit. This should never happen on a real day — it
    // means more prime-capture candidates than the entire volume limit.
    console.warn(
      `[scouting] PRIME CAPTURE TRUNCATED: ${selection.guaranteedDropped} prime/block capture candidates dropped by the runaway guard (${selection.guaranteedKept} kept). Review seed config — this cap must never bite in normal operation.`
    );
  }

  if (droppedByCap > 0) {
    // Never let a cap truncate silently — a run that discards most of what it
    // found should say so, and say what the cut cost.
    console.info(
      `[scouting] shortlist: kept ${rawGrants.length}/${ranked.length} (${selection.guaranteedKept} prime-captured outside the limit, ${selection.rankedKept} by provisional score; cutoff ${selection.cutoffScore ?? 0}, best dropped ${selection.bestDroppedScore ?? 0}, ties kept ${tiesKept}${tieBandTruncated ? ', TIE BAND TRUNCATED at overflow cap' : ''}); ${droppedByCap} not enriched`
    );
  }

  // Step 2 — GDPR sanitise raw payloads.
  // Keyed by probateRef, NOT by array index: `enrichLeads` drops any lead
  // whose enrichment rejects, so an index-aligned array would shift every
  // subsequent lead's payload onto the wrong lead the moment one failed.
  const sanitisedByRef = new Map<string, Record<string, unknown> | null>();
  for (const grant of rawGrants) {
    const raw = grant as unknown as Record<string, unknown>;
    const stripped = auditProtectedFields(raw);
    if (stripped.length) {
      allGdprStripped.push(...stripped.map((f) => `${grant.probateRef}:${f}`));
    }
    sanitisedByRef.set(grant.probateRef, sanitisePayload(raw));
  }

  // Step 3 — Enrich via tier cascade.
  // Pre-flight: if no automated enrichment tier is configured, every probate
  // lead falls to the manual queue with no contact. Surface that as a source
  // error so the scouting cron raises a founder alert rather than silently
  // shipping contact-less leads (a lead with no reachable contact is dead).
  const enrichmentHealth = checkEnrichmentHealth();
  if (enrichmentHealth.degraded && rawGrants.length > 0) {
    sourceErrors.enrichment =
      'no automated enrichment tier configured (PROBATE_DATA_API_KEY / BATCH_DATA_API_KEY missing) — probate leads will have no contact details';
  }

  const enriched = await enrichLeads(rawGrants);

  // Post-flight: a zero contact hit-rate across a non-trivial batch is the
  // classic signature of a silently-broken enrichment API (everything falling
  // straight to Tier 3 manual).
  const enrichmentSummary = summariseEnrichment(enriched);
  if (
    !sourceErrors.enrichment &&
    enrichmentSummary.total >= 3 &&
    enrichmentSummary.contactHitRate === 0
  ) {
    sourceErrors.enrichment = `enrichment returned no contacts for any of ${enrichmentSummary.total} leads — Tier 1/2 APIs may be down`;
  }

  // Pre-fetch per-postcode enrichment ONCE per unique postcode to save
  // credits (each call cached). These drive the demographic boost
  // (pre-probate) and the risk dimension (flood/EPC/lease).
  const uniquePostcodes = Array.from(
    new Set(enriched.map((l) => l.postcode).filter(Boolean))
  );
  const enrichmentByPostcode = new Map<
    string,
    {
      percentOver65: number | null;
      percentOver75: number | null;
      floodRisk: string | null;
      epcRating: string | null;
      tenure: 'freehold' | 'leasehold' | 'unknown';
      remainingLeaseYears: number | null;
    }
  >();
  // Enrichment failures are additive-only, but they must still be COUNTED.
  // These lookups now throw on a failed call instead of returning empty, so a
  // postcode whose EPC/tenure lookups all 429'd used to enter scoring as
  // "EPC unknown, tenure unknown" — indistinguishable from a postcode we
  // genuinely have no records for.
  let enrichmentFailures = 0;
  let firstEnrichmentError: string | null = null;
  const noteEnrichmentFailure = (err: unknown) => {
    enrichmentFailures++;
    firstEnrichmentError ??= (err as Error)?.message?.slice(0, 150) ?? 'failed';
  };

  for (const pc of uniquePostcodes) {
    // The heaviest phase: ~4 rate-limited PropertyData calls per unique
    // postcode. Past the deadline, remaining postcodes score without risk /
    // demographic colour — leads still land, factors say less.
    if (pastDeadline('postcodeEnrichment')) break;
    try {
      const [demo, flood, epcs, tenures] = await Promise.all([
        getDemographics(pc).catch((e) => {
          noteEnrichmentFailure(e);
          return null;
        }),
        getFloodRisk(pc).catch((e) => {
          noteEnrichmentFailure(e);
          return null;
        }),
        getEpcByPostcode(pc).catch((e) => {
          noteEnrichmentFailure(e);
          return [];
        }),
        getTenureByPostcode(pc).catch((e) => {
          noteEnrichmentFailure(e);
          return [];
        }),
      ]);

      const floodBand = flood?.floodRisk ?? null;

      // Average EPC rating across known records in this postcode.
      const epcRatings = epcs
        .map((e) => e.rating)
        .filter((r): r is string => !!r);
      const dominantEpc = epcRatings.length ? mostCommon(epcRatings) : null;

      // Most common tenure + min remaining lease years.
      const tenureCounts = { freehold: 0, leasehold: 0 };
      let minLeaseYears: number | null = null;
      for (const t of tenures) {
        if (t.tenure === 'freehold') tenureCounts.freehold++;
        else if (t.tenure === 'leasehold') tenureCounts.leasehold++;
        if (
          t.remainingLeaseYears !== null &&
          (minLeaseYears === null || t.remainingLeaseYears < minLeaseYears)
        ) {
          minLeaseYears = t.remainingLeaseYears;
        }
      }
      const tenure: 'freehold' | 'leasehold' | 'unknown' =
        tenureCounts.freehold > tenureCounts.leasehold
          ? 'freehold'
          : tenureCounts.leasehold > 0
            ? 'leasehold'
            : 'unknown';

      enrichmentByPostcode.set(pc, {
        percentOver65: demo?.percentOver65 ?? null,
        percentOver75: demo?.percentOver75 ?? null,
        floodRisk: floodBand,
        epcRating: dominantEpc,
        tenure,
        remainingLeaseYears: minLeaseYears,
      });
    } catch (err) {
      // Risk enrichment is additive, not required — but no longer silent.
      noteEnrichmentFailure(err);
    }
  }

  if (enrichmentFailures > 0) {
    sourceErrors.enrichment = `${enrichmentFailures} enrichment lookup(s) failed across ${uniquePostcodes.length} postcode(s): ${firstEnrichmentError}`;
    console.warn(`[scouting] ${sourceErrors.enrichment}`);
  }

  // Step 4 — Score leads (fan-out postcode lookups)
  const scored = await Promise.all(
    enriched.map(async (lead) => {
      // Comparable lookups are cached per postcode, but a cold cache across
      // many areas still costs real time — past the deadline, score without
      // them (the sourcing gate normalises for missing comparables).
      // The property's OWN EPC rides alongside the comparables: it is the
      // free register (not PropertyData credits), carries the evidence the
      // modernisation assessor runs on (band, assessment date, heating),
      // and degrades to `unavailable` — never invented — without a token.
      const [pricePaid, hpi, ownEpc] = pastDeadline('comparableLookups')
        ? [null, null, null]
        : await Promise.all([
            getPricePaid(lead.postcode).catch(() => null),
            getHousepriceIndex(lead.postcode).catch(() => null),
            getEpcData(lead.postcode, lead.address).catch(() => null),
          ]);

      const baseSignals = signalsByRef.get(lead.probateRef) ?? {};

      // Ripe for modernisation — "focus on what has NOT been refurbished"
      // (founder direction, 30 Aug 2026). Positive evidence only: the
      // property's own certificate, dated heating, long tenure (real HMLR
      // rows — a synthetic sale proves nothing), and the listing's own
      // condition badge. Pre-computed here because the scorer's epcRating
      // is the POSTCODE average, not this house.
      const lastRealSaleDate =
        pricePaid && !isSyntheticPricePaid(pricePaid)
          ? ([...realTransactions(pricePaid.transactions)].sort((a, b) =>
              b.date.localeCompare(a.date)
            )[0]?.date ?? null)
          : null;
      const propertyEpc =
        ownEpc && ownEpc.source !== 'unavailable' ? ownEpc : null;
      const modernisation = assessModernisation({
        epcRating: propertyEpc?.epcRating ?? null,
        epcInspectionDate: propertyEpc?.inspectionDate ?? null,
        heatingType: propertyEpc?.heatingType ?? null,
        lastSaleDate: lastRealSaleDate,
        listingType: baseSignals.listingType ?? null,
        text: listingConditionText(
          lead.address,
          sanitisedByRef.get(lead.probateRef)
        ),
      });
      const pc = enrichmentByPostcode.get(lead.postcode);
      const signals = {
        ...baseSignals,
        percentOver65: pc?.percentOver65 ?? null,
        percentOver75: pc?.percentOver75 ?? null,
        floodRisk: pc?.floodRisk ?? null,
        epcRating: pc?.epcRating ?? null,
        // Prefer per-lead lease data (short-lease source) over the
        // postcode-level average, which would otherwise clobber an
        // address-specific remaining term.
        tenure: baseSignals.tenure ?? pc?.tenure ?? null,
        remainingLeaseYears:
          baseSignals.remainingLeaseYears ?? pc?.remainingLeaseYears ?? null,
        modernisation:
          modernisation.points > 0
            ? { points: modernisation.points, reasons: modernisation.reasons }
            : null,
      };
      const breakdown = scoreLead(lead, pricePaid, hpi, signals, scorerConfig);

      // Stamp the full "why this score" payload onto rawPayload so the UI
      // can render it verbatim — no inference, no guesswork.
      let enrichedRaw = sanitisedByRef.get(lead.probateRef) ?? null;
      if (includeRawPayload && enrichedRaw) {
        enrichedRaw = {
          ...enrichedRaw,
          riskFlags: breakdown.riskFlags,
          rationale: breakdown.rationale,
          scoreFactors: breakdown.factors,
          leadingIndicator: breakdown.leadingIndicator,
          scoreBreakdown: {
            acquisition: breakdown.acquisition,
            roi: breakdown.roi,
            marketTrend: breakdown.marketTrend,
            risk: breakdown.risk,
            total: breakdown.total,
            // false at sourcing; the appraisal stage folds in real ROI and
            // flips this true (see combineScore in scorer.ts).
            appraised: breakdown.appraised,
            // The gate's actual input: `total` renormalised onto the points
            // this lead could earn. Stamped so the founder can see WHY a
            // 34/100 lead was kept while another 34/100 lead was not.
            sourcingScore: breakdown.sourcingScore,
            achievablePoints: breakdown.achievablePoints,
          },
        };
      }

      // Opt-in LLM rationale on STRONG leads only. Side-effect-safe: returns
      // null on missing key / call failure, in which case the deterministic
      // `rationale` field above is the surface the UI renders.
      if (
        enrichRationaleLlm &&
        breakdown.verdict === 'STRONG' &&
        enrichedRaw &&
        !pastDeadline('rationaleLlm')
      ) {
        const llmRationale = await enrichRationaleWithLlm(breakdown, {
          address: lead.address,
          postcode: lead.postcode,
          estateValuePence: lead.estateValuePence,
        });
        if (llmRationale) {
          enrichedRaw = { ...enrichedRaw, rationaleLlm: llmRationale };
        }
      }

      // Probate leads: attach the deceased property's REAL last sale from
      // HM Land Registry, matched to this exact address with a confidence
      // score. Best-effort + real-data-only (returns confidence 'none' when
      // it can't pin a sale) so it never blocks or fabricates. HMLR is cached
      // per postcode inside the matcher, so many leads in one area = one call.
      if (
        lead.leadType === 'probate' &&
        enrichedRaw &&
        !pastDeadline('probateSaleMatch')
      ) {
        try {
          const probateMatch = await matchProbateAddressToSale({
            address: lead.address,
            postcode: lead.postcode,
          });
          enrichedRaw = { ...enrichedRaw, probateMatch };
        } catch {
          // Never block a lead on the Land Registry match.
        }
      }

      // Two-track classification. The sanitised payload still carries the
      // source listing's propertyData (summary/type), so block language is
      // visible here; gazette/charge leads classify on value + address alone.
      const pd = (enrichedRaw?.propertyData ?? null) as {
        summary?: string | null;
        propertyType?: string | null;
        listingType?: string | null;
      } | null;
      // The area average is what lets a lead with NO value of its own reach
      // the prime book — which is every probate notice, every receivership
      // and every Companies House charge, since all three hard-code
      // `estateValuePence: null`. Synthetic comparables are passed as null:
      // classifying against a fabricated average is worse than classifying
      // against nothing (same rule the equity proxy applies in scorer.ts).
      const areaAvgPence =
        pricePaid?.avgPrice && !isSyntheticPricePaid(pricePaid)
          ? pricePaid.avgPrice * 100
          : null;

      const track = classifyTrack({
        valuePence: lead.estateValuePence,
        text: `${lead.address} ${pd?.summary ?? ''}`,
        propertyType: pd?.propertyType ?? null,
        postcode: lead.postcode,
        areaAvgPence,
        primeDistricts: founderPrimeDistricts,
      });

      // The thesis, not just the ticket size. classifyTrack says "this is
      // prime stock"; this says whether there is MONEY in it — priced below
      // its street AND carrying the condition that explains why. Stamped
      // onto rawPayload so the dashboard shows the evidence verbatim, and
      // null for volume leads (a cheap flat on an expensive street is a
      // flat). A human still makes the call — this is Steps, not Thoughts.
      const primeOpportunity = primeOpportunityForTrack({
        track,
        postcode: lead.postcode,
        valuePence: lead.estateValuePence,
        areaAvgPence,
        listingType: pd?.listingType ?? null,
        text: `${lead.address} ${pd?.summary ?? ''}`,
        // The property's own certificate — what lets a probate lead (no
        // badge, no listing text) carry real condition evidence.
        epcRating: propertyEpc?.epcRating ?? null,
        epcInspectionDate: propertyEpc?.inspectionDate ?? null,
        primeDistricts: founderPrimeDistricts,
      });
      if (primeOpportunity) {
        enrichedRaw = { ...(enrichedRaw ?? {}), primeOpportunity };
      }

      // Ripe-for-modernisation evidence + the property's own EPC, verbatim
      // for the lead page; and the cornerstone tier marker (£1.5M–£10M
      // inside prime — founder decision 29 Aug: a triage badge, never a
      // floor change).
      if (enrichedRaw) {
        if (modernisation.points > 0) {
          enrichedRaw = { ...enrichedRaw, modernisation };
        }
        if (propertyEpc) {
          enrichedRaw = {
            ...enrichedRaw,
            propertyEpc: {
              rating: propertyEpc.epcRating,
              score: propertyEpc.epcScore,
              inspectionDate: propertyEpc.inspectionDate,
              heatingType: propertyEpc.heatingType,
              floorAreaSqm: propertyEpc.floorAreaSqm,
            },
          };
        }
        if (
          track === 'prime' &&
          isCornerstoneValue(lead.estateValuePence, areaAvgPence)
        ) {
          enrichedRaw = { ...enrichedRaw, cornerstone: true };
        }
      }

      const scoutLead: ScoutLead = {
        runDate,
        source: lead.sourceTrail.split(' → ')[0] ?? 'unknown',
        address: lead.address,
        postcode: lead.postcode,
        leadType: lead.leadType,
        track,
        estimatedEquityPence: lead.estateValuePence,
        contactName: lead.contactName,
        contactPhone: lead.contactPhone,
        contactEmail: lead.contactEmail,
        leadScore: breakdown.total,
        verdict: breakdown.verdict,
        marketTrend: breakdown.marketTrendLabel,
        sourceTrail: lead.sourceTrail,
        rawPayload: enrichedRaw,
        status: 'new',
        evalConfigVersion,
      };

      // sourcingScore rides alongside rather than on ScoutLead: the DB column
      // set is the persisted contract and this is a gate input, not a stored
      // field (it is still visible via rawPayload.scoreBreakdown).
      return {
        scoutLead,
        sourcingScore: breakdown.sourcingScore,
        reservedNotice: reservedNoticeRefs.has(lead.probateRef),
      };
    })
  );

  // Step 5 — Apply the sourcing gate, sort strongest first.
  // Ordering stays on the raw leadScore so the founder's list matches the score
  // shown in the UI; the gate is the only thing that reads sourcingScore.
  //
  // The gate applies to the VOLUME track only. Prime and block leads are
  // scarce and the volume scorer is structurally hostile to them (relative
  // equity bands, 5-bed ROI damping), so they always reach the founder —
  // a human decides on those, not the threshold.
  //
  // Reserved notices (see "The notice door") pass for the same reason: the
  // gate reads a score built from listing signals a notice cannot have, so
  // it would drop the lead we just paid to enrich. At most `noticeReserve`
  // a run, each in a district the founder chose to scan.
  const qualified = scored
    .filter(
      ({ scoutLead, sourcingScore, reservedNotice }) =>
        scoutLead.verdict !== 'INSUFFICIENT_DATA' &&
        (scoutLead.track !== 'volume' ||
          reservedNotice ||
          (sourcingScore >= sourcingThreshold &&
            scoutLead.leadScore >= minScore))
    )
    .map(({ scoutLead }) => scoutLead)
    .sort((a, b) => b.leadScore - a.leadScore);

  const summary = {
    STRONG: 0,
    VIABLE: 0,
    THIN: 0,
    PASS: 0,
    INSUFFICIENT_DATA: 0,
  };

  for (const lead of qualified) {
    summary[lead.verdict]++;
  }

  // Per-source health. Built from the same counts/errors reported above, plus
  // the env, so a source that never threw because it swallowed its own error
  // (HMCTS returns `[]` when its key is missing) is still reported as dark.
  const sourceHealth = buildSourceHealth({
    counts: {
      hmcts: hmctsGrants.length,
      gazette: gazetteGrants.length,
      propertydata: sourcedFromPostcodes.length,
      planning: planningGrants.length,
      hmo: hmoGrants.length,
      dissolved: dissolvedGrants.length,
      chDistress: chDistressLeads.length,
      receivership: receivershipLeads.length,
      planningConsents: planningConsentLeads.length,
      shortLease: shortLeaseGrants.length,
    },
    errors: sourceErrors,
    // `skipSlowSources` disables these three; the short-lease scout is
    // opt-in; the brownfield walk self-skips outside its weekly run day.
    skipped: [
      ...(skipSlowSources ? ['planning', 'hmo', 'dissolved'] : []),
      ...(scanShortLeases ? [] : ['shortLease']),
      ...(planningConsentsResult.skipped ? ['planningConsents'] : []),
    ],
  });

  const healthSummary = summariseSourceHealth(sourceHealth);
  console.info(`[scouting] source health: ${healthSummary.headline}`);

  if (truncatedByDeadline.length > 0) {
    // Loud, but not fatal: the whole point of the deadline is that the run
    // still RETURNS and the caller still persists every lead below.
    console.warn(
      `[scouting] DEADLINE HIT — skipped paid phases: ${truncatedByDeadline.join(', ')}. Leads are kept; some carry less enrichment than usual.`
    );
  }

  return {
    runDate,
    fetched: rawGrants.length,
    enriched: enriched.length,
    scored: scored.length,
    leads: qualified,
    summary,
    gdprStripped: allGdprStripped,
    sources: {
      hmcts: hmctsGrants.length,
      gazette: gazetteGrants.length,
      propertydata: sourcedFromPostcodes.length,
      planning: planningGrants.length,
      hmo: hmoGrants.length,
      dissolved: dissolvedGrants.length,
      chDistress: chDistressLeads.length,
      shortLease: shortLeaseGrants.length,
      staleListings: 0,
      candidatePool: candidates.length,
      afterDedupe: rawGrants.length,
      droppedByCap,
      primeGuaranteed: selection.guaranteedKept,
      tiesKept,
      postcodesScanned: allSeeds.length,
    },
    seedOutcomes,
    sourceErrors,
    sourceHealth,
    truncatedByDeadline,
    noticesReserved: reservedNoticeRefs.size,
    enrichment: enrichmentSummary,
    motivationReads,
  };
}
