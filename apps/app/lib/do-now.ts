import type { DealStatus } from '@repo/database';
import { type CardFlag, cardFlag } from './pipeline-stages';

export type DoNowCard = {
  id: string;
  status: DealStatus;
  stageEnteredAt: Date;
  nextStepAt: Date | null;
  sellerName: string | null;
  address: string;
  postcode: string;
};

export type DoNowItem = { card: DoNowCard; flag: CardFlag };

const RANK: Record<CardFlag['tone'], number> = { red: 0, amber: 1, green: 2 };

/**
 * The sellers who need a person today: new enquiries not yet called, overdue
 * next steps, cards with no next step, then parked sellers due a check-in.
 *
 * One function for the "Do now" list, the Today heading and the red badge,
 * so the three can never disagree (founder, 24 Dec 2026: the badge said 47,
 * the heading 20 and the list 19).
 */
export function doNowItems(
  cards: DoNowCard[],
  checkIns: DoNowCard[] = []
): DoNowItem[] {
  const due = checkIns.map((card) => ({
    card,
    flag: { tone: 'amber', text: 'Check in now' } as CardFlag,
  }));
  return (
    cards
      .map((card) => ({ card, flag: cardFlag(card) }))
      .filter((x): x is DoNowItem => x.flag !== null)
      // New enquiries first (speed to lead), then by tone.
      .sort((a, b) => {
        const na = a.card.status === 'new_lead' ? 0 : 1;
        const nb = b.card.status === 'new_lead' ? 0 : 1;
        if (na !== nb) {
          return na - nb;
        }
        return RANK[a.flag.tone] - RANK[b.flag.tone];
      })
      .concat(due)
  );
}
