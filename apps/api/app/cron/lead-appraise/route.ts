import { env } from '@/env';
import { screenPropertyCondition } from '@repo/auctions';
import { type Prisma, database } from '@repo/database';
import { canonicalPropertyType } from '@repo/property-data/src/property-type';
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
import { NextResponse } from 'next/server';
import { recordCronHeartbeat } from '../_lib/heartbeat';
import { resolveLeadUprns } from '../_lib/uprn';

// Auto-appraise cron — runs the in-house AVM + photo-condition vision on the
// strongest un-appraised leads so the numbers are ready on the Leads page
// without the founder clicking "Appraise" on each one. Bounded per run so it
// stays well inside the function budget and PropertyData/Claude spend stays
// predictable. Runs after the scouting cron (which lands new leads at 7am).
export const maxDuration = 800;

// How many leads to appraise per run. Each is ~1 AVM + 1 snapshot (~22 PD
// credits) + 1 vision call, so this bounds both time and spend.
const MAX_APPRAISALS_PER_RUN = 8;

// A lead the AVM declined to value (no sold evidence from any source) waits
// this long before the cron tries again — new Land Registry rows land
// monthly, so daily retries only spend credits on the same answer.
const NO_VALUATION_RETRY_MS = 7 * 24 * 60 * 60 * 1000;

// Mirror the manual appraise action's seller-type resolver so the cron AVM and
// the button AVM classify the same lead identically.
function resolveSellerType(leadType: string | null | undefined): string {
  const t = (leadType ?? '').toLowerCase();
  if (t.includes('probate')) return 'probate';
  if (t.includes('chain')) return 'chain_break';
  if (t.includes('repos')) return 'repossession';
  if (t.includes('lease')) return 'short_lease';
  if (t.includes('reloc')) return 'relocation';
  return 'standard';
}

export const POST = async (request: Request) => {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // One stable property ID per lead (EPC + PropertyData, strict match), done
  // BEFORE appraising: the AVM takes its floor area from the UPRN's own EPC
  // certificate (Oct 2026), so a lead valued first and identified later
  // never got that. Its own try: an identity lookup must never fail the
  // appraisal run.
  let uprns = { checked: 0, resolved: 0, listingLookups: 0 };
  try {
    uprns = await resolveLeadUprns();
  } catch (err) {
    console.warn('[cron/lead-appraise] UPRN resolution failed', err);
  }

  // Candidate pool: worth-pursuing leads that are still live. Shortlisted and
  // watching leads (founder triage) stay in the pool — a shortlisted lead
  // needs its appraisal MORE, not less. Passed/converted drop out. We pull a
  // generous batch ordered by score and filter in code to those not yet
  // appraised (avmFull absent), since Prisma can't easily query JSON-key
  // absence.
  //
  // Prime/block leads are fetched SEPARATELY and put at the FRONT of the
  // queue. Two reasons, both learned the hard way: (1) the volume scorer is
  // structurally hostile to them, so a single score-ordered window let a
  // backlog of STRONG volume leads push every prime lead outside the take
  // and it never got appraised at all; (2) prime stock is scarce and founder
  // decisions on it are time-sensitive — its numbers must be ready the same
  // day it is sourced, not whenever the volume queue drains.
  const [primeCandidates, volumeCandidates] = await Promise.all([
    database.scoutLead.findMany({
      where: {
        status: { in: ['new', 'shortlisted', 'watching'] },
        track: { in: ['prime', 'block'] },
      },
      orderBy: { leadScore: 'desc' },
      take: 30,
    }),
    database.scoutLead.findMany({
      where: {
        status: { in: ['new', 'shortlisted', 'watching'] },
        track: 'volume',
        // Volume leads must have earned STRONG/VIABLE; prime and block are
        // appraised regardless — verdict is not a meaningful gate on those
        // tracks (see above).
        verdict: { in: ['STRONG', 'VIABLE'] },
      },
      orderBy: { leadScore: 'desc' },
      take: 60,
    }),
  ]);
  const candidates = [...primeCandidates, ...volumeCandidates];

  const pending = candidates.filter((lead) => {
    const raw = (lead.rawPayload ?? {}) as Record<string, unknown>;
    const avm = raw.avmFull as
      | {
          pointEstimatePence?: unknown;
          noValuationReason?: unknown;
          fetchedAt?: unknown;
        }
      | undefined;
    if (typeof avm?.pointEstimatePence === 'number') return false;
    // A lead the AVM declined to value (no sold evidence anywhere) is not
    // re-tried every run — that would burn PropertyData credits on the same
    // answer. Retry after a week, when new Land Registry rows may exist.
    if (typeof avm?.noValuationReason === 'string') {
      const at =
        typeof avm.fetchedAt === 'string'
          ? Date.parse(avm.fetchedAt)
          : Number.NaN;
      if (Number.isFinite(at) && Date.now() - at < NO_VALUATION_RETRY_MS) {
        return false;
      }
    }
    return true;
  });

  // Founder-tuned offer policy (highest active avm_confidence EvalConfig).
  const activeConfig = await database.evalConfig.findFirst({
    where: { evalType: 'avm_confidence', activatedAt: { not: null } },
    orderBy: { version: 'desc' },
    select: { version: true, config: true },
  });
  const offerConfig = mergeOfferConfig(activeConfig?.config);
  const offerConfigVersion = activeConfig?.version ?? null;

  // Founder-tuned valuation levers (refurb £/m² + defect costs).
  const valuationRow = await database.setting.findUnique({
    where: { key: 'valuation.config' },
  });
  const valuationConfig = mergeValuationConfig(valuationRow?.value ?? null);

  let appraised = 0;
  let declined = 0;
  const errors: string[] = [];

  for (const lead of pending) {
    if (appraised >= MAX_APPRAISALS_PER_RUN) break;
    const raw = (lead.rawPayload ?? {}) as Record<string, unknown>;
    const pd = raw.propertyData as Record<string, unknown> | undefined;

    try {
      const normalised = canonicalPropertyType(
        typeof pd?.propertyType === 'string' ? pd.propertyType : null
      );
      const avmPropertyType =
        normalised === 'bungalow' ? 'detached' : (normalised ?? 'terraced');
      const bedrooms =
        typeof pd?.bedrooms === 'number' ? (pd.bedrooms as number) : undefined;

      // Snapshot (skip refetch if recent — same 7-day rule as the manual path).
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
            propertyType: normalised ?? undefined,
            bedrooms,
          });

      // Prefer a precise (house-numbered) address when the listing gave one —
      // it lets the AVM match the exact EPC floor-area record for this house.
      const preciseAddress =
        typeof pd?.preciseAddress === 'string'
          ? (pd.preciseAddress as string)
          : null;
      // A Rightmove listing PropertyData resolved to its home carries the
      // house number the display address lacks (see _lib/uprn.ts).
      const listingLookup = pd?.listingLookup as
        | { resolved?: boolean; address?: string }
        | undefined;
      const avmInput = {
        postcode: lead.postcode,
        propertyType: avmPropertyType as never,
        address:
          preciseAddress ??
          (listingLookup?.resolved ? listingLookup.address : undefined) ??
          lead.address,
        uprn: lead.uprn ?? undefined,
        bedrooms,
        sellerType: resolveSellerType(lead.leadType) as never,
        offerConfig,
      };
      let avm: Awaited<ReturnType<typeof runAVM>>;
      try {
        avm = await runAVM(avmInput);
      } catch (err) {
        if (!isInsufficientEvidence(err)) throw err;
        // No sold evidence from any source. Record the refusal so the lead
        // page says "no valuation" instead of showing a placeholder number,
        // and so this run's filter above stops re-trying it daily.
        await database.scoutLead.update({
          where: { id: lead.id },
          data: {
            rawPayload: {
              ...raw,
              snapshot,
              avmFull: {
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
              },
            } as Prisma.InputJsonValue,
          },
        });
        declined++;
        continue;
      }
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
      const offerDiscountPct =
        point > 0 ? ((point - r.finalOffer) / point) * 100 : null;

      const avmFull: Record<string, unknown> = {
        pointEstimatePence: Math.round(point * 100),
        lowPence: r.avmLow != null ? Math.round(r.avmLow * 100) : null,
        highPence: r.avmHigh != null ? Math.round(r.avmHigh * 100) : null,
        finalOfferPence: Math.round(r.finalOffer * 100),
        offerDiscountPct,
        confidenceLevel: r.confidenceLevel ?? null,
        comparableCount: r.comparableCount ?? null,
        comparables: r.comparables ?? [],
        // Which comp source produced the number — shown on the lead page so
        // a sector-level or thin valuation is never mistaken for a street one.
        avmSources: r.avmSources ?? null,
        // The home's own last sale, when it was blended into the figure
        // (13 Dec 2026). Shown on the lead page beside the source trail.
        ownSaleBlend: r.ownSaleBlend ?? null,
        // The honest range: 8 in 10 homes like this sold within ±X%.
        // Founders only (the lead page); never shown to a seller.
        typicalRange: r.typicalRange ?? null,
        noValuationReason: null,
        requiresReview: Boolean(r.requiresCeoEscalation || r.discountCapped),
        // Size economics: implied £/m², area £/sqft benchmark, and whether
        // the size anchor joined the triangulation.
        pricePerSqm: r.pricePerSqm ?? null,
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
        assumedPropertyType: normalised ? null : avmPropertyType,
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
        // Flag likely HMO/multi-let (5+ beds) so the UI can caveat the AVM and
        // scoring can withhold ROI credit — a house AVM under-values these.
        hmoLikely: (bedrooms ?? 0) >= 5,
        fetchedAt: new Date().toISOString(),
      };

      // Photo-condition vision (reuses the auction screener). Graceful: leaves
      // condition manual on no photo / no key / error.
      const photoUrls = [
        typeof pd?.imageUrl === 'string' ? (pd.imageUrl as string) : null,
      ].filter((u): u is string => !!u);
      if (photoUrls.length > 0) {
        const assessment = await screenPropertyCondition({
          ref: lead.id,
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

      // Transparent refurb estimate from the photo read + EPC floor area.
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

      // ── Stage-2 scoring: fold the appraisal's ROI into the lead score ──
      // The scout pipeline set the sourcing score (acquisition + market + risk)
      // with a provisional ROI proxy. Now that we have an AVM we replace that
      // with the REAL ROI pillar: BMV discount (asking vs AVM) + deal-model cash
      // ROI. Factor labels carry the underlying inputs so the founder can trace
      // every point (transparency). Best-effort: a failure leaves the sourcing
      // score untouched.
      const scoreUpdate: { leadScore?: number; verdict?: Verdict } = {};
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
        const cashRoiPct = deal.appraisal
          ? deal.appraisal.cash.roi * 100
          : null;

        const baseFactors =
          (raw.scoreFactors as ScoreFactor[] | undefined) ?? [];
        if (baseFactors.length > 0) {
          const combined = combineScore(
            baseFactors,
            {
              bmvDiscountPct,
              cashRoiPct,
              avmConfidence:
                (avmFull.confidenceLevel as 'high' | 'medium' | 'low' | null) ??
                null,
              comparableCount:
                (avmFull.comparableCount as number | null) ?? null,
              // 5+ beds ⇒ likely HMO/multi-let: a house AVM can't value it.
              // Except on the prime track — a 6-bed prime house is exactly
              // what that track exists for, and damping its ROI to zero
              // buried every prime lead. Blocks stay unreliable regardless:
              // a house AVM genuinely cannot value a multi-unit freehold.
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
        console.warn(
          '[cron/lead-appraise] stage-2 scoring failed',
          lead.id,
          err
        );
      }

      await database.scoutLead.update({
        where: { id: lead.id },
        data: {
          ...scoreUpdate,
          rawPayload: { ...raw, snapshot, avmFull } as Prisma.InputJsonValue,
        },
      });
      appraised++;

      // Trendable uncertainty telemetry — one event per appraisal so the
      // weekly-patterns cron can watch portfolio interval widths (the Zillow
      // failure mode). Best-effort: telemetry must never fail the appraisal.
      await database.agentEvent
        .create({
          data: {
            agent: 'appraiser',
            eventType: 'avm_uncertainty',
            summary: `AVM interval ${
              r.intervalWidthRatio !== null
                ? `${(r.intervalWidthRatio * 100).toFixed(1)}% of estimate`
                : 'unmeasurable'
            } (${r.comparableCount} comps)${r.secondCheckRequired ? ' — second check required' : ''}`,
            count: 1,
            payload: {
              source: 'lead-appraise',
              leadId: lead.id,
              postcode: lead.postcode,
              intervalWidthRatio: r.intervalWidthRatio,
              comparableCount: r.comparableCount,
              confidenceLevel: r.confidenceLevel,
              secondCheckRequired: r.secondCheckRequired,
            },
          },
        })
        .catch(() => undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${lead.id}: ${msg.slice(0, 120)}`);
      console.warn('[cron/lead-appraise] failed for', lead.id, err);
    }
  }

  await recordCronHeartbeat('lead-appraise', {
    note: `appraised ${appraised}/${pending.length}${declined ? `, ${declined} declined (no evidence)` : ''}; UPRN ${uprns.resolved}/${uprns.checked}, listing lookups ${uprns.listingLookups}`,
  });

  return NextResponse.json({
    success: true,
    candidates: candidates.length,
    pending: pending.length,
    appraised,
    declined,
    uprns,
    errors,
  });
};

// Vercel cron sends GET by default.
export const GET = POST;
