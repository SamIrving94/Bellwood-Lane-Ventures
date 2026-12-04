/**
 * Motivation-signal vocabulary for the listing-text read (motivation-llm.ts).
 *
 * Kept in its own dependency-free module so the scorer can label factors
 * from it without pulling the LLM client (and its server-only imports)
 * into the pure scoring path or its tests.
 *
 * The vocabulary is CLOSED on purpose. The model may only pick from this
 * list, so a signal is either one we have decided means something or it
 * does not exist — no free-text categories drifting into the score.
 */

export const MOTIVATION_SIGNALS = [
  'executor_sale',
  'deceased_estate',
  'no_onward_chain',
  'cash_buyers_only',
  'quick_sale_wanted',
  'needs_modernisation',
  'tenant_in_situ',
  'vacant',
  'relocation',
  'divorce_separation',
  'repossession',
  'landlord_selling_up',
  'retirement_downsizing',
  'short_lease',
  'auction_previously',
] as const;

export type MotivationSignal = (typeof MOTIVATION_SIGNALS)[number];

/** Plain-English labels for factor lines and the lead page. */
export const MOTIVATION_SIGNAL_LABELS: Record<MotivationSignal, string> = {
  executor_sale: 'executor sale',
  deceased_estate: 'deceased estate',
  no_onward_chain: 'no onward chain',
  cash_buyers_only: 'cash buyers only',
  quick_sale_wanted: 'quick sale wanted',
  needs_modernisation: 'needs modernisation',
  tenant_in_situ: 'tenant in situ',
  vacant: 'vacant',
  relocation: 'relocation',
  divorce_separation: 'divorce or separation',
  repossession: 'repossession',
  landlord_selling_up: 'landlord selling up',
  retirement_downsizing: 'retirement or downsizing',
  short_lease: 'short lease',
  auction_previously: 'previously at auction',
};

/**
 * Lead types the read may propose. Every value MUST be a key of
 * `ScorerConfig.leadTypeScores`, or the scorer silently drops it to the
 * fallback — the same failure lead-type.ts guards against. Tested.
 */
export const MOTIVATION_LEAD_TYPES = [
  'probate',
  'chain_break',
  'distressed_sale',
  'repossession',
  'relocation',
  'divorce',
  'empty_property',
  'lease_expiry',
  'downsizing',
] as const;

export type MotivationLeadType = (typeof MOTIVATION_LEAD_TYPES)[number];

export type MotivationLevel = 'strong' | 'some' | 'none';

/** What the read stamps onto a lead. Stored verbatim on rawPayload. */
export interface MotivationRead {
  level: MotivationLevel;
  signals: MotivationSignal[];
  /** The seller reason the text states outright, if any. */
  leadType: MotivationLeadType | null;
  /** Short quote from the listing backing the call. */
  evidence: string;
  /**
   * Whether `evidence` appears, word for word, in the text the model was
   * given (quote-check.ts). Set only when a signal was found. Measured, not
   * acted on: an unverified quote does not change the score yet.
   */
  evidenceVerified?: boolean;
}

/**
 * Signals that are a stated reason to sell fast or cheap by themselves.
 * Mirrors the "strong" line of the read's prompt (motivation-prompt.ts).
 * `vacant` is absent on purpose: the prompt counts it as strong only
 * together with no onward chain.
 */
const STRONG_SIGNALS: ReadonlySet<MotivationSignal> = new Set([
  'executor_sale',
  'deceased_estate',
  'repossession',
  'cash_buyers_only',
  'quick_sale_wanted',
  'relocation',
  'divorce_separation',
  'landlord_selling_up',
]);

/**
 * What a PropertyData list ALREADY says about every lead on it. A lead on
 * the repossessed list is scored as a repossession before any text is
 * read, so a blurb that says "repossessed" tells the scorer nothing new.
 */
export const LISTING_TYPE_SIGNALS: Record<string, MotivationSignal[]> = {
  'repossessed-properties': ['repossession'],
  'cash-buyers-only-properties': ['cash_buyers_only'],
  'quick-sale-properties': ['quick_sale_wanted'],
  'properties-with-no-chain': ['no_onward_chain'],
  'unmodernised-properties': ['needs_modernisation'],
  'derelict-properties': ['needs_modernisation'],
  'short-lease-properties': ['short_lease'],
  'auction-properties': ['auction_previously'],
};

/**
 * The part of a motivation read that the lead's source list did not
 * already say, and the level that part earns. Null when nothing is new.
 *
 * Why (Dec 2026, measured on 100 labelled listings): 30 of 33 "strong"
 * blurbs only repeated the list they came from. The list had already paid
 * for that fact (lead type, distress bonus), and the read paid for it
 * again, so two equal repossessions sat 8 points apart only because one
 * agent left the word out of the blurb.
 *
 * The level never rises above the model's own. It drops to 'some' when
 * the only strong signal was the list's.
 */
export function motivationBeyondList(
  motivation: { level: 'strong' | 'some'; signals: MotivationSignal[] },
  listingType: string | null | undefined
): { level: 'strong' | 'some'; signals: MotivationSignal[] } | null {
  const already = new Set(
    listingType ? (LISTING_TYPE_SIGNALS[listingType] ?? []) : []
  );
  const fresh = motivation.signals.filter((s) => !already.has(s));
  if (fresh.length === 0) {
    return null;
  }
  const stillStrong =
    fresh.some((s) => STRONG_SIGNALS.has(s)) ||
    (fresh.includes('vacant') && fresh.includes('no_onward_chain'));
  return {
    level: motivation.level === 'strong' && stillStrong ? 'strong' : 'some',
    signals: fresh,
  };
}

/**
 * The lead type the lead should carry after the read: the proposed type
 * only when the text states it plainly (level 'strong') AND it earns more
 * acquisition points than the type the source list implied. Never
 * downgrades — a weak read costs nothing, a wrong upgrade costs a
 * shortlist slot.
 */
export function strongerLeadType(
  current: string,
  read: Pick<MotivationRead, 'level' | 'leadType'>,
  leadTypeScores: Record<string, number>,
  leadTypeFallback: number
): string {
  if (read.level !== 'strong' || !read.leadType) {
    return current;
  }
  const currentPts = leadTypeScores[current] ?? leadTypeFallback;
  const proposedPts = leadTypeScores[read.leadType] ?? leadTypeFallback;
  return proposedPts > currentPts ? read.leadType : current;
}
