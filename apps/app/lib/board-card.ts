import type { DealStatus } from '@repo/database/generated/client';
import type { BackOn } from './days-off';
import { cutShort } from './inbox-thread';
import { pounds } from './money';
import {
  HOW_WAS_IT,
  type Need,
  type NeedCard,
  isLate,
  nextWords,
  waitedTooLong,
} from './needs-you';
import { isOfferSent } from './offer-label';
import { STAGES } from './pipeline-stages';
import type { SellerPerson } from './seller-people';
import { howLong } from './uk-time';

/**
 * What one card on the Pipeline says, and where it sits in its column. The
 * same rule as Home's list (needs-you.ts), so the two never disagree. Pure,
 * and tested (__tests__/board-card.test.ts).
 */

/** The dot beside the words. The words always say it too. */
export type Tone = 'bad' | 'warn' | 'good';

export type BoardLine = { text: string; tone: Tone | null };

export type BoardCard = {
  id: string;
  status: DealStatus;
  /** "CT1, asks £210,000". */
  under: string;
  /** Who they are, in a sentence, when we have one. */
  about: string | null;
  line: BoardLine;
  person: SellerPerson;
};

const HOUR = 60 * 60 * 1000;

/** A card has room for a few words. All of them are on the seller's page. */
const NOTE_MAX = 42;

/** We answer within 24 hours, so a new seller has a clock on them. */
function waiting(since: Date, now: Date, backOn: BackOn): BoardLine {
  const hours = (now.getTime() - since.getTime()) / HOUR;
  if (hours < 1 / 12) {
    return { text: 'Just in', tone: 'good' };
  }
  const text = `Waiting ${howLong(since, now)}`;
  if (hours < 1) {
    return { text, tone: 'good' };
  }
  return { text, tone: waitedTooLong(since, now, backOn) ? 'bad' : 'warn' };
}

/** Why they need somebody now, or what happens next when they do not. */
export function boardLine(
  card: NeedCard,
  need: Need | null,
  now: Date = new Date(),
  backOn: BackOn = null
): BoardLine {
  const nextStepNote =
    card.nextStepNote && cutShort(card.nextStepNote, NOTE_MAX);
  const words = { ...card, nextStepNote };
  // A time we agreed comes first, even with a message of theirs to answer.
  if (need?.due) {
    return {
      text: nextWords(words, { ...need, kind: 'today' }, now).line,
      tone: isLate(need.due, now) ? 'bad' : 'warn',
    };
  }
  if (need?.viewed) {
    return { text: HOW_WAS_IT, tone: 'warn' };
  }
  const { line } = nextWords(words, need, now);
  switch (need?.kind) {
    case 'wrote':
      return {
        text: need.by === 'call' ? 'Ring them back' : 'Reply to them',
        tone: 'bad',
      };
    case 'new':
      return waiting(card.stageEnteredAt, now, backOn);
    case 'late':
      // A date that went by was a promise. No date at all is only a gap.
      return { text: line, tone: need.at ? 'bad' : 'warn' };
    case 'today':
      return { text: line, tone: 'warn' };
    case 'letgo':
      return { text: `${need.tries} tries, no reply`, tone: 'warn' };
    default:
      return { text: line, tone: null };
  }
}

/**
 * Where they are, and the money. Until an offer is sent `ourOfferPence` is
 * our own working figure, so it is never shown as an offer (offer-label.ts).
 */
export function underName(
  place: string | null,
  deal: {
    status: DealStatus;
    askingPricePence: number | null;
    ourOfferPence: number | null;
  }
): string {
  const offer = isOfferSent(deal.status) ? deal.ourOfferPence : null;
  let money: string | null = null;
  if (offer) {
    money = `offered ${pounds(offer)}`;
  } else if (deal.askingPricePence) {
    money = `asks ${pounds(deal.askingPricePence)}`;
  }
  return [place ?? 'No address yet', money].filter(Boolean).join(', ');
}

/**
 * Home's order first, for everyone on it. Then whoever is booked soonest,
 * and last the ones with nothing booked, newest first.
 */
export function boardOrder(cards: NeedCard[], needs: Need[]): NeedCard[] {
  const place = new Map(needs.map((n, i) => [n.card.id, i]));
  const at = (card: NeedCard) =>
    card.nextStepAt?.getTime() ?? Number.POSITIVE_INFINITY;
  return [...cards].sort((a, b) => {
    const listed =
      (place.get(a.id) ?? needs.length) - (place.get(b.id) ?? needs.length);
    if (listed !== 0) {
      return listed;
    }
    // Two with no date would be infinity minus infinity.
    return at(a) === at(b)
      ? b.stageEnteredAt.getTime() - a.stageEnteredAt.getTime()
      : at(a) - at(b);
  });
}

const isStage = (key: string | undefined): key is DealStatus =>
  STAGES.some((s) => s.key === key);

/** The stage a phone shows: the one asked for, or the first with anyone in. */
export function stageToShow(
  asked: string | undefined,
  cards: { status: DealStatus }[]
): DealStatus {
  if (isStage(asked)) {
    return asked;
  }
  const first = STAGES.find((s) => cards.some((c) => c.status === s.key));
  return (first ?? STAGES[0]).key;
}
