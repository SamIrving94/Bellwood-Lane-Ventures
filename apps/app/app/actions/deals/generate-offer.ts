'use server';

import { Say } from '@/lib/say';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { avmPropertyTypeFor } from '@repo/property-data/src/property-type';
import {
  isInsufficientEvidence,
  mergeOfferConfig,
  runAVM,
  saveAvmSnapshot,
} from '@repo/valuation';
import { revalidatePath } from 'next/cache';

const SELLER_TYPE_MAP: Record<string, string> = {
  probate: 'probate',
  chain_break: 'chain_break',
  short_lease: 'short_lease',
  repossession: 'repossession',
  relocation: 'relocation',
  standard: 'standard',
};

/**
 * Founder-triggered offer generation for a deal. This is a manual, one-click
 * version of the daily `pipeline-appraise` cron: it runs the canonical AVM
 * engine, persists the result, and populates the deal's EMV / offer / margin
 * so the founder no longer types those numbers by hand. The founder can still
 * override every figure afterwards via the valuation feedback panel.
 */
export async function generateDealOffer(dealId: string) {
  const { userId } = await requireFounder();

  const deal = await database.deal.findUnique({
    where: { id: dealId },
    select: {
      id: true,
      address: true,
      postcode: true,
      propertyType: true,
      bedrooms: true,
      sellerType: true,
      uprn: true,
    },
  });
  if (!deal) throw new Say('That seller is no longer in the app.');

  // An unknown type still values as terraced, but it is logged on the deal
  // below rather than passing silently (it used to catch every converted
  // lead, whose type column held the seller type).
  const { propertyType: avmPropertyType, assumed: typeAssumed } =
    avmPropertyTypeFor(deal.propertyType);
  const avmSellerType = SELLER_TYPE_MAP[deal.sellerType] ?? 'standard';

  // Founder-tuned offer policy: highest active avm_confidence EvalConfig wins.
  // No active config → built-in defaults (unchanged behaviour).
  const activeConfig = await database.evalConfig.findFirst({
    where: { evalType: 'avm_confidence', activatedAt: { not: null } },
    orderBy: { version: 'desc' },
    select: { version: true, config: true },
  });
  const offerConfig = mergeOfferConfig(activeConfig?.config);
  const evalConfigVersion = activeConfig?.version ?? null;

  const avmInput = {
    postcode: deal.postcode,
    propertyType: avmPropertyType as never,
    address: deal.address,
    uprn: deal.uprn ?? undefined,
    bedrooms: deal.bedrooms ?? undefined,
    sellerType: avmSellerType as never,
    dealId: deal.id,
    offerConfig,
  };
  let avm: Awaited<ReturnType<typeof runAVM>>;
  try {
    avm = await runAVM(avmInput);
  } catch (err) {
    // No sold evidence from any source → no number, no offer. Surface the
    // engine's own sentence (it names every source it tried) rather than a
    // generic failure, so the founder knows this is a data gap, not a bug.
    if (isInsufficientEvidence(err)) {
      throw new Say(`Offer not generated. ${err.message}`);
    }
    throw err;
  }
  // Freeze the appraisal for the monthly Land Registry backtest.
  await saveAvmSnapshot(database, {
    input: avmInput,
    result: avm,
    source: 'deal',
    sourceId: deal.id,
    evalConfigVersion,
  });

  const r = avm.resultJson;

  // Persist the valuation run so the deal page's "Latest Valuation" + feedback
  // panel pick it up (same shape the cron writes).
  await database.avmResult.create({
    data: {
      dealId: deal.id,
      postcode: avm.postcode,
      propertyType: avm.propertyType,
      riskScore: avm.riskScore,
      resultJson: avm.resultJson as never,
      expiresAt: avm.expiresAt,
      evalConfigVersion,
    },
  });

  // Margin here = how far the offer sits below the AVM point estimate, so the
  // founder reads it as "discount to market" (matches the 20-25% offer rule).
  const marginPercent =
    r.avmPointEstimate > 0
      ? ((r.avmPointEstimate - r.finalOffer) / r.avmPointEstimate) * 100
      : null;

  const verdict = r.requiresCeoEscalation
    ? 'THIN'
    : r.confidenceLevel === 'high'
      ? 'STRONG'
      : 'VIABLE';

  // The AVM engine works in POUNDS (HMLR Price Paid is recorded in pounds).
  // Every DB money column is integer PENCE, so convert at this boundary.
  await database.deal.update({
    where: { id: deal.id },
    data: {
      estimatedMarketValuePence: Math.round(r.avmPointEstimate * 100),
      ourOfferPence: Math.round(r.finalOffer * 100),
      marginPercent,
      verdict,
    },
  });

  const offerLabel = r.finalOffer.toLocaleString('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  });

  await database.dealActivity.create({
    data: {
      dealId: deal.id,
      action: 'offer_generated',
      detail: `Founder ran valuation: offer ${offerLabel}, risk ${avm.riskScore}/100${
        r.requiresCeoEscalation ? ' — CEO escalation (offer <60% AVM)' : ''
      }${
        typeAssumed
          ? ` — property type unknown ("${deal.propertyType}"), valued as terraced`
          : ''
      }`,
      userId,
    },
  });

  revalidatePath(`/deals/${deal.id}`);

  return {
    offerPence: Math.round(r.finalOffer * 100),
    estimatedMarketValuePence: Math.round(r.avmPointEstimate * 100),
    marginPercent,
    riskScore: avm.riskScore,
    verdict,
    requiresReview: r.requiresCeoEscalation || r.discountCapped || typeAssumed,
    preRicsFlags: r.preRicsFlags ?? [],
    assumedPropertyType: typeAssumed ? avmPropertyType : null,
  };
}
