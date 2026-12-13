import { auth } from '@repo/auth/server';
import { getBookingLink } from '@repo/calendly';
import { getBookingSettings } from '@repo/calendly/settings';
import { database } from '@repo/database';
import { addressKey } from '@repo/property-data/src/uprn';
import { mergeValuationConfig } from '@repo/valuation';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { FeedbackPanel } from '../../components/feedback-panel';
import {
  BookingLinkButton,
  NoBookingPage,
} from '../../components/booking-link-button';
import { Header } from '../../components/header';
import { TriageButtons } from '../../components/triage-buttons';
import { ConnectionsPanel } from './connections-panel';
import { ConvertButton } from './convert-button';
import { DealModelPanel } from './deal-model-panel';
import { EnrichLeadButton } from './enrich-button';
import { NoticePanel } from './notice-panel';
import { PinHomePanel } from './pin-home-panel';
import { PropertyImage } from './property-image';

export const metadata: Metadata = {
  title: 'Lead Detail — Kept',
};

function formatGBP(pence: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  }).format(pence / 100);
}

const verdictColors: Record<string, string> = {
  STRONG: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  VIABLE: 'bg-blue-100 text-blue-800 border-blue-200',
  THIN: 'bg-amber-100 text-amber-800 border-amber-200',
  PASS: 'bg-red-100 text-red-800 border-red-200',
  INSUFFICIENT_DATA: 'bg-gray-100 text-gray-700 border-gray-200',
};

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

const LeadDetailPage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const { id } = await params;

  const [lead, existingFeedback, valuationRow, bookingSettings] =
    await Promise.all([
      database.scoutLead.findUnique({ where: { id } }),
      database.founderFeedback.findFirst({
        where: { targetType: 'scout_lead', targetId: id },
        orderBy: { createdAt: 'desc' },
      }),
      database.setting.findUnique({ where: { key: 'valuation.config' } }),
      getBookingSettings(),
    ]);

  if (!lead) notFound();

  const bookingLink = getBookingLink(lead.id, bookingSettings?.url);

  // Founder-tuned valuation levers (condition discounts + target ROI feed the
  // live deal panel below; refurb levers are applied server-side at appraisal).
  const valuationConfig = mergeValuationConfig(valuationRow?.value ?? null);

  // Unpack rich data from rawPayload
  const raw = (lead.rawPayload ?? {}) as Record<string, unknown>;
  // Pre-appraisal floor-area reads (see the Floor area fact for the order).
  const listingSqft =
    typeof (raw.propertyData as Record<string, unknown> | undefined)
      ?.listingSqft === 'number'
      ? ((raw.propertyData as Record<string, unknown>).listingSqft as number)
      : null;
  const propertyEpcFloorAreaSqm =
    typeof (raw.propertyEpc as Record<string, unknown> | undefined)
      ?.floorAreaSqm === 'number'
      ? ((raw.propertyEpc as Record<string, unknown>).floorAreaSqm as number)
      : null;
  const pd = raw.propertyData as Record<string, unknown> | undefined;
  const planning = raw.planning as Record<string, unknown> | undefined;
  const hmo = raw.hmo as Record<string, unknown> | undefined;
  const lease = raw.leaseSignal as Record<string, unknown> | undefined;
  // What a Gazette probate notice itself says (gazette-notice.ts).
  const gazetteNotice =
    raw.gazette && typeof raw.gazette === 'object'
      ? (raw.gazette as Record<string, unknown>)
      : null;
  const riskFlags = (raw.riskFlags as string[] | undefined) ?? [];
  const scoreBreakdown = raw.scoreBreakdown as
    | (Record<string, number> & { appraised?: boolean })
    | undefined;
  const rationale = (raw.rationale as string | undefined) ?? null;
  // The prime thesis: priced under its street + the condition that explains
  // why. Stamped by the pipeline for prime/block leads only (track.ts).
  const primeOpportunity = raw.primeOpportunity as
    | {
        discountToArea: number | null;
        isRefurbCandidate: boolean;
        isOpportunity: boolean;
        reasons: string[];
      }
    | undefined;
  // What the listing text itself said about the seller (LLM read, closed
  // vocabulary — see @repo/scouting motivation-llm.ts). Quote shown verbatim.
  const motivationRead = raw.motivationRead as
    | {
        level: 'strong' | 'some' | 'none';
        signals: string[];
        leadType: string | null;
        evidence: string;
      }
    | undefined;
  const motivationShown =
    motivationRead && motivationRead.level !== 'none' ? motivationRead : null;
  type ScoreFactor = {
    label: string;
    points: number;
    dimension: string;
    tone?: 'positive' | 'negative' | 'neutral';
    provisional?: boolean;
  };
  // The single biggest driver — shown as the headline "why" (transparency).
  const leadingIndicator = raw.leadingIndicator as
    | ScoreFactor
    | null
    | undefined;
  const scoreFactors = (raw.scoreFactors as ScoreFactor[] | undefined) ?? [];
  const positiveFactors = scoreFactors
    .filter((f) => f.points > 0)
    .sort((a, b) => b.points - a.points);
  const negativeFactors = scoreFactors
    .filter((f) => f.points < 0)
    .sort((a, b) => a.points - b.points);
  const neutralFactors = scoreFactors.filter(
    (f) => f.points === 0 && f.tone === 'neutral'
  );
  const DIMENSION_LABELS: Record<string, string> = {
    acquisition: 'Acquisition likelihood',
    roi: 'ROI / deal quality',
    marketTrend: 'Market',
    risk: 'Risk',
  };

  const isPropertyData = lead.source.startsWith('propertydata_');
  const isPlanning = lead.source.startsWith('planning_');
  const isHmo = lead.source.startsWith('hmo_');
  const isShortLease = lead.source.startsWith('short_lease');
  const leaseRemainingYears =
    (lease?.remainingLeaseYears as number | undefined) ?? null;

  const imageUrl = (pd?.imageUrl as string | undefined) ?? null;
  const summary = (pd?.summary as string | undefined) ?? null;
  const pricePence = (pd?.pricePence as number | undefined) ?? null;
  const originalPricePence =
    (pd?.originalPricePence as number | undefined) ?? null;
  const discountPercent = (pd?.discountPercent as number | undefined) ?? null;
  const bedrooms = (pd?.bedrooms as number | undefined) ?? null;
  const propertyType = (pd?.propertyType as string | undefined) ?? null;
  const daysOnMarket = (pd?.daysOnMarket as number | undefined) ?? null;
  const daysSincePriceChange =
    (pd?.daysSincePriceChange as number | undefined) ?? null;
  // Best available house-level address. The listing's preciseAddress wins;
  // otherwise the EPC floor-area match (resolvedAddress) carries the house
  // number the AVM locked the size to. Falls back to the street-only address.
  const preciseAddress =
    (pd?.preciseAddress as string | undefined) ??
    (raw.avmFull as { resolvedAddress?: string | null } | undefined)
      ?.resolvedAddress ??
    null;
  const listingType = (pd?.listingType as string | undefined) ?? null;
  const listingUrl = (pd?.listingUrl as string | undefined) ?? null;
  // "Which home is this?" — a shortlisted lead with no UPRN after the matcher
  // ran, or whose listing gives no house number at all. A person picks it
  // from the postcode's list (see pin-home-panel.tsx).
  const needsPin =
    lead.status === 'shortlisted' &&
    !lead.uprn &&
    (lead.uprnReason !== null ||
      !addressKey((pd?.preciseAddress as string | undefined) ?? lead.address)
        .designator);
  const pinFacts =
    [
      bedrooms ? `${bedrooms} bed` : null,
      propertyType,
      pricePence ? formatGBP(pricePence) : null,
    ]
      .filter(Boolean)
      .join(' · ') || null;

  const planningProposal = (planning?.proposal as string | undefined) ?? null;
  const planningAuthority = (planning?.authority as string | undefined) ?? null;
  const planningStatus = (planning?.status as string | undefined) ?? null;
  const planningDecision = (planning?.decision as string | undefined) ?? null;
  const planningRating =
    (planning?.decisionRating as string | undefined) ?? null;
  const planningReceivedAt =
    (planning?.receivedAt as string | undefined) ?? null;
  const planningDecidedAt = (planning?.decidedAt as string | undefined) ?? null;
  const planningUrl = (planning?.url as string | undefined) ?? null;
  const planningReference = (planning?.reference as string | undefined) ?? null;

  const hmoCouncil = (hmo?.council as string | undefined) ?? null;
  const hmoLicenceType = (hmo?.licenceType as string | undefined) ?? null;
  const hmoLicenceExpiry = (hmo?.licenceExpiry as string | undefined) ?? null;
  const hmoLicenceExpiringSoon =
    (hmo?.licenceExpiringSoon as boolean | undefined) ?? false;

  // PropertyData listing URLs are outbound REDIRECTS
  // (propertydata.co.uk/outbound/<portal>/<id>) — linking straight to them dumps
  // the user on PropertyData, not the portal (bad UX). Resolve to the real
  // portal URL so "View on Zoopla/Rightmove" actually opens Zoopla/Rightmove.
  const resolveListingLink = (
    url: string | null
  ): { href: string; label: string } | null => {
    if (!url) return null;
    const outbound = url.match(
      /propertydata\.co\.uk\/outbound\/([a-z]+)\/([^/?#]+)/i
    );
    if (outbound) {
      const portal = (outbound[1] ?? '').toLowerCase();
      const id = outbound[2] ?? '';
      if (portal === 'rightmove')
        return {
          href: `https://www.rightmove.co.uk/properties/${id}`,
          label: 'View on Rightmove',
        };
      if (portal === 'zoopla')
        return {
          href: `https://www.zoopla.co.uk/for-sale/details/${id}`,
          label: 'View on Zoopla',
        };
      if (portal === 'onthemarket')
        return {
          href: `https://www.onthemarket.com/details/${id}/`,
          label: 'View on OnTheMarket',
        };
      return null; // unknown portal — don't send them to PropertyData
    }
    const label = url.includes('rightmove')
      ? 'View on Rightmove'
      : url.includes('zoopla')
        ? 'View on Zoopla'
        : url.includes('onthemarket')
          ? 'View on OnTheMarket'
          : 'View listing';
    return { href: url, label };
  };
  const resolvedListing = resolveListingLink(listingUrl);
  const externalUrl = resolvedListing?.href ?? planningUrl ?? null;
  const externalLabel =
    resolvedListing?.label ?? (planningUrl ? 'View planning record' : null);

  // Always-on research links — constructed from address + postcode so we can
  // jump to Rightmove / Zoopla / Google / Land Registry even when the lead
  // has no stored URL.
  const researchAddress = encodeURIComponent(
    `${preciseAddress ?? lead.address}, ${lead.postcode}`
  );
  const postcodeForSearch = encodeURIComponent(lead.postcode);
  const researchLinks = [
    {
      label: 'Rightmove',
      url: `https://www.rightmove.co.uk/property-for-sale/search.html?searchLocation=${postcodeForSearch}`,
    },
    {
      label: 'Zoopla',
      url: `https://www.zoopla.co.uk/for-sale/property/${postcodeForSearch}/`,
    },
    {
      label: 'OnTheMarket',
      url: `https://www.onthemarket.com/for-sale/property/${postcodeForSearch}/`,
    },
    {
      label: 'Google',
      url: `https://www.google.com/search?q=${researchAddress}`,
    },
    {
      label: 'Land Registry',
      url: `https://search-property-information.service.gov.uk/?q=${researchAddress}`,
    },
  ];

  // Source attribution — derive from the source slug directly when listingType
  // is missing. e.g. 'propertydata_unmodernised-properties' → 'Unmodernised property'
  const inferredListingFromSource = lead.source.startsWith('propertydata_')
    ? lead.source.replace('propertydata_', '')
    : null;
  const effectiveListingType = listingType ?? inferredListingFromSource;
  const sourceLabel = isPropertyData
    ? effectiveListingType
      ? (LISTING_TYPE_LABELS[effectiveListingType] ?? effectiveListingType)
      : 'Distressed listing'
    : isPlanning
      ? `Planning · ${planningRating ?? 'pending'}`
      : isHmo
        ? hmoLicenceExpiringSoon
          ? 'HMO · licence expiring'
          : 'HMO register'
        : isShortLease
          ? leaseRemainingYears
            ? `Short lease · ${leaseRemainingYears}y left`
            : 'Short lease'
          : lead.source;
  const sourceTechnical = isPropertyData
    ? 'PropertyData /sourced-properties'
    : isPlanning
      ? 'PropertyData /planning-applications'
      : isHmo
        ? 'PropertyData /national-hmo-register'
        : isShortLease
          ? 'PropertyData /freeholds (lease term)'
          : lead.source.startsWith('companies_house')
            ? 'Companies House dissolved companies'
            : lead.source;

  // True when this lead lacks the rich PropertyData enrichment (likely
  // scouted before the schema upgrade). Used to surface a clear refresh CTA.
  const isSparseData = !pd && !planning && !hmo && scoreFactors.length === 0;

  // ── Property snapshot (Tier 1 + 2 enrichment, may be missing) ──────
  type SoldTxn = {
    address: string;
    pricePence: number;
    date: string;
    propertyType: string | null;
  };
  type Snapshot = {
    avm: {
      estimatePence: number | null;
      lowPence: number | null;
      highPence: number | null;
      confidence: string | null;
    } | null;
    sold: {
      averagePricePence: number | null;
      medianPricePence: number | null;
      transactions: SoldTxn[];
    } | null;
    yields: { averageYieldPct: number | null } | null;
    pricesPerSqf: { averagePerSqft: number | null } | null;
    demandScore: number | null;
    /** PropertyData's text rating, e.g. "Balanced market" (Sep 2026+). */
    demandRating?: string | null;
    daysOnMarketAvg: number | null;
    growth: {
      annualGrowthPct: number | null;
      fiveYearGrowthPct: number | null;
      forecastGrowthPct: number | null;
    } | null;
    councilTax: {
      averageAnnualBill: number | null;
      band: string | null;
      bandsByLetter: Record<string, number>;
    } | null;
    /**
     * Snapshots from Sep 2026 carry `floodRisk`; older ones carry the two
     * fields the API never actually sent (always null).
     */
    flood: {
      floodRisk?: string | null;
      riversAndSea?: string | null;
      surfaceWater?: string | null;
    } | null;
    epc: { rating: string | null; matchedAddress: string | null } | null;
    tenure: {
      tenure: 'freehold' | 'leasehold' | 'unknown';
      remainingLeaseYears: number | null;
    } | null;
    agents: Array<{
      name: string;
      phone: string | null;
      listings: number | null;
      url: string | null;
    }>;
    fetchedAt: string;
  };
  const snapshot = (raw.snapshot as Snapshot | undefined) ?? null;

  // AVM discount calculation
  const avmEstimate = snapshot?.avm?.estimatePence ?? null;
  const askingPrice = pricePence;
  const discountVsMarket =
    avmEstimate && askingPrice && avmEstimate > 0
      ? Math.round(((avmEstimate - askingPrice) / avmEstimate) * 100)
      : null;

  // ── Strong in-house AVM (runAVM), written by the appraise action. This is
  // the buy-vs-share decision core: a defensible market value, our risk-
  // adjusted offer, the discount that offer represents, and a confidence read.
  type AvmFull = {
    pointEstimatePence: number | null;
    lowPence: number | null;
    highPence: number | null;
    finalOfferPence: number | null;
    offerDiscountPct: number | null;
    confidenceLevel: string | null;
    comparableCount: number | null;
    /** The sold comps that drove the AVM (address/price/date/distance). */
    comparables?: {
      address: string | null;
      postcode: string | null;
      soldPricePence: number;
      adjustedPricePence: number;
      date: string;
      monthsAgo: number;
      distanceMiles: number | null;
      /** EPC floor area of the comp (m²) when a register row matched. */
      floorAreaSqm?: number | null;
      /** Time-adjusted £/sqft of the comp when its size is known. */
      pricePerSqft?: number | null;
    }[];
    requiresReview: boolean;
    /** Uncertainty throttle (Zillow lesson): (high − low) ÷ point estimate. */
    intervalWidthRatio?: number | null;
    /** The configured bound the run was judged against. */
    uncertaintyMaxWidthRatio?: number | null;
    /** Re-check comps before any offer: wide interval or disagreeing evidence. */
    secondCheckRequired?: boolean | null;
    /** Plain-English causes. Absent on appraisals before Oct 2026. */
    secondCheckReasons?: string[] | null;
    /** 8 in 10 homes like this sold within ±withinPct% (13 Dec 2026). */
    typicalRange?: {
      withinPct: number;
      low: number;
      high: number;
      label: string;
      sales: number;
    } | null;
    /** The home's own last sale blended into the figure (13 Dec 2026). */
    ownSaleBlend?: {
      salePrice: number;
      saleDate: string;
      indexedPrice: number;
      weight: number;
      compEstimate: number;
    } | null;
    /** Size economics from runAVM — implied £/m², area £/sqft benchmark. */
    pricePerSqm?: number | null;
    /** Listing body language + nearby distress, from runAVM. */
    marketSignals?: {
      distressListed: boolean;
      matchedAddress: string | null;
      pricePence: number | null;
      discountPercent: number | null;
      reductionCount: number | null;
      daysOnMarket: number | null;
      velocityScore: number | null;
      sstc: boolean | null;
      nearby: {
        address: string;
        postcode: string;
        pricePence: number | null;
        bedrooms: number | null;
        propertyType: string | null;
        daysOnMarket: number | null;
        discountPercent: number | null;
        listingUrl: string | null;
      }[];
      nearbyDistressCount: number;
      radiusMiles: number;
    } | null;
    riskScore: number | null;
    assumedPropertyType: string | null;
    /** Verified internal floor area (m²) + where it came from. */
    floorAreaSqm?: number | null;
    floorAreaSource?: 'caller' | 'epc_uprn' | 'propertydata' | null;
    /** The same size in sqft, and this house's £/sqft at the AVM. */
    floorAreaSqft?: number | null;
    pricePerSqft?: number | null;
    /** Size pillar: nearby sold £/sqft (comps × EPC areas) and its estimate. */
    sqftEvidence?: {
      poundsPerSqft: number | null;
      nearMedianPerSqft: number | null;
      farMedianPerSqft: number | null;
      matchedCount: number;
      benchmarkPerSqft: number | null;
      sqftEstimatePence: number | null;
      source: 'matched_comps' | 'area_benchmark' | null;
      sizeVsCompsPct: number | null;
      weight: number;
    } | null;
    /** EPC-matched address for the size (carries the house number). */
    resolvedAddress?: string | null;
    /** True when refurb used a default size because none was verified. */
    refurbAssumedFloorArea?: boolean | null;
    /** Likely 5+ bed HMO/multi-let — the house AVM under-values it. */
    hmoLikely?: boolean | null;
    /** Which comp source produced the number (runAVM's source label). */
    avmSources?: string | null;
    /**
     * Set when the AVM declined to value: no sold evidence from any source.
     * pointEstimatePence is null in that state — there is no number.
     */
    noValuationReason?: 'no_sales' | 'sources_unavailable' | null;
    noValuationDetail?: string | null;
    noValuationTried?: string[] | null;
    fetchedAt: string;
    /** Photo-inferred condition (deal-model level) + the vision read. */
    inferredCondition?: string | null;
    conditionVisual?: string | null;
    conditionRationale?: string | null;
    conditionConfidence?: number | null;
    /** Transparent photo-driven refurb estimate. */
    refurbEstimatePence?: number | null;
    refurbLines?: { label: string; pence: number }[] | null;
    refurbBasis?: string | null;
  };
  const avmFull = (raw.avmFull as AvmFull | undefined) ?? null;
  // Asking sits this far below our modelled market value (the "is this BMV?"
  // headline), computed from the stronger runAVM estimate when present.
  const askingVsAvm =
    avmFull?.pointEstimatePence && askingPrice && avmFull.pointEstimatePence > 0
      ? Math.round(
          ((avmFull.pointEstimatePence - askingPrice) /
            avmFull.pointEstimatePence) *
            100
        )
      : null;
  // Plain-English go/no-go read, driven by asking-vs-market and AVM confidence.
  // Deliberately avoids invented "BMV tier" thresholds (those were unverifiable);
  // it just describes the headroom and how much to trust it.
  let verdictLabel = 'Review';
  let verdictReason = '';
  let verdictTone = 'border-slate-200 bg-slate-50 text-slate-700';
  // Evidence behind the number. 'placeholder' = a valuation with no sold
  // comps at all (pre-Sep-2026 rows that priced off an area average, or a
  // synthetic Land Registry feed) — not a valuation, and never a verdict.
  // 'sector' = real sales, but postcode-sector wide with no distance.
  const avmSources = avmFull?.avmSources ?? '';
  const avmEvidence: 'placeholder' | 'sector' | null =
    avmFull?.pointEstimatePence
      ? (avmFull.comparableCount ?? 0) === 0 || /synthetic/.test(avmSources)
        ? 'placeholder'
        : /^hmlr_ppd_sector/.test(avmSources)
          ? 'sector'
          : null
      : null;
  if (avmFull?.pointEstimatePence) {
    const lowConf = avmFull.confidenceLevel !== 'high';
    const compsNote = `${avmFull.comparableCount ?? 0} sold comps`;
    if (avmEvidence === 'placeholder') {
      verdictLabel = 'Not a valuation';
      verdictReason =
        'This number has no sold comps behind it. Ignore the asking-vs-market read and re-appraise — the AVM now refuses to price without evidence.';
      verdictTone = 'border-rose-300 bg-rose-50 text-rose-900';
    } else if (askingVsAvm === null) {
      verdictReason = 'No asking price to compare against market value.';
    } else if (askingVsAvm >= 15) {
      verdictLabel = lowConf ? 'Promising — verify' : 'Strong opportunity';
      verdictReason = lowConf
        ? `Asking is ${askingVsAvm}% below modelled market value, but AVM confidence is ${avmFull.confidenceLevel} — sense-check the sold comps before acting.`
        : `Asking is ${askingVsAvm}% below modelled market value, on ${avmFull.comparableCount ?? 'several'} comparables.`;
      verdictTone = lowConf
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : 'border-emerald-200 bg-emerald-50 text-emerald-900';
    } else if (askingVsAvm >= 5) {
      verdictLabel = 'Worth a look';
      verdictReason = `Asking is ${askingVsAvm}% below market — moderate headroom; hinges on condition and the offer the seller accepts.`;
      verdictTone = 'border-amber-200 bg-amber-50 text-amber-900';
    } else if (askingVsAvm >= 0) {
      verdictLabel = 'Thin';
      verdictReason = `Asking is only ${askingVsAvm}% below market — little headroom unless the seller will move on price.`;
    } else if (lowConf) {
      // Same discipline as the below-market branch: a thin AVM can be the
      // thing that is wrong, so it must not rule a lead out on its own.
      verdictLabel = 'Above modelled value — verify';
      verdictReason = `Asking is ${Math.abs(askingVsAvm)}% above modelled market value, but AVM confidence is ${avmFull.confidenceLevel} on ${compsNote} — check the comps before ruling it out.`;
      verdictTone = 'border-amber-200 bg-amber-50 text-amber-900';
    } else {
      verdictLabel = 'Above market';
      verdictReason = `Asking is ${Math.abs(askingVsAvm)}% above modelled market value on ${compsNote} — unlikely to work without a large reduction.`;
      verdictTone = 'border-rose-200 bg-rose-50 text-rose-900';
    }
    // HMO / large-property override — the house AVM under-values 5+ bed
    // multi-lets, so the below/above-market figure is meaningless here. Takes
    // precedence over the market-value read above.
    if (avmFull.hmoLikely) {
      verdictLabel = 'HMO / large — value separately';
      verdictReason =
        'Likely a 5+ bed HMO/multi-let. The house AVM under-values these, so the market-value and below/above-market figures are unreliable — value on a £/room or rental-yield basis before acting.';
      verdictTone = 'border-amber-300 bg-amber-50 text-amber-900';
    }
  }

  // Property lat/lng from PropertyData rawPayload (saved when sourced-properties returned it)
  const lat = (pd?.lat as string | number | undefined) ?? null;
  const lng = (pd?.lng as string | number | undefined) ?? null;
  const hasCoords = lat !== null && lng !== null;

  return (
    <>
      <Header pages={[{ title: 'Scout', url: '/leads' }]} page={lead.address} />
      <div className="flex flex-1 flex-col gap-6 p-6">
        {needsPin && (
          <PinHomePanel
            leadId={lead.id}
            postcode={lead.postcode}
            listingUrl={listingUrl}
            facts={pinFacts}
          />
        )}
        {/* Hero — image + price + key facts */}
        <div className="overflow-hidden rounded-2xl border bg-card">
          <div className="grid gap-0 md:grid-cols-[2fr_3fr]">
            <PropertyImage src={imageUrl} alt={lead.address} />

            <div className="p-6">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 font-medium text-xs ${
                    verdictColors[lead.verdict] || ''
                  }`}
                >
                  {lead.verdict}
                </span>
                <span className="inline-flex rounded-full border border-purple-200 bg-purple-100 px-2.5 py-0.5 font-medium text-purple-800 text-xs">
                  {sourceLabel}
                </span>
                {discountPercent && discountPercent > 0 && (
                  <span className="inline-flex rounded-full border border-orange-200 bg-orange-100 px-2.5 py-0.5 font-medium text-orange-800 text-xs">
                    ↓ {discountPercent}% from original
                  </span>
                )}
                {typeof daysOnMarket === 'number' && daysOnMarket >= 60 && (
                  <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800 text-xs">
                    Stale — {daysOnMarket} days on market
                  </span>
                )}
                {hmoLicenceExpiringSoon && (
                  <span className="inline-flex rounded-full border border-rose-200 bg-rose-100 px-2.5 py-0.5 font-medium text-rose-800 text-xs">
                    HMO licence expiring soon
                  </span>
                )}
              </div>

              <h1 className="mt-3 font-semibold text-xl leading-tight">
                {preciseAddress ?? lead.address}
              </h1>
              <p className="mt-0.5 font-mono text-muted-foreground text-xs">
                {lead.postcode}
              </p>

              {/* Price prominent */}
              {pricePence ? (
                <div className="mt-4">
                  <p className="font-semibold text-3xl tabular-nums leading-none">
                    {formatGBP(pricePence)}
                  </p>
                  {originalPricePence && originalPricePence > pricePence && (
                    <p className="mt-1 text-muted-foreground text-sm">
                      Was{' '}
                      <span className="line-through">
                        {formatGBP(originalPricePence)}
                      </span>
                      {daysSincePriceChange !== null && (
                        <span> · reduced {daysSincePriceChange}d ago</span>
                      )}
                    </p>
                  )}
                </div>
              ) : null}

              {/* Property facts */}
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {propertyType && (
                  <div>
                    <span className="text-muted-foreground">Type: </span>
                    <span className="font-medium">{propertyType}</span>
                  </div>
                )}
                {typeof bedrooms === 'number' && (
                  <div>
                    <span className="text-muted-foreground">Bedrooms: </span>
                    <span className="font-medium">{bedrooms}</span>
                  </div>
                )}
                {typeof daysOnMarket === 'number' && (
                  <div>
                    <span className="text-muted-foreground">On market: </span>
                    <span className="font-medium">{daysOnMarket}d</span>
                  </div>
                )}
                {/* Floor area — verified real size first (EPC record matched
                    to the house number), in sqft with m² alongside. Before
                    appraisal, fall back to the listing's own figure or the
                    scout's EPC read, each labelled so nobody mistakes it for
                    verified. Nothing at all ⇒ say so. */}
                <div>
                  <span className="text-muted-foreground">Floor area: </span>
                  {avmFull?.floorAreaSource && avmFull.floorAreaSqm ? (
                    <span className="font-medium">
                      {Math.round(
                        avmFull.floorAreaSqm * 10.7639
                      ).toLocaleString('en-GB')}{' '}
                      sqft
                      <span className="ml-1 text-[11px] text-muted-foreground">
                        ({Math.round(avmFull.floorAreaSqm)} m² · EPC
                        {avmFull.floorAreaSource === 'caller'
                          ? ', entered'
                          : avmFull.floorAreaSource === 'epc_uprn'
                            ? ', this home’s own certificate'
                            : ''}
                        )
                      </span>
                    </span>
                  ) : typeof listingSqft === 'number' ? (
                    <span className="font-medium">
                      {listingSqft.toLocaleString('en-GB')} sqft
                      <span className="ml-1 text-[11px] text-muted-foreground">
                        (listing says · not EPC-verified)
                      </span>
                    </span>
                  ) : typeof propertyEpcFloorAreaSqm === 'number' ? (
                    <span className="font-medium">
                      {Math.round(
                        propertyEpcFloorAreaSqm * 10.7639
                      ).toLocaleString('en-GB')}{' '}
                      sqft
                      <span className="ml-1 text-[11px] text-muted-foreground">
                        ({Math.round(propertyEpcFloorAreaSqm)} m² · EPC, address
                        search — not verified to the house number)
                      </span>
                    </span>
                  ) : (
                    <span className="font-medium text-muted-foreground">
                      not verified
                    </span>
                  )}
                </div>
                {typeof avmFull?.pricePerSqft === 'number' && (
                  <div>
                    <span className="text-muted-foreground">£/sqft: </span>
                    <span className="font-medium">
                      £{avmFull.pricePerSqft.toLocaleString('en-GB')}
                    </span>
                    {avmFull.sqftEvidence?.poundsPerSqft ? (
                      <span className="ml-1 text-[11px] text-muted-foreground">
                        (nearby sold £
                        {avmFull.sqftEvidence.poundsPerSqft.toLocaleString(
                          'en-GB'
                        )}
                        /sqft)
                      </span>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Score + verdict block */}
              <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-4">
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                    Lead score
                  </p>
                  <p className="font-bold font-mono text-2xl tabular-nums">
                    {lead.leadScore}
                    <span className="text-base text-muted-foreground">
                      /100
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                    Market trend
                  </p>
                  <p className="font-semibold text-lg capitalize">
                    {lead.marketTrend ?? '—'}
                  </p>
                </div>
              </div>

              {/* Triage decision + external listing link */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {lead.status === 'converted' ? (
                  <a
                    href={`/deals/${lead.convertedDealId}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-medium text-sm text-white transition hover:bg-emerald-700"
                  >
                    ✓ Converted — open deal →
                  </a>
                ) : (
                  <TriageButtons
                    leadId={lead.id}
                    status={lead.status}
                    size="md"
                  />
                )}
                {externalUrl && externalLabel && (
                  <a
                    href={externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 font-medium text-sm text-white transition hover:bg-slate-800"
                  >
                    {externalLabel}
                    <span aria-hidden>↗</span>
                  </a>
                )}
              </div>

              {/* Source attribution — always shown, makes the data lineage transparent */}
              <p className="mt-4 text-[11px] text-muted-foreground">
                Source: <span className="font-mono">{sourceTechnical}</span>
              </p>
            </div>
          </div>
        </div>

        {/* ── NO VALUATION — the AVM declined: no sold evidence anywhere ──
            There is no number in this state, and deliberately no offer.
            Before Sep 2026 this case silently priced off an area average
            (a hash-generated one when the HMLR feed was down) — see
            @repo/valuation evidence.ts. */}
        {avmFull && !avmFull.pointEstimatePence && avmFull.noValuationReason ? (
          <section className="rounded-2xl border-2 border-rose-200 bg-rose-50/60 p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.22em]">
                Deal decision
              </p>
              <EnrichLeadButton leadId={lead.id} label="↻ Re-appraise" />
            </div>
            <p className="mt-3 font-semibold text-lg text-rose-900 leading-tight">
              No valuation — no sold evidence found.
            </p>
            <p className="mt-2 text-slate-700 text-sm leading-relaxed">
              {avmFull.noValuationReason === 'sources_unavailable'
                ? 'The Land Registry feeds were unreachable when this ran, so nothing could be checked. Re-appraise later.'
                : 'No same-type sale turned up within half a mile, in this postcode, or across the postcode sector. Without a sale there is no number — and no offer. Check the address and property type, then re-appraise; or value it by hand from the portals below.'}
            </p>
            {avmFull.noValuationTried &&
              avmFull.noValuationTried.length > 0 && (
                <ul className="mt-3 space-y-0.5 font-mono text-[11px] text-muted-foreground">
                  {avmFull.noValuationTried.map((t) => (
                    <li key={t}>· {t}</li>
                  ))}
                </ul>
              )}
            <div className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2">
              <div>
                <p className="text-[11px] text-muted-foreground">Asking</p>
                <p className="font-bold font-mono text-2xl tabular-nums leading-none">
                  {askingPrice ? formatGBP(askingPrice) : '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  Market value (AVM)
                </p>
                <p className="font-bold font-mono text-2xl text-rose-700 leading-none">
                  none
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Our offer</p>
                <p className="font-bold font-mono text-2xl text-rose-700 leading-none">
                  blocked
                </p>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Last tried{' '}
                {new Date(avmFull.fetchedAt).toLocaleDateString('en-GB')}
              </p>
            </div>
          </section>
        ) : null}

        {/* ── DEAL DECISION — strong in-house AVM, the buy-vs-share call ── */}
        {avmFull?.pointEstimatePence ? (
          <section className="rounded-2xl border-2 border-slate-900/10 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.22em]">
                Deal decision
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <EnrichLeadButton leadId={lead.id} label="↻ Re-appraise" />
                {lead.status !== 'converted' && (
                  <ConvertButton leadId={lead.id} />
                )}
              </div>
            </div>

            {/* No sold evidence behind this number — say so before the
                number, not after. These are pre-evidence-gate rows (or a
                synthetic feed); a Re-appraise now returns "no valuation"
                instead of a placeholder, or a real sector-level number. */}
            {avmEvidence === 'placeholder' && (
              <div className="mt-3 rounded-lg border-2 border-rose-300 bg-rose-50 p-3 text-rose-900 text-sm">
                <p className="font-semibold">
                  ⚠ Not a valuation — 0 sold comps behind this number.
                </p>
                <p className="mt-1">
                  It was priced off an area average
                  {/synthetic/.test(avmSources)
                    ? ' from a placeholder Land Registry feed'
                    : ''}
                  , not a sale. The offer and the asking-vs-market read below
                  are built on it. Re-appraise: the AVM now declines to value
                  without evidence, or finds real sector sales.
                </p>
              </div>
            )}
            {avmEvidence === 'sector' && (
              <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 text-sm">
                <p className="font-semibold">
                  ⚠ Sector-level evidence — nothing sold within half a mile.
                </p>
                <p className="mt-1">
                  These comps are same-type Land Registry sales across the whole
                  postcode sector, with no distance. Real, but wide: treat the
                  number as a bracket and check the comps by hand.
                </p>
              </div>
            )}

            <div className="mt-3 grid gap-4 sm:grid-cols-5">
              <div>
                <p className="text-[11px] text-muted-foreground">Asking</p>
                <p className="font-bold font-mono text-2xl tabular-nums leading-none">
                  {askingPrice ? formatGBP(askingPrice) : '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  Market value (AVM)
                </p>
                <p className="font-bold font-mono text-2xl tabular-nums leading-none">
                  {formatGBP(avmFull.pointEstimatePence)}
                </p>
                {avmFull.typicalRange ? (
                  // The honest range (typical-range.ts). The engine's own
                  // ±3–8% band is far narrower than real prices land, so
                  // it is no longer shown where this one exists.
                  <p
                    className="mt-0.5 text-[11px] text-muted-foreground"
                    title={`Measured on ${avmFull.typicalRange.sales} real sales of ${avmFull.typicalRange.label}`}
                  >
                    <span className="font-mono">
                      £{avmFull.typicalRange.low.toLocaleString('en-GB')} – £
                      {avmFull.typicalRange.high.toLocaleString('en-GB')}
                    </span>
                    <br />8 in 10 homes like this sell within ±
                    {avmFull.typicalRange.withinPct}%
                  </p>
                ) : avmFull.lowPence && avmFull.highPence ? (
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    {formatGBP(avmFull.lowPence)} –{' '}
                    {formatGBP(avmFull.highPence)}
                  </p>
                ) : null}
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Our offer</p>
                <p className="font-bold font-mono text-2xl tabular-nums leading-none">
                  {avmFull.finalOfferPence
                    ? formatGBP(avmFull.finalOfferPence)
                    : '—'}
                </p>
                {avmFull.offerDiscountPct !== null && (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {avmFull.offerDiscountPct.toFixed(0)}% below market
                  </p>
                )}
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Confidence</p>
                <p className="font-semibold text-lg capitalize leading-none">
                  {avmFull.confidenceLevel ?? '—'}
                </p>
                {avmFull.comparableCount !== null && (
                  <p
                    className={`mt-1 text-[11px] ${
                      avmFull.comparableCount === 0
                        ? 'font-semibold text-rose-700'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {avmFull.comparableCount} sold comps
                  </p>
                )}
                {/* The engine's own source label — which feed produced the
                    number, and how many comps at what radius. */}
                <p
                  className="mt-0.5 break-all font-mono text-[10px] text-muted-foreground"
                  title="AVM source trail: comp feed (count@radius) + the signals that joined the blend"
                >
                  via {avmFull.avmSources ?? 'unrecorded (pre-Sep-2026 run)'}
                </p>
                {avmFull.ownSaleBlend ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Includes this home&apos;s own sale:{' '}
                    £{avmFull.ownSaleBlend.salePrice.toLocaleString('en-GB')} in{' '}
                    {new Date(avmFull.ownSaleBlend.saleDate).getFullYear()} (£
                    {avmFull.ownSaleBlend.indexedPrice.toLocaleString('en-GB')} at
                    today&apos;s local prices), {Math.round(avmFull.ownSaleBlend.weight * 100)}%
                    of the figure. Nearby sales alone: £
                    {avmFull.ownSaleBlend.compEstimate.toLocaleString('en-GB')}.
                  </p>
                ) : null}
              </div>
              {/* Size economics — the EPC-verified size priced against the
                  area's £/sqft. When the size anchor fed the AVM, say so. */}
              <div>
                <p className="text-[11px] text-muted-foreground">Size</p>
                {avmFull.floorAreaSqm ? (
                  <>
                    <p className="font-semibold text-lg leading-none">
                      {Math.round(avmFull.floorAreaSqm)} m²
                      <span className="ml-1 font-normal text-muted-foreground text-xs">
                        ({Math.round(avmFull.floorAreaSqm * 10.7639)} sq ft)
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {avmFull.pointEstimatePence
                        ? `£${Math.round(avmFull.pointEstimatePence / 100 / (avmFull.floorAreaSqm * 10.7639)).toLocaleString('en-GB')}/sq ft`
                        : ''}
                    </p>
                  </>
                ) : (
                  <p className="font-semibold text-lg text-muted-foreground leading-none">
                    —
                  </p>
                )}
              </div>
            </div>

            {/* Asking vs market headline + plain-English read */}
            <div
              className={`mt-4 rounded-lg border p-3 text-sm ${verdictTone}`}
            >
              <span className="font-semibold">{verdictLabel}</span> —{' '}
              {verdictReason}
            </div>

            {/* Second check (Zillow + Clarendon Rise lessons) — a wide
                interval, or evidence that disagrees with itself, so the number
                needs a second pair of eyes before any offer. Surfaced, never
                enforced. Older appraisals carry no reasons; they were only
                ever flagged for a wide interval. */}
            {avmFull.secondCheckRequired && (
              <div className="mt-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
                <span className="font-semibold">
                  ⚠ Second check required before any offer.
                </span>{' '}
                {avmFull.secondCheckReasons &&
                avmFull.secondCheckReasons.length > 0 ? (
                  <ul className="mt-1 list-disc pl-5">
                    {avmFull.secondCheckReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                ) : (
                  <>
                    The valuation interval is{' '}
                    {typeof avmFull.intervalWidthRatio === 'number'
                      ? `${Math.round(avmFull.intervalWidthRatio * 100)}% of the estimate`
                      : 'unmeasurable'}
                    {typeof avmFull.uncertaintyMaxWidthRatio === 'number'
                      ? ` (bound ${Math.round(avmFull.uncertaintyMaxWidthRatio * 100)}%)`
                      : ''}{' '}
                    — usually thin comparables.
                  </>
                )}{' '}
                Check the sold comps by hand, whatever the score says.
              </div>
            )}

            {avmFull.assumedPropertyType && (
              <p className="mt-2 text-[11px] text-amber-700">
                ⚠ Property type was missing — assumed{' '}
                {avmFull.assumedPropertyType}. Confirm before acting.
              </p>
            )}
            {avmFull.requiresReview && (
              <p className="mt-1 text-[11px] text-amber-700">
                ⚠ Flagged for manual review (offer capped / escalation).
              </p>
            )}

            {/* ── MARKET SIGNALS — the listing's own body language, plus what
                else is distress-flagged nearby. Display context only: none of
                this feeds the score or the offer. */}
            {avmFull.marketSignals && (
              <div className="mt-4 rounded-lg border p-3">
                <p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
                  Market signals
                </p>
                {avmFull.marketSignals.distressListed ? (
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-medium text-[11px] text-amber-900">
                      On a distress list
                    </span>
                    {avmFull.marketSignals.daysOnMarket !== null && (
                      <span>
                        <strong>{avmFull.marketSignals.daysOnMarket}</strong>{' '}
                        days on market
                      </span>
                    )}
                    {(avmFull.marketSignals.reductionCount ?? 0) > 0 && (
                      <span>
                        <strong>{avmFull.marketSignals.reductionCount}</strong>{' '}
                        price cut
                        {(avmFull.marketSignals.reductionCount ?? 0) > 1
                          ? 's'
                          : ''}
                        {avmFull.marketSignals.discountPercent !== null
                          ? ` (−${avmFull.marketSignals.discountPercent}% from peak)`
                          : ''}
                      </span>
                    )}
                    {avmFull.marketSignals.sstc && (
                      <span className="text-muted-foreground">
                        Under offer (SSTC)
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-muted-foreground text-sm">
                    This property isn&apos;t on any distress list right now.
                  </p>
                )}

                {avmFull.marketSignals.nearby.length > 0 && (
                  <div className="mt-3">
                    <p className="text-[11px] text-muted-foreground">
                      {avmFull.marketSignals.nearbyDistressCount} other
                      distress-flagged listing
                      {avmFull.marketSignals.nearbyDistressCount === 1
                        ? ''
                        : 's'}{' '}
                      within {avmFull.marketSignals.radiusMiles} miles — deepest
                      cuts first:
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {avmFull.marketSignals.nearby.slice(0, 6).map((n) => (
                        <li
                          key={`${n.postcode}-${n.address}`}
                          className="flex flex-wrap items-baseline gap-x-2 text-[13px]"
                        >
                          <span className="font-medium">{n.address}</span>
                          <span className="text-muted-foreground">
                            {n.bedrooms ? `${n.bedrooms} bed · ` : ''}
                            {n.pricePence
                              ? `£${Math.round(n.pricePence / 100).toLocaleString('en-GB')}`
                              : 'price unknown'}
                            {n.discountPercent
                              ? ` · −${n.discountPercent}%`
                              : ''}
                            {n.daysOnMarket
                              ? ` · ${n.daysOnMarket}d listed`
                              : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-300 border-dashed bg-slate-50 p-5">
            <div>
              <h2 className="font-semibold">Appraise this deal</h2>
              <p className="mt-0.5 max-w-xl text-muted-foreground text-sm">
                Run the valuation to see market value, our offer, the discount,
                confidence, sold comps, yield, EPC, tenure, council tax &amp;
                flood band — the full read on whether this is worth acting on
                (~25s, ~22 credits).
              </p>
            </div>
            <EnrichLeadButton leadId={lead.id} label="Appraise deal" />
          </div>
        )}

        {/* ── DEAL MODEL — bottom-up ROI, GDV auto-derived from the AVM ── */}
        {/* No verified floor area ⇒ the refurb is built on a default size, so
            the ROI is indicative only. Flag it plainly rather than presenting
            an assumed-size refurb as fact. */}
        {avmFull?.pointEstimatePence && avmFull.refurbAssumedFloorArea ? (
          <div className="mt-4 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
            <span className="font-semibold">⚠ Floor area not verified.</span> No
            EPC size matched this property, so the refurb uses a default area —
            treat the refurb and ROI below as indicative until the real size is
            confirmed.
          </div>
        ) : null}
        {avmFull?.pointEstimatePence ? (
          <DealModelPanel
            avmPointEstimatePence={avmFull.pointEstimatePence}
            avmOfferPence={avmFull.finalOfferPence ?? null}
            askingPricePence={askingPrice}
            inferredCondition={avmFull.inferredCondition ?? null}
            conditionRationale={avmFull.conditionRationale ?? null}
            conditionConfidence={avmFull.conditionConfidence ?? null}
            refurbEstimatePence={avmFull.refurbEstimatePence ?? null}
            refurbLines={avmFull.refurbLines ?? null}
            refurbBasis={avmFull.refurbBasis ?? null}
            conditionDiscounts={valuationConfig.conditionDiscounts}
            targetCashRoi={valuationConfig.targetCashRoi}
          />
        ) : null}

        {/* ── COMPARABLES GUIDING THE AVM ────────────────────────────────
            The actual sold comps behind the market-value estimate, so the
            founder can sanity-check (and click through to verify) every one.
            Distance comps carry address + how far from the subject; the HMLR
            fallback path has price/date only. */}
        {avmFull?.comparables && avmFull.comparables.length > 0 ? (
          <div className="mt-4 rounded-xl border bg-card p-5">
            <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
              Comparables guiding the AVM
            </p>
            <p className="mt-1 text-muted-foreground text-xs">
              {avmFull.comparables.length} sold{' '}
              {avmFull.comparables.length === 1 ? 'comp' : 'comps'} behind the{' '}
              {formatGBP(avmFull.pointEstimatePence ?? 0)} market value.
              {avmFull.comparables.some((c) => c.monthsAgo != null) && (
                <> Prices shown as sold, then time-adjusted to today.</>
              )}
            </p>
            <table className="mt-3 w-full text-sm">
              <thead className="border-b">
                <tr className="text-left text-[11px] text-muted-foreground uppercase">
                  <th className="py-2 font-medium">Address</th>
                  <th className="py-2 text-right font-medium">Sold</th>
                  <th className="py-2 text-right font-medium">Adj.</th>
                  <th className="py-2 text-right font-medium">Date</th>
                  <th className="py-2 text-right font-medium">Dist.</th>
                  <th
                    className="py-2 text-right font-medium"
                    title="Time-adjusted price ÷ the comp's EPC floor area. Blank when no EPC record matched the address."
                  >
                    £/sqft
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {avmFull.comparables.map((c, i) => {
                  // Link the comp to its sold record where we can pinpoint it.
                  const pc = c.postcode?.replace(/\s+/g, '');
                  const href = pc
                    ? `https://www.rightmove.co.uk/house-prices/${pc}.html`
                    : c.address
                      ? `https://www.google.com/search?q=${encodeURIComponent(`${c.address} sold price`)}`
                      : null;
                  const label =
                    c.address ?? c.postcode ?? 'Address withheld (HMLR)';
                  return (
                    <tr key={`${c.address ?? 'comp'}-${c.date}-${i}`}>
                      <td className="py-2 pr-3 text-slate-700">
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 underline decoration-dotted underline-offset-2 hover:text-blue-800"
                          >
                            {label}
                          </a>
                        ) : (
                          label
                        )}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums">
                        {formatGBP(c.soldPricePence)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono text-muted-foreground tabular-nums">
                        {formatGBP(c.adjustedPricePence)}
                      </td>
                      <td className="py-2 pr-3 text-right text-muted-foreground">
                        {new Date(c.date).toLocaleDateString('en-GB', {
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-2 pr-3 text-right text-muted-foreground">
                        {typeof c.distanceMiles === 'number'
                          ? `${c.distanceMiles} mi`
                          : '—'}
                      </td>
                      <td
                        className="py-2 text-right font-mono tabular-nums"
                        title={
                          typeof c.floorAreaSqm === 'number'
                            ? `${Math.round(c.floorAreaSqm * 10.7639).toLocaleString('en-GB')} sqft (EPC)`
                            : undefined
                        }
                      >
                        {typeof c.pricePerSqft === 'number'
                          ? `£${c.pricePerSqft.toLocaleString('en-GB')}`
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {avmFull.sqftEvidence ? (
              <SqftEvidencePanel
                evidence={avmFull.sqftEvidence}
                floorAreaSqft={avmFull.floorAreaSqft ?? null}
                pricePerSqft={avmFull.pricePerSqft ?? null}
                pointEstimatePence={avmFull.pointEstimatePence ?? null}
              />
            ) : null}
          </div>
        ) : null}

        {/* ── NEXT STEP: MAKE CONTACT ────────────────────────────────────
            The whole point of a lead is to reach the vendor. Scouted leads
            rarely carry direct contact details, so we give the founder the
            concrete routes: call the listing agent, find the registered
            owner (Land Registry), or write to the property. */}
        {lead.status !== 'converted' && (
          <section className="rounded-2xl border-2 border-slate-900/10 bg-slate-50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] text-slate-500 uppercase tracking-[0.22em]">
                  Next step
                </p>
                <h2 className="mt-1 font-semibold text-lg">Make contact</h2>
              </div>
              <ConvertButton leadId={lead.id} />
            </div>

            {/* Probate notice — who to write to, and what the notice says */}
            {gazetteNotice && (
              <NoticePanel
                notice={gazetteNotice}
                solicitorFirm={raw.solicitorFirm}
                noticeDate={raw.grantDate}
              />
            )}

            {/* Direct vendor contact — best case, rarely present on scouted leads */}
            {(lead.contactName || lead.contactPhone || lead.contactEmail) && (
              <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-4">
                <p className="font-mono text-[10px] text-emerald-700 uppercase tracking-[0.22em]">
                  Direct contact on file
                </p>
                {lead.contactName && (
                  <p className="mt-1 font-medium">{lead.contactName}</p>
                )}
                <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
                  {lead.contactPhone && (
                    <a
                      href={`tel:${lead.contactPhone}`}
                      className="font-medium text-emerald-800 hover:underline"
                    >
                      📞 {lead.contactPhone}
                    </a>
                  )}
                  {lead.contactEmail && (
                    <a
                      href={`mailto:${lead.contactEmail}`}
                      className="font-medium text-emerald-800 hover:underline"
                    >
                      ✉ {lead.contactEmail}
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Contact routes — always available */}
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {/* 1. Call the listing agent */}
              <div className="rounded-xl border bg-white p-4">
                <p className="font-medium text-sm">
                  1 · Call the listing agent
                </p>
                {snapshot?.agents && snapshot.agents.length > 0 ? (
                  <div className="mt-2 space-y-1 text-sm">
                    <p className="font-medium">{snapshot.agents[0].name}</p>
                    {snapshot.agents[0].phone ? (
                      <a
                        href={`tel:${snapshot.agents[0].phone}`}
                        className="text-blue-700 hover:underline"
                      >
                        📞 {snapshot.agents[0].phone}
                      </a>
                    ) : (
                      <p className="text-muted-foreground text-xs">
                        Phone not listed — open the listing below.
                      </p>
                    )}
                  </div>
                ) : resolvedListing ? (
                  <a
                    href={resolvedListing.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-blue-700 text-sm hover:underline"
                  >
                    Open the listing to find the agent ↗
                  </a>
                ) : (
                  <p className="mt-2 text-muted-foreground text-xs">
                    No agent found yet. Enrich this lead or use the research
                    links below.
                  </p>
                )}
              </div>

              {/* 2. Find the registered owner */}
              <div className="rounded-xl border bg-white p-4">
                <p className="font-medium text-sm">2 · Find the owner</p>
                <p className="mt-1 text-muted-foreground text-xs">
                  Buy the title from Land Registry (~£3) to get the registered
                  owner&apos;s name.
                </p>
                <a
                  href={`https://search-property-information.service.gov.uk/?q=${researchAddress}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-blue-700 text-sm hover:underline"
                >
                  Search Land Registry ↗
                </a>
              </div>

              {/* 3. Write to the property */}
              <div className="rounded-xl border bg-white p-4">
                <p className="font-medium text-sm">3 · Write to the property</p>
                <p className="mt-1 text-sm">{preciseAddress ?? lead.address}</p>
                <p className="font-mono text-muted-foreground text-xs">
                  {lead.postcode}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ── THE VERDICT — decision info first, before the deep data ─────
            The founder's question is "should I chase this, and why?".
            Answer it up top: plain rationale + what this lead is + score.
            The full factor breakdown stays lower as supporting detail. */}
        {(rationale ||
          summary ||
          planningProposal ||
          primeOpportunity ||
          motivationShown) && (
          <section className="rounded-2xl border-2 border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                  The verdict
                </p>
                {rationale && (
                  <p className="mt-1 font-medium text-[15px] text-slate-900 leading-relaxed">
                    {rationale}
                  </p>
                )}
                {/* The listing's own description — the agent's words, not
                    ours. Labelled so it is never read as our assessment. */}
                {summary && (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                      From the agent's listing
                    </p>
                    <p className="mt-1.5 text-slate-600 text-sm leading-relaxed">
                      {summary}
                    </p>
                  </div>
                )}
                {!summary && planningProposal && (
                  <p className="mt-2 text-slate-600 text-sm leading-relaxed">
                    {planningProposal}
                  </p>
                )}
                {primeOpportunity && (
                  <div
                    className={`mt-3 rounded-xl border p-3 ${
                      primeOpportunity.isOpportunity
                        ? 'border-emerald-300 bg-emerald-50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                      {primeOpportunity.isOpportunity
                        ? '★ Prime opportunity — the thesis holds'
                        : 'Prime assessment'}
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {primeOpportunity.reasons.map((r) => (
                        <li
                          key={r}
                          className="text-slate-800 text-sm leading-snug"
                        >
                          {r}
                        </li>
                      ))}
                    </ul>
                    {typeof primeOpportunity.discountToArea === 'number' &&
                      !primeOpportunity.isOpportunity &&
                      primeOpportunity.discountToArea < 0.1 && (
                        <p className="mt-1.5 text-muted-foreground text-xs">
                          Priced at or near its street — ticket size without a
                          margin. The strategy needs both.
                        </p>
                      )}
                  </div>
                )}
                {motivationShown && (
                  <div
                    className={`mt-3 rounded-xl border p-3 ${
                      motivationShown.level === 'strong'
                        ? 'border-amber-300 bg-amber-50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                      {motivationShown.level === 'strong'
                        ? 'The listing says they need to sell'
                        : 'The listing hints at motivation'}
                    </p>
                    <p className="mt-1.5 text-slate-800 text-sm leading-snug">
                      {motivationShown.signals
                        .map((sig) => sig.replace(/_/g, ' '))
                        .join(' · ')}
                    </p>
                    {motivationShown.evidence && (
                      <p className="mt-1 text-muted-foreground text-xs italic">
                        “{motivationShown.evidence}”
                      </p>
                    )}
                  </div>
                )}
                {(positiveFactors.length > 0 || negativeFactors.length > 0) && (
                  <p className="mt-3 text-muted-foreground text-xs">
                    Full score breakdown below ↓
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="font-bold font-mono text-3xl tabular-nums leading-none">
                  {lead.leadScore}
                  <span className="text-base text-muted-foreground">/100</span>
                </p>
                <span
                  className={`mt-2 inline-flex rounded-full border px-2.5 py-0.5 font-medium text-xs ${verdictColors[lead.verdict] || ''}`}
                >
                  {lead.verdict}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* ── PROPERTY SNAPSHOT — Tier 1 + Tier 2 enrichment ─────────────── */}

        {snapshot && (
          <>
            {/* AVM + discount strip — fallback only. When the strong in-house
                AVM (avmFull) is present, the Deal Decision panel above is the
                single source of asking-vs-market, so we don't show a second,
                divergent number from the weaker snapshot valuation. */}
            {snapshot.avm?.estimatePence && !avmFull?.pointEstimatePence && (
              <div className="rounded-xl border bg-card p-5">
                <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                  Asking vs market
                </p>
                <div className="mt-3 flex flex-wrap items-baseline gap-x-8 gap-y-2">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Asking</p>
                    <p className="font-bold font-mono text-2xl tabular-nums leading-none">
                      {askingPrice ? formatGBP(askingPrice) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Market value (AVM)
                    </p>
                    <p className="font-bold font-mono text-2xl tabular-nums leading-none">
                      {formatGBP(snapshot.avm.estimatePence)}
                    </p>
                    {snapshot.avm.lowPence && snapshot.avm.highPence && (
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        Range {formatGBP(snapshot.avm.lowPence)} –{' '}
                        {formatGBP(snapshot.avm.highPence)}
                      </p>
                    )}
                  </div>
                  {discountVsMarket !== null && (
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        vs market
                      </p>
                      <p
                        className={`font-bold font-mono text-2xl tabular-nums leading-none ${
                          discountVsMarket >= 15
                            ? 'text-emerald-700'
                            : discountVsMarket >= 5
                              ? 'text-amber-700'
                              : discountVsMarket >= 0
                                ? 'text-slate-700'
                                : 'text-rose-700'
                        }`}
                      >
                        {discountVsMarket > 0 ? '−' : '+'}
                        {Math.abs(discountVsMarket)}%
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {discountVsMarket >= 15
                          ? 'Below market'
                          : discountVsMarket >= 0
                            ? 'Roughly at market'
                            : 'Above market'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Property facts chips */}
            <div className="rounded-xl border bg-card p-5">
              <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                Property facts
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] text-muted-foreground">Tenure</p>
                  <p className="font-medium text-sm">
                    {snapshot.tenure?.tenure
                      ? snapshot.tenure.tenure.charAt(0).toUpperCase() +
                        snapshot.tenure.tenure.slice(1)
                      : '—'}
                  </p>
                  {snapshot.tenure?.remainingLeaseYears && (
                    <p
                      className={`mt-0.5 text-[11px] ${
                        snapshot.tenure.remainingLeaseYears < 80
                          ? 'text-rose-700'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {snapshot.tenure.remainingLeaseYears}y remaining
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">EPC</p>
                  <p className="font-medium text-sm">
                    {snapshot.epc?.rating ?? '—'}
                  </p>
                  {snapshot.epc?.matchedAddress && (
                    <p
                      className="mt-0.5 truncate text-[11px] text-muted-foreground"
                      title={snapshot.epc.matchedAddress}
                    >
                      matched
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">
                    Council tax
                  </p>
                  <p className="font-medium text-sm">
                    {snapshot.councilTax?.band
                      ? `Band ${snapshot.councilTax.band}`
                      : snapshot.councilTax?.averageAnnualBill
                        ? `~£${Math.round(snapshot.councilTax.averageAnnualBill)}/yr`
                        : '—'}
                  </p>
                  {snapshot.councilTax?.averageAnnualBill && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      avg £{Math.round(snapshot.councilTax.averageAnnualBill)}
                      /yr
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Flood</p>
                  <p className="font-medium text-sm capitalize">
                    {snapshot.flood?.floodRisk ??
                      snapshot.flood?.riversAndSea ??
                      '—'}
                  </p>
                </div>
              </div>
            </div>

            {/* Investment row */}
            <div className="rounded-xl border bg-card p-5">
              <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                Investment lens
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] text-muted-foreground">
                    Rental yield
                  </p>
                  <p className="font-mono font-semibold text-xl tabular-nums">
                    {snapshot.yields?.averageYieldPct
                      ? `${snapshot.yields.averageYieldPct.toFixed(1)}%`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">
                    Sales demand
                  </p>
                  <p className="font-semibold text-base">
                    {snapshot.demandRating ??
                      (typeof snapshot.demandScore === 'number'
                        ? `${snapshot.demandScore}/100`
                        : '—')}
                  </p>
                  {typeof snapshot.daysOnMarketAvg === 'number' && (
                    <p className="text-[11px] text-muted-foreground">
                      avg {Math.round(snapshot.daysOnMarketAvg)}d to sell
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">
                    Growth forecast
                  </p>
                  <p className="font-mono font-semibold text-xl tabular-nums">
                    {snapshot.growth?.forecastGrowthPct !== null &&
                    snapshot.growth?.forecastGrowthPct !== undefined
                      ? `${snapshot.growth.forecastGrowthPct > 0 ? '+' : ''}${snapshot.growth.forecastGrowthPct.toFixed(1)}%`
                      : '—'}
                  </p>
                  {snapshot.growth?.fiveYearGrowthPct !== null &&
                    snapshot.growth?.fiveYearGrowthPct !== undefined && (
                      <p className="text-[11px] text-muted-foreground">
                        5yr: {snapshot.growth.fiveYearGrowthPct > 0 ? '+' : ''}
                        {snapshot.growth.fiveYearGrowthPct.toFixed(1)}%
                      </p>
                    )}
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">£/sqft</p>
                  <p className="font-mono font-semibold text-xl tabular-nums">
                    {snapshot.pricesPerSqf?.averagePerSqft
                      ? `£${Math.round(snapshot.pricesPerSqf.averagePerSqft)}`
                      : '—'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    area avg asking
                  </p>
                </div>
              </div>
            </div>

            {/* Sold comparables */}
            {snapshot.sold?.transactions &&
              snapshot.sold.transactions.length > 0 && (
                <div className="rounded-xl border bg-card p-5">
                  <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                    Recent sold comparables
                  </p>
                  <p className="mt-1 text-muted-foreground text-xs">
                    Last {snapshot.sold.transactions.length} transactions in
                    this postcode.
                    {snapshot.sold.averagePricePence && (
                      <>
                        {' '}
                        Average {formatGBP(snapshot.sold.averagePricePence)}.
                      </>
                    )}
                  </p>
                  <table className="mt-3 w-full text-sm">
                    <thead className="border-b">
                      <tr className="text-left text-[11px] text-muted-foreground uppercase">
                        <th className="py-2 font-medium">Address</th>
                        <th className="py-2 text-right font-medium">Price</th>
                        <th className="py-2 text-right font-medium">Date</th>
                        <th className="py-2 text-right font-medium">Type</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {snapshot.sold.transactions.slice(0, 8).map((t, i) => (
                        <tr key={`${t.address}-${i}`}>
                          <td className="py-2 pr-3 text-slate-700">
                            {t.address}
                          </td>
                          <td className="py-2 pr-3 text-right font-mono">
                            {formatGBP(t.pricePence)}
                          </td>
                          <td className="py-2 pr-3 text-right text-muted-foreground">
                            {new Date(t.date).toLocaleDateString('en-GB', {
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-2 text-right text-muted-foreground text-xs">
                            {t.propertyType ?? ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

            {/* Top agents */}
            {snapshot.agents && snapshot.agents.length > 0 && (
              <div className="rounded-xl border bg-card p-5">
                <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                  Top agents in this postcode
                </p>
                <p className="mt-1 text-muted-foreground text-xs">
                  Who's selling the comparable stock — useful for Marketer
                  outreach.
                </p>
                <ul className="mt-3 divide-y">
                  {snapshot.agents.map((a, i) => (
                    <li
                      key={`${a.name}-${i}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                    >
                      <div>
                        <span className="font-medium">{a.name}</span>
                        {typeof a.listings === 'number' && (
                          <span className="ml-2 text-muted-foreground text-xs">
                            {a.listings} listing
                            {a.listings === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-3 text-xs">
                        {a.phone && (
                          <a
                            href={`tel:${a.phone}`}
                            className="text-primary hover:underline"
                          >
                            {a.phone}
                          </a>
                        )}
                        {a.url && (
                          <a
                            href={a.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-muted-foreground hover:text-foreground"
                          >
                            Site ↗
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Google Maps embed — visual reality check */}
            {hasCoords && (
              <div className="overflow-hidden rounded-xl border bg-card">
                <div className="border-b p-4">
                  <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                    Location
                  </p>
                  <p className="mt-1 text-muted-foreground text-xs">
                    Visual check — drag the map to look around.
                  </p>
                </div>
                <iframe
                  title={`Map of ${lead.address}`}
                  src={`https://www.google.com/maps?q=${lat},${lng}&z=17&output=embed`}
                  className="h-[400px] w-full border-0"
                  loading="lazy"
                />
              </div>
            )}

            {/* Snapshot timestamp */}
            <p className="text-center text-[11px] text-muted-foreground">
              Snapshot fetched{' '}
              {new Date(snapshot.fetchedAt).toLocaleString('en-GB')}
            </p>
          </>
        )}

        {/* Research links — ALWAYS visible, even when we have a primary listing URL.
            Founders need fast deep-links to verify the property in 1 click. */}
        <div className="rounded-xl border bg-card p-5">
          <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
            Research this property
          </p>
          <p className="mt-1 text-muted-foreground text-xs">
            Quick deep-links to check this address on every major UK source.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {researchLinks.map((link) => (
              <a
                key={link.label}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 text-xs transition hover:border-slate-400 hover:bg-slate-50"
              >
                {link.label}
                <span aria-hidden className="text-slate-400">
                  ↗
                </span>
              </a>
            ))}
          </div>
        </div>

        {/* Sparse-data CTA — shown when this lead pre-dates the rich-payload upgrade */}
        {isSparseData && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-5">
            <p className="font-mono text-[10px] text-amber-800 uppercase tracking-[0.18em]">
              Limited data on this lead
            </p>
            <p className="mt-2 text-amber-900 text-sm">
              This lead was scouted before the PropertyData enrichment was wired
              through. We have its address, postcode, and score — but no image,
              price, summary or score breakdown.
            </p>
            <p className="mt-2 text-amber-900 text-sm">
              <strong>To refresh:</strong> hit{' '}
              <a
                href="/settings/scouting"
                className="underline underline-offset-2"
              >
                /settings/scouting → Run scout now
              </a>
              . PropertyData will re-fetch and any matching active listings come
              back with the full enrichment. Old leads that no longer match
              active listings will stay sparse.
            </p>
            <p className="mt-2 text-amber-800 text-xs">
              In the meantime, use the research links above to check Rightmove /
              Zoopla / Land Registry directly.
            </p>
          </div>
        )}

        {/* Score breakdown — supporting detail for the verdict card above */}
        {scoreFactors.length > 0 && (
          <div className="rounded-xl border bg-card p-5">
            <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
              Score breakdown
            </p>

            {/* Positive contributors */}
            {positiveFactors.length > 0 && (
              <div className="mt-4">
                <p className="font-medium text-[11px] text-emerald-700 uppercase tracking-wider">
                  What pushed it up
                </p>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {positiveFactors.map((f, idx) => (
                    <li
                      key={`${f.label}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate text-slate-900">
                        {f.label}
                      </span>
                      <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                        +{f.points}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Negative contributors */}
            {negativeFactors.length > 0 && (
              <div className="mt-4">
                <p className="font-medium text-[11px] text-rose-700 uppercase tracking-wider">
                  What pulled it down
                </p>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {negativeFactors.map((f, idx) => (
                    <li
                      key={`${f.label}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate text-slate-900">
                        ⚠ {f.label}
                      </span>
                      <span className="font-mono font-semibold text-rose-800 tabular-nums">
                        {f.points}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Leading indicator — the single biggest driver, shown up top. */}
            {leadingIndicator && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
                <span className="font-medium text-[11px] text-amber-700 uppercase tracking-wider">
                  Leading indicator
                </span>
                <span className="font-medium text-slate-900">
                  {leadingIndicator.label}
                </span>
                <span className="ml-auto font-mono font-semibold text-amber-800 tabular-nums">
                  {leadingIndicator.points > 0 ? '+' : ''}
                  {leadingIndicator.points}
                </span>
              </div>
            )}

            {/* Two-pillar breakdown row. Acquisition + ROI are the pillars;
                market + risk are modifiers. ROI shows a "provisional" tag until
                the lead has been appraised (see the two-stage scorer). */}
            {scoreBreakdown &&
              typeof scoreBreakdown.acquisition === 'number' && (
                <div className="mt-4 grid grid-cols-4 gap-2 border-t pt-3 text-center text-[11px]">
                  <div>
                    <p className="text-muted-foreground">Acquisition</p>
                    <p className="font-mono font-semibold text-sm">
                      {scoreBreakdown.acquisition}
                      <span className="text-muted-foreground">/45</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">
                      ROI{scoreBreakdown.appraised === false ? '*' : ''}
                    </p>
                    <p className="font-mono font-semibold text-sm">
                      {scoreBreakdown.roi}
                      <span className="text-muted-foreground">/40</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Market</p>
                    <p className="font-mono font-semibold text-sm">
                      {scoreBreakdown.marketTrend}
                      <span className="text-muted-foreground">/10</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Risk</p>
                    <p
                      className={`font-mono font-semibold text-sm ${
                        scoreBreakdown.risk < 0
                          ? 'text-rose-700'
                          : scoreBreakdown.risk > 0
                            ? 'text-emerald-700'
                            : ''
                      }`}
                    >
                      {scoreBreakdown.risk > 0 ? '+' : ''}
                      {scoreBreakdown.risk}
                    </p>
                  </div>
                </div>
              )}
            {scoreBreakdown?.appraised === false && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                * ROI is provisional (equity proxy) until the lead is appraised
                — it becomes the real BMV discount + cash ROI after appraisal.
              </p>
            )}

            {neutralFactors.length > 0 && (
              <p className="mt-3 text-[11px] text-muted-foreground">
                Missing inputs: {neutralFactors.map((f) => f.label).join(' · ')}
              </p>
            )}
          </div>
        )}

        {/* Back-compat: surface riskFlags inline for older leads without factors[] */}
        {riskFlags.length > 0 && scoreFactors.length === 0 && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-5">
            <p className="font-mono text-[10px] text-rose-700 uppercase tracking-[0.18em]">
              Risk flags
            </p>
            <ul className="mt-3 space-y-1 text-rose-900 text-sm">
              {riskFlags.map((flag) => (
                <li key={flag} className="flex items-center gap-2">
                  <span aria-hidden>⚠</span>
                  <span>{flag}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Planning details */}
        {isPlanning && (
          <div className="rounded-xl border bg-card p-5">
            <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
              Planning application
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {planningReference && (
                <div>
                  <p className="text-muted-foreground text-xs">Reference</p>
                  <p className="font-mono text-sm">{planningReference}</p>
                </div>
              )}
              {planningAuthority && (
                <div>
                  <p className="text-muted-foreground text-xs">Authority</p>
                  <p className="text-sm">{planningAuthority}</p>
                </div>
              )}
              {planningStatus && (
                <div>
                  <p className="text-muted-foreground text-xs">Status</p>
                  <p className="text-sm">{planningStatus}</p>
                </div>
              )}
              {planningDecision && (
                <div>
                  <p className="text-muted-foreground text-xs">Decision</p>
                  <p className="text-sm">
                    {planningDecision}
                    {planningRating && (
                      <span
                        className={`ml-2 inline-flex rounded-full px-1.5 py-0.5 font-medium text-[10px] ${
                          planningRating === 'negative'
                            ? 'bg-rose-100 text-rose-800'
                            : planningRating === 'positive'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {planningRating}
                      </span>
                    )}
                  </p>
                </div>
              )}
              {planningReceivedAt && (
                <div>
                  <p className="text-muted-foreground text-xs">Received</p>
                  <p className="text-sm">
                    {new Date(planningReceivedAt).toLocaleDateString('en-GB')}
                  </p>
                </div>
              )}
              {planningDecidedAt && (
                <div>
                  <p className="text-muted-foreground text-xs">Decided</p>
                  <p className="text-sm">
                    {new Date(planningDecidedAt).toLocaleDateString('en-GB')}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* HMO details */}
        {isHmo && (
          <div className="rounded-xl border bg-card p-5">
            <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
              HMO licence
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {hmoCouncil && (
                <div>
                  <p className="text-muted-foreground text-xs">Council</p>
                  <p className="text-sm">{hmoCouncil}</p>
                </div>
              )}
              {hmoLicenceType && (
                <div>
                  <p className="text-muted-foreground text-xs">Licence type</p>
                  <p className="text-sm">{hmoLicenceType}</p>
                </div>
              )}
              {hmoLicenceExpiry && (
                <div>
                  <p className="text-muted-foreground text-xs">
                    Licence expires
                  </p>
                  <p className="text-sm">
                    {hmoLicenceExpiry}
                    {hmoLicenceExpiringSoon && (
                      <span className="ml-2 inline-flex rounded-full bg-rose-100 px-1.5 py-0.5 font-medium text-[10px] text-rose-800">
                        within 12 months
                      </span>
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Contact (if known). For unconverted leads this is shown in the
            "Make contact" block above, so only render here once converted. */}
        {lead.status === 'converted' &&
          (lead.contactName || lead.contactEmail || lead.contactPhone) && (
            <div className="rounded-xl border bg-card p-5">
              <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
                Contact
              </p>
              <div className="mt-2 space-y-1 text-sm">
                {lead.contactName && (
                  <p className="font-medium">{lead.contactName}</p>
                )}
                {lead.contactEmail && <p>{lead.contactEmail}</p>}
                {lead.contactPhone && <p>{lead.contactPhone}</p>}
              </div>
            </div>
          )}

        {/* Scorer calibration — deliberately separate from the triage
            buttons above. Stars here rate how well the SCORER did (feeds
            the calibration page), not whether we want the property. */}
        <FeedbackPanel
          title="Scorer calibration — was this score right?"
          targetType="scout_lead"
          targetId={lead.id}
          context={{
            scorerScore: lead.leadScore,
            scorerVerdict: lead.verdict,
            source: lead.source,
            listingType: (pd?.listingType as string | undefined) ?? null,
            scoreFactors: scoreFactors,
            scoreBreakdown: scoreBreakdown ?? null,
            postcode: lead.postcode,
            scoredAt: new Date().toISOString(),
          }}
          overrideFields={[
            {
              key: 'leadScore',
              label: 'Lead Score',
              type: 'number',
              currentValue: lead.leadScore,
              suffix: '/ 100',
            },
            {
              key: 'verdict',
              label: 'Verdict',
              type: 'select',
              currentValue: lead.verdict,
              options: [
                { label: 'STRONG', value: 'STRONG' },
                { label: 'VIABLE', value: 'VIABLE' },
                { label: 'THIN', value: 'THIN' },
                { label: 'PASS', value: 'PASS' },
              ],
            },
          ]}
          existingFeedback={
            existingFeedback
              ? {
                  rating: existingFeedback.rating,
                  notes: existingFeedback.notes,
                  overrides: existingFeedback.overrides as Record<
                    string,
                    unknown
                  > | null,
                }
              : null
          }
        />

        {/* Cross-source connections (entity-graph overlay, read-only) */}
        <ConnectionsPanel
          address={lead.address}
          postcode={lead.postcode}
          rawPayload={raw}
        />

        {/* Calendly */}
        <div className="rounded-xl border bg-card p-5">
          <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
            Book initial call
          </p>
          <p className="mt-2 text-muted-foreground text-xs">
            Send this link to the vendor or agent. It opens the booking page set
            in Settings → Booking.
          </p>
          <div className="mt-3">
            {bookingLink ? (
              <BookingLinkButton bookingLink={bookingLink} />
            ) : (
              <NoBookingPage />
            )}
          </div>
        </div>

        {/* Metadata (compact, low-priority info) */}
        <details className="rounded-xl border bg-card p-5">
          <summary className="cursor-pointer font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
            Metadata
          </summary>
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <span className="text-muted-foreground">Source: </span>
              <span className="font-mono text-xs">{lead.source}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Lead type: </span>
              <span className="capitalize">
                {lead.leadType.replace('_', ' ')}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">Run date: </span>
              <span>{new Date(lead.runDate).toLocaleDateString('en-GB')}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Created: </span>
              <span>
                {new Date(lead.createdAt).toLocaleDateString('en-GB')}
              </span>
            </div>
            {lead.sourceTrail && (
              <div className="sm:col-span-2">
                <span className="text-muted-foreground">Source trail: </span>
                <span className="text-xs">{lead.sourceTrail}</span>
              </div>
            )}
            {lead.convertedDealId && (
              <div className="sm:col-span-2">
                <span className="text-muted-foreground">Converted to: </span>
                <a
                  href={`/deals/${lead.convertedDealId}`}
                  className="font-medium hover:underline"
                >
                  View deal →
                </a>
              </div>
            )}
          </div>
        </details>
      </div>
    </>
  );
};

export default LeadDetailPage;

// ── Size pillar — what nearby sold homes fetched per square foot ───────────
// The founder's "highest indicator": the AVM re-prices this house by its
// EPC floor area against the £/sqft of sold comps matched to THEIR EPC
// records. This panel shows the rate, where it came from, the estimate it
// gives, and how much of the final number it carried — so a size-driven
// disagreement with the whole-house comps is visible, not buried.
function SqftEvidencePanel({
  evidence,
  floorAreaSqft,
  pricePerSqft,
  pointEstimatePence,
}: {
  evidence: {
    poundsPerSqft: number | null;
    nearMedianPerSqft: number | null;
    farMedianPerSqft: number | null;
    matchedCount: number;
    benchmarkPerSqft: number | null;
    sqftEstimatePence: number | null;
    source: 'matched_comps' | 'area_benchmark' | null;
    sizeVsCompsPct: number | null;
    weight: number;
  };
  floorAreaSqft: number | null;
  pricePerSqft: number | null;
  pointEstimatePence: number | null;
}) {
  const fmt = (n: number) => `£${n.toLocaleString('en-GB')}`;
  const noSize = !floorAreaSqft;
  const sizeDelta =
    typeof evidence.sizeVsCompsPct === 'number'
      ? Math.round(evidence.sizeVsCompsPct * 100)
      : null;
  return (
    <div className="mt-4 rounded-lg border border-dashed bg-muted/30 p-4">
      <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.18em]">
        Price per square foot
      </p>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <p className="text-[11px] text-muted-foreground">Nearby sold</p>
          <p className="font-mono font-semibold text-lg tabular-nums">
            {evidence.poundsPerSqft
              ? `${fmt(evidence.poundsPerSqft)}/sqft`
              : '—'}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {evidence.matchedCount > 0
              ? `${evidence.matchedCount} comp${evidence.matchedCount === 1 ? '' : 's'} matched to EPC size`
              : 'no comp matched an EPC record'}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">This house</p>
          <p className="font-mono font-semibold text-lg tabular-nums">
            {pricePerSqft ? `${fmt(pricePerSqft)}/sqft` : '—'}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {floorAreaSqft
              ? `${floorAreaSqft.toLocaleString('en-GB')} sqft (EPC)`
              : 'no verified size'}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Size-based value</p>
          <p className="font-mono font-semibold text-lg tabular-nums">
            {evidence.sqftEstimatePence
              ? formatGBP(evidence.sqftEstimatePence)
              : '—'}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {evidence.source === 'matched_comps'
              ? `${Math.round(evidence.weight * 100)}% of the AVM`
              : evidence.source === 'area_benchmark'
                ? `area benchmark £${evidence.benchmarkPerSqft}/sqft · ${Math.round(evidence.weight * 100)}% of the AVM`
                : noSize
                  ? 'needs a verified size'
                  : 'not enough matched comps'}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Size vs comps</p>
          <p className="font-mono font-semibold text-lg tabular-nums">
            {sizeDelta === null
              ? '—'
              : `${sizeDelta > 0 ? '+' : ''}${sizeDelta}%`}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {sizeDelta === null
              ? ''
              : Math.abs(sizeDelta) >= 20
                ? 'big gap — whole-house comps mislead here'
                : 'similar size to the comps'}
          </p>
        </div>
      </div>
      {evidence.nearMedianPerSqft && evidence.farMedianPerSqft ? (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Within ¼ mile {fmt(evidence.nearMedianPerSqft)}/sqft · ¼–½ mile{' '}
          {fmt(evidence.farMedianPerSqft)}/sqft, blended 60/40 like the comps.
        </p>
      ) : null}
      {pointEstimatePence && evidence.sqftEstimatePence ? (
        <p className="mt-1 text-[11px] text-muted-foreground">
          Whole-house comps and the size-based value differ by{' '}
          {Math.round(
            (Math.abs(evidence.sqftEstimatePence - pointEstimatePence) /
              pointEstimatePence) *
              100
          )}
          %.
        </p>
      ) : null}
    </div>
  );
}
