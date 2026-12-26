'use server';

import { VALUATION_CONFIG_KEY } from '@/app/actions/valuation-config/constants';
import { screenPropertyCondition } from '@repo/auctions';
import { isFounder } from '@repo/auth/server';
import { type Prisma, database } from '@repo/database';
import { getPropertySnapshot } from '@repo/property-data/src/propertydata';
import { type ScoreFactor, type Verdict, combineScore } from '@repo/scouting';
import {
  type ConditionLevel,
  appraiseDealFromAvm,
  estimateRefurb,
  isInsufficientEvidence,
  mapVisualConditionToLevel,
  mergeOfferConfig,
  mergeValuationConfig,
  runAVM,
  saveAvmSnapshot,
} from '@repo/valuation';
import { revalidatePath } from 'next/cache';

type PropertyType =
  | 'detached'
  | 'semi-detached'
  | 'terraced'
  | 'flat'
  | 'bungalow';

function normalisePropertyType(raw: unknown): PropertyType | undefined {
  if (typeof raw !== 'string') return undefined;
  const lower = raw.toLowerCase();
  if (lower.includes('detached') && lower.includes('semi'))
    return 'semi-detached';
  if (lower.includes('detached')) return 'detached';
  if (lower.includes('terraced') || lower.includes('terrace'))
    return 'terraced';
  if (
    lower.includes('flat') ||
    lower.includes('apartment') ||
    lower.includes('studio')
  )
    return 'flat';
  if (lower.includes('bungalow')) return 'bungalow';
  return undefined;
}

// Resolve the AVM's SellerType from a lead's free-text leadType so the
// risk-adjusted offer reflects the seller situation. Uses substring matching
// (not exact keys) to match the values leads actually carry — listing/source
// categories like "repossessed-properties" or "short-lease-properties", not
// the clean enum. Mirrors the deep-appraisal cron's resolver so the lead AVM,
// the deep appraisal, and the deal offer all classify the same lead alike.
function resolveSellerType(leadType: string | null | undefined): string {
  const t = (leadType ?? '').toLowerCase();
  if (t.includes('probate')) return 'probate';
  if (t.includes('chain')) return 'chain_break';
  if (t.includes('repos')) return 'repossession';
  if (t.includes('lease')) return 'short_lease';
  if (t.includes('reloc')) return 'relocation';
  return 'standard';
}

/**
 * On-demand appraisal for a single lead. Fetches the full property snapshot
 * (sold comps + yields + EPC + tenure + council tax + flood + demand/growth)
 * AND runs the canonical in-house AVM (`runAVM`) to produce a defensible
 * market value, a risk-adjusted offer, a confidence level and comparable
 * count. Both are merged into the lead's rawPayload so the deal sheet can show
 * the buy-vs-share decision without converting the lead to a deal first.
 *
 * Idempotent and cacheable: skips the credit-spending snapshot refetch if it
 * ran in the last 7 days, but always (re)runs the AVM, which is cheap once the
 * snapshot's HMLR comps are warm.
 */
export async function enrichLeadById(leadId: string): Promise<
  | {
      ok: true;
      /** False: no sale to stand on, so no figure was given. */
      figure: boolean;
    }
  | { ok: false; error: string }
> {
  if (!(await isFounder())) {
    return { ok: false, error: 'Only a founder can do this.' };
  }

  const lead = await database.scoutLead.findUnique({ where: { id: leadId } });
  if (!lead) return { ok: false, error: 'That home is no longer on Scout.' };

  const raw = (lead.rawPayload ?? {}) as Record<string, unknown>;
  const pd = raw.propertyData as Record<string, unknown> | undefined;

  // AVM accepts detached | semi-detached | terraced | flat. Default a missing
  // type to terraced (the modal UK stock) rather than skipping valuation —
  // distressed sourced leads frequently have no type, and a typeless lead
  // should still get a usable number, matching generate-offer's behaviour.
  const normalised = normalisePropertyType(pd?.propertyType);
  const avmPropertyType =
    normalised === 'bungalow' ? 'detached' : (normalised ?? 'terraced');
  const bedrooms =
    typeof pd?.bedrooms === 'number' ? (pd.bedrooms as number) : undefined;
  const avmSellerType = resolveSellerType(lead.leadType);

  // ── Snapshot (facts/lens/comps). Skip the refetch if recent. ───────────
  const existing = raw.snapshot as { fetchedAt?: string } | undefined;
  const snapshotFresh =
    existing?.fetchedAt &&
    Date.now() - new Date(existing.fetchedAt).getTime() <
      7 * 24 * 60 * 60 * 1000;

  const snapshot = snapshotFresh
    ? (raw.snapshot as unknown)
    : await getPropertySnapshot({
        postcode: lead.postcode,
        address: lead.address,
        propertyType: normalised,
        bedrooms,
      });

  // ── Strong AVM: market value + risk-adjusted offer + confidence. ───────
  // Founder-tuned offer policy (highest active avm_confidence EvalConfig).
  const activeConfig = await database.evalConfig.findFirst({
    where: { evalType: 'avm_confidence', activatedAt: { not: null } },
    orderBy: { version: 'desc' },
    select: { version: true, config: true },
  });
  const offerConfig = mergeOfferConfig(activeConfig?.config);
  const offerConfigVersion = activeConfig?.version ?? null;

  let avmFull: Record<string, unknown> | null = null;
  // True only when THIS call produced the reading — the failure path below
  // reuses the previous avmFull, and stale readings must not re-emit telemetry.
  let avmRanFresh = false;
  // Something broke on the way: the old figure stands, and we must say so.
  let broke = false;
  try {
    // Prefer a precise (house-numbered) address when the listing gave one —
    // it lets the AVM match the exact EPC floor-area record for this house.
    const preciseAddress =
      typeof pd?.preciseAddress === 'string'
        ? (pd.preciseAddress as string)
        : null;
    const avmInput = {
      postcode: lead.postcode,
      propertyType: avmPropertyType as never,
      address: preciseAddress ?? lead.address,
      uprn: lead.uprn ?? undefined,
      bedrooms,
      sellerType: avmSellerType as never,
      offerConfig,
    };
    const avm = await runAVM(avmInput);
    // Freeze the appraisal for the monthly Land Registry backtest.
    await saveAvmSnapshot(database, {
      input: avmInput,
      result: avm,
      source: 'scout_lead',
      sourceId: lead.id,
      evalConfigVersion: offerConfigVersion,
    });
    const r = avm.resultJson;
    const point = r.avmPointEstimate;
    // Discount-to-market of OUR offer = how far below market we'd buy.
    const offerDiscountPct =
      point > 0 ? ((point - r.finalOffer) / point) * 100 : null;
    avmFull = {
      pointEstimatePence: Math.round(point * 100),
      lowPence: r.avmLow != null ? Math.round(r.avmLow * 100) : null,
      highPence: r.avmHigh != null ? Math.round(r.avmHigh * 100) : null,
      finalOfferPence: Math.round(r.finalOffer * 100),
      offerDiscountPct,
      confidenceLevel: r.confidenceLevel ?? null,
      comparableCount: r.comparableCount ?? null,
      comparables: r.comparables ?? [],
      // Which comp source produced the number — shown on the lead page so a
      // sector-level or thin valuation is never mistaken for a street one.
      avmSources: r.avmSources ?? null,
      // The home's own last sale, when it was blended into the figure
      // (13 Dec 2026). Shown on the lead page beside the source trail.
      ownSaleBlend: r.ownSaleBlend ?? null,
      // The honest range: 8 in 10 homes like this sold within ±X%.
      // Founders only (the lead page); never shown to a seller.
      typicalRange: r.typicalRange ?? null,
      noValuationReason: null,
      requiresReview: Boolean(r.requiresCeoEscalation || r.discountCapped),
      // Listing body language + nearby distress — display context for the
      // lead page. Null = PropertyData was unreachable at appraisal time.
      marketSignals: r.marketSignals ?? null,
      // Uncertainty throttle (Zillow lesson): wide interval ⇒ a person
      // re-checks the comps before any offer. Never blocks or re-scores.
      intervalWidthRatio: r.intervalWidthRatio ?? null,
      uncertaintyMaxWidthRatio: r.uncertaintyMaxWidthRatio,
      secondCheckRequired: Boolean(r.secondCheckRequired),
      // Why — the interval, or evidence that disagrees with itself.
      secondCheckReasons: r.secondCheckReasons ?? [],
      riskScore: avm.riskScore,
      assumedPropertyType: normalised ? null : avmPropertyType, // flag a guess
      floorAreaSqm: r.floorAreaSqm ?? null,
      floorAreaSource: r.floorAreaSource ?? null,
      resolvedAddress: r.resolvedAddress ?? null,
      // Size pillar — sqft is the unit the founder reads; £/sqft of this
      // house at the AVM, plus what nearby sold comps fetched per sqft.
      floorAreaSqft: r.floorAreaSqft ?? null,
      pricePerSqft: r.pricePerSqft ?? null,
      sqftEvidence: r.sqftEvidence
        ? {
            ...r.sqftEvidence,
            sqftEstimatePence:
              r.sqftEvidence.sqftEstimate != null
                ? Math.round(r.sqftEvidence.sqftEstimate * 100)
                : null,
          }
        : null,
      // Flag likely HMO/multi-let (5+ beds) — a house AVM under-values these.
      hmoLikely: (bedrooms ?? 0) >= 5,
      fetchedAt: new Date().toISOString(),
    };
    avmRanFresh = true;
  } catch (err) {
    if (isInsufficientEvidence(err)) {
      // No sold evidence from any source. Record THAT rather than keeping a
      // previous number: the previous number on a zero-comp lead is the
      // placeholder valuation this state exists to replace.
      avmFull = {
        pointEstimatePence: null,
        lowPence: null,
        highPence: null,
        finalOfferPence: null,
        offerDiscountPct: null,
        confidenceLevel: null,
        comparableCount: 0,
        comparables: [],
        avmSources: null,
        noValuationReason: err.reason,
        noValuationDetail: err.message,
        noValuationTried: err.tried,
        requiresReview: true,
        riskScore: null,
        assumedPropertyType: normalised ? null : avmPropertyType,
        hmoLikely: (bedrooms ?? 0) >= 5,
        fetchedAt: new Date().toISOString(),
      };
      avmRanFresh = false;
    } else {
      // Any other AVM failure must not block snapshot enrichment — leave
      // avmFull as it was.
      console.warn('[enrich] valuation failed', leadId, err);
      broke = true;
      avmFull = (raw.avmFull as Record<string, unknown> | undefined) ?? null;
    }
  }

  // ── Vision: infer condition from the listing photo(s). ────────────────
  // Reuses the auction-lot vision screener (screenPropertyCondition) so the
  // deal-model's condition is pre-filled from the actual photos instead of a
  // guess — the founder can still override it. Graceful: returns null on no
  // photo / no ANTHROPIC_API_KEY / any error, leaving condition manual.
  if (avmFull) {
    const photoUrls = [
      typeof pd?.imageUrl === 'string' ? (pd.imageUrl as string) : null,
    ].filter((u): u is string => !!u);
    if (photoUrls.length > 0) {
      const assessment = await screenPropertyCondition({
        ref: leadId,
        address: lead.address,
        photoUrls,
      });
      if (assessment) {
        avmFull.inferredCondition = mapVisualConditionToLevel(
          assessment.condition
        );
        avmFull.conditionVisual = assessment.condition;
        avmFull.conditionFlags = assessment.flags;
        avmFull.conditionRationale = assessment.rationale;
        avmFull.conditionConfidence = assessment.confidence;
      }
    }

    // Transparent refurb estimate from the photo read (condition + flags) and
    // EPC floor area. Always computed — even with no photo it gives an
    // area-based number, far better than a flat "% of value" guess. The panel
    // pre-fills its refurb input with this and shows the line-by-line breakdown.
    const valuationRow = await database.setting.findUnique({
      where: { key: VALUATION_CONFIG_KEY },
    });
    const valuationConfig = mergeValuationConfig(valuationRow?.value ?? null);
    const refurb = estimateRefurb(
      {
        condition: (avmFull.conditionVisual as string | undefined) ?? null,
        flags: (avmFull.conditionFlags as string[] | undefined) ?? null,
        floorAreaSqm:
          (avmFull.floorAreaSqm as number | null | undefined) ?? null,
      },
      {
        perSqm: valuationConfig.refurbPerSqm,
        flagCost: valuationConfig.refurbFlagCosts,
        defaultFloorAreaSqm: valuationConfig.defaultFloorAreaSqm,
      }
    );
    avmFull.refurbEstimatePence = refurb.totalPence;
    avmFull.refurbLines = refurb.lines;
    avmFull.refurbBasis = refurb.basis;
    avmFull.refurbAssumedFloorArea = refurb.assumedFloorArea;
  }

  // ── Stage-2 scoring: fold the appraisal's ROI into the lead score ──
  // Mirrors the lead-appraise cron: replace the sourcing score's provisional
  // ROI proxy with the real BMV discount (asking vs AVM) + deal-model cash ROI.
  // Best-effort; factor labels carry the inputs so every point is traceable.
  const scoreUpdate: { leadScore?: number; verdict?: Verdict } = {};
  // A no-valuation state has no number to score against: the sourcing score
  // stands and the ROI pillar stays provisional.
  if (avmFull && typeof avmFull.pointEstimatePence === 'number') {
    try {
      const askingPence =
        typeof pd?.pricePence === 'number' ? (pd.pricePence as number) : null;
      const avmPoint = avmFull.pointEstimatePence as number;
      const bmvDiscountPct =
        askingPence && avmPoint > 0
          ? ((avmPoint - askingPence) / avmPoint) * 100
          : null;
      const deal = appraiseDealFromAvm({
        avmPointEstimatePence: avmPoint,
        conditionLevel:
          (avmFull.inferredCondition as ConditionLevel | null) ?? undefined,
        refurbPence: (avmFull.refurbEstimatePence as number) ?? 0,
        offerPence: (avmFull.finalOfferPence as number) ?? undefined,
      });
      const cashRoiPct = deal.appraisal ? deal.appraisal.cash.roi * 100 : null;

      const baseFactors = (raw.scoreFactors as ScoreFactor[] | undefined) ?? [];
      if (baseFactors.length > 0) {
        const combined = combineScore(
          baseFactors,
          {
            bmvDiscountPct,
            cashRoiPct,
            avmConfidence:
              (avmFull.confidenceLevel as 'high' | 'medium' | 'low' | null) ??
              null,
            comparableCount: (avmFull.comparableCount as number | null) ?? null,
            // 5+ beds ⇒ likely HMO/multi-let: a house AVM can't value it.
            // Prime-track exception mirrors /cron/lead-appraise: big prime
            // houses are the point of that track. Blocks stay unreliable —
            // a house AVM cannot value a multi-unit freehold.
            avmUnreliable:
              lead.track === 'block' ||
              (lead.track !== 'prime' && (bedrooms ?? 0) >= 5),
          },
          {
            hasCriticalData: true,
            marketTrendLabel: lead.marketTrend ?? 'unknown',
            riskFlags: (raw.riskFlags as string[] | undefined) ?? [],
          }
        );
        raw.scoreFactors = combined.factors;
        raw.rationale = combined.rationale;
        raw.leadingIndicator = combined.leadingIndicator;
        raw.scoreBreakdown = {
          acquisition: combined.acquisition,
          roi: combined.roi,
          marketTrend: combined.marketTrend,
          risk: combined.risk,
          total: combined.total,
          appraised: true,
        };
        scoreUpdate.leadScore = combined.total;
        scoreUpdate.verdict = combined.verdict;
      }
    } catch (err) {
      console.warn('[enrich] stage-2 scoring failed', leadId, err);
    }
  }

  const updatedRaw = {
    ...raw,
    snapshot,
    avmFull,
  };

  await database.scoutLead.update({
    where: { id: leadId },
    data: { ...scoreUpdate, rawPayload: updatedRaw as Prisma.InputJsonValue },
  });

  // Trendable uncertainty telemetry — mirrors the lead-appraise cron so the
  // weekly-patterns confidence check sees manual appraisals too. Best-effort.
  if (avmFull && avmRanFresh) {
    await database.agentEvent
      .create({
        data: {
          agent: 'appraiser',
          eventType: 'avm_uncertainty',
          summary: `AVM interval ${
            typeof avmFull.intervalWidthRatio === 'number'
              ? `${(avmFull.intervalWidthRatio * 100).toFixed(1)}% of estimate`
              : 'unmeasurable'
          } (${avmFull.comparableCount ?? '?'} comps)${avmFull.secondCheckRequired ? ' — second check required' : ''}`,
          count: 1,
          payload: {
            source: 'manual-appraise',
            leadId,
            postcode: lead.postcode,
            intervalWidthRatio:
              (avmFull.intervalWidthRatio as number | null) ?? null,
            comparableCount: (avmFull.comparableCount as number | null) ?? null,
            confidenceLevel: (avmFull.confidenceLevel as string | null) ?? null,
            secondCheckRequired: Boolean(avmFull.secondCheckRequired),
          },
        },
      })
      .catch(() => undefined);
  }

  revalidatePath(`/leads/${leadId}`);
  revalidatePath('/leads');
  return broke
    ? {
        ok: false,
        error:
          'We could not get the sold prices just now, so the figure has not changed. Try again in a few minutes.',
      }
    : { ok: true, figure: avmRanFresh };
}
