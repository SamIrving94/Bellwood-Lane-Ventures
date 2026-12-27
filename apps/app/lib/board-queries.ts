import { database } from '@repo/database';
import { loadBackOn } from './away';
import { type BoardCard, boardLine, boardOrder, underName } from './board-card';
import { NO_CONTACT, needFor } from './needs-you';
import { NEED_CARD, loadNeedsYou, toNeedCard } from './needs-you-queries';
import { loadCardSummaries } from './pipeline-queries';
import { loadPeople } from './seller-cards';

/** Every open seller, in the order they sit in their column. */
export async function loadBoard(now: Date = new Date()): Promise<BoardCard[]> {
  const [deals, needs] = await Promise.all([
    database.deal.findMany({
      where: { status: { notIn: ['completed', 'rejected', 'withdrawn'] } },
      select: { ...NEED_CARD, askingPricePence: true, ourOfferPence: true },
    }),
    loadNeedsYou(),
  ]);
  const byId = new Map(deals.map((d) => [d.id, d]));
  const needOf = new Map(needs.items.map((n) => [n.card.id, n]));
  const cards = boardOrder(deals.map(toNeedCard), needs.items);
  const [{ people }, summaries, backOn] = await Promise.all([
    loadPeople(cards, (id) => needOf.get(id), now),
    loadCardSummaries(cards.map((c) => c.id)),
    loadBackOn(),
  ]);
  return cards.flatMap((card) => {
    const deal = byId.get(card.id);
    const person = people.get(card.id);
    if (!(deal && person)) {
      return [];
    }
    // When the list could not be read in full, the dates on the card still
    // say enough.
    const need =
      needOf.get(card.id) ??
      (needs.complete ? null : needFor(card, NO_CONTACT, now));
    return [
      {
        id: card.id,
        status: card.status,
        under: underName(person.place, deal),
        about: summaries.get(card.id) ?? null,
        line: boardLine(card, need, now, backOn),
        person,
      },
    ];
  });
}
