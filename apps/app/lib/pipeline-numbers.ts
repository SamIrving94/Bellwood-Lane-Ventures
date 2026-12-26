import type { DealStatus } from '@repo/database/generated/client';
import { STAGES } from './pipeline-stages';

/**
 * Weekly pipeline numbers (founder, 5 Dec 2026), worked out from what the
 * pipeline already records: cards, their activity log and lost reasons.
 * Pure, so it is tested without a database.
 */

export type NumbersActivity = {
  dealId: string;
  action: string;
  detail: string | null;
  createdAt: Date;
};

export type NumbersCard = {
  id: string;
  createdAt: Date;
  sourceLabel: string;
  /** True when the card came from an enquiry (the 24-hour promise applies). */
  isEnquiry: boolean;
  /** True when we have a phone number for them (the first thing we need). */
  hasPhone?: boolean;
};

export type PipelineNumbersResult = {
  enquiries: number;
  /** The ones who got in touch themselves, so the 24-hour promise is theirs. */
  promised: number;
  /** New sellers who gave a phone number. */
  withPhone: number;
  /** Sellers who moved to Talking (we spoke, or they replied). */
  talking: number;
  completed: number;
  bySource: { label: string; count: number }[];
  calls: number;
  spoke: number;
  whatsapps: number;
  viewings: number;
  offers: number;
  /** Enquiries reached (call, WhatsApp or moved on) within 24 hours. */
  within24h: number;
  /** Enquiries in the window nobody has reached yet. */
  notReached: number;
  /** Median hours from enquiry to first contact, null when none reached. */
  medianHours: number | null;
  lost: { reason: string; count: number }[];
  parked: number;
};

const FIRST_TOUCH = new Set(['contact', 'status_change', 'auto_stage']);

function median(xs: number[]): number | null {
  if (xs.length === 0) {
    return null;
  }
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function computeNumbers(input: {
  since: Date;
  cards: NumbersCard[];
  activities: NumbersActivity[];
  lostReasons: string[];
  notNowReason: string;
}): PipelineNumbersResult {
  const { since, cards, activities, lostReasons, notNowReason } = input;
  const inWindow = activities.filter((a) => a.createdAt >= since);

  const newCards = cards.filter((c) => c.createdAt >= since);
  const sourceCounts = new Map<string, number>();
  for (const c of newCards) {
    sourceCounts.set(c.sourceLabel, (sourceCounts.get(c.sourceLabel) ?? 0) + 1);
  }

  const calls = inWindow.filter(
    (a) => a.action === 'contact' && a.detail?.startsWith('Called')
  );
  const spoke = calls.filter((a) => a.detail === 'Called, spoke to them');
  const whatsapps = inWindow.filter(
    (a) => a.action === 'contact' && a.detail === 'Opened WhatsApp'
  );
  const movedTo = (stage: string) =>
    inWindow.filter(
      (a) => a.action === 'status_change' && a.detail?.endsWith(`to ${stage}`)
    ).length;

  // Talking: a person moved the card there, or it moved itself (a booking,
  // an email or a reply). Counted once per card.
  const talkingCards = new Set(
    inWindow
      .filter(
        (a) =>
          a.action === 'auto_stage' ||
          (a.action === 'status_change' &&
            (a.detail?.endsWith('to contacted') ||
              a.detail?.includes('to Talking')))
      )
      .map((a) => a.dealId)
  );

  // Speed to lead: first touch after each enquiry card was made.
  const firstTouch = new Map<string, number>();
  for (const a of activities) {
    if (!FIRST_TOUCH.has(a.action)) {
      continue;
    }
    const t = a.createdAt.getTime();
    const prev = firstTouch.get(a.dealId);
    if (prev === undefined || t < prev) {
      firstTouch.set(a.dealId, t);
    }
  }
  const hours: number[] = [];
  let notReached = 0;
  for (const c of newCards.filter((x) => x.isEnquiry)) {
    const t = firstTouch.get(c.id);
    if (t === undefined || t < c.createdAt.getTime()) {
      notReached += t === undefined ? 1 : 0;
      continue;
    }
    hours.push((t - c.createdAt.getTime()) / 3_600_000);
  }

  const lostCounts = new Map<string, number>();
  let parked = 0;
  for (const r of lostReasons) {
    if (r === notNowReason) {
      parked += 1;
    } else {
      lostCounts.set(r, (lostCounts.get(r) ?? 0) + 1);
    }
  }

  const byCount = <K extends string>(m: Map<string, number>, key: K) =>
    [...m.entries()]
      .map(
        ([k, count]) =>
          ({ [key]: k, count }) as Record<K, string> & { count: number }
      )
      .sort((a, b) => b.count - a.count);

  const med = median(hours);
  return {
    enquiries: newCards.length,
    promised: newCards.filter((c) => c.isEnquiry).length,
    withPhone: newCards.filter((c) => c.hasPhone).length,
    talking: talkingCards.size,
    completed: movedTo('completed'),
    bySource: byCount(sourceCounts, 'label'),
    calls: calls.length,
    spoke: spoke.length,
    whatsapps: whatsapps.length,
    viewings: movedTo('valuation'),
    offers: movedTo('offer made'),
    within24h: hours.filter((h) => h <= 24).length,
    notReached,
    medianHours: med === null ? null : Math.round(med * 10) / 10,
    lost: byCount(lostCounts, 'reason'),
    parked,
  };
}

/** From here on the price is ours: what we offered, or agreed to pay. */
const OFFERED: ReadonlySet<DealStatus> = new Set([
  'offer_made',
  'under_offer',
  'exchanged',
]);

export type StageMoney = {
  key: DealStatus;
  label: string;
  sellers: number;
  /** How many of them have a price on their card. */
  priced: number;
  pence: number;
};

/**
 * What each stage adds up to. What the sellers hope for, until we have made
 * an offer: the figure on a card before then is only our own estimate, and
 * adding those to asking prices gave a total that meant nothing.
 */
export const stageMoney = (
  cards: {
    status: DealStatus;
    askingPricePence: number | null;
    ourOfferPence: number | null;
  }[]
): StageMoney[] =>
  STAGES.map(({ key, label }) => {
    const here = cards.filter((c) => c.status === key);
    const prices = here
      .map((c) => (OFFERED.has(key) ? c.ourOfferPence : c.askingPricePence))
      .filter((p): p is number => p !== null && p > 0);
    return {
      key,
      label,
      sellers: here.length,
      priced: prices.length,
      pence: prices.reduce((sum, p) => sum + p, 0),
    };
  });
