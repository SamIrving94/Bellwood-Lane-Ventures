import { notNowIds } from '@/lib/pipeline-queries';
import { NOT_NOW, stageLabel } from '@/lib/pipeline-stages';
import { cardName, dialable, threadPath } from '@/lib/seller-people';
import { type Prisma, database } from '@repo/database';
import { ADDRESS_NOT_GIVEN } from '@repo/database/pipeline';
import { outwardCode } from '@repo/push/message';

/**
 * Find a seller from a few letters: their name, address, postcode, phone or
 * email, in any order. One search, used by the Find box and the Pipeline, so
 * the two can never disagree about who is in the app.
 */

export type FoundSeller = {
  id: string;
  name: string;
  /** "9 Mill Lane, CT1 9ZZ", or just the postcode when there is no address. */
  place: string;
  /** "Talking", "Not now", "Lost". */
  stage: string;
  /** Lost, done or parked: shown after everyone who is still open. */
  closed: boolean;
  /** Where tapping them goes: what was said, or the card for a plain address. */
  href: string;
};

const CLOSED = new Set(['completed', 'rejected', 'withdrawn']);
const FULL_POSTCODE = /^([a-z]{1,2}\d[a-z\d]?)(\d[a-z]{2})$/i;

/** Every word must match something, so "hazel mill" finds Hazel on Mill Lane. */
export function searchWhere(q: string): Prisma.DealWhereInput {
  const digits = q.replace(/\D/g, '');
  // A number typed with or without its spaces, and with or without its 0.
  if (digits.length >= 6 && !/[a-z]/i.test(q)) {
    const last = digits.slice(-10).replace(/^0/, '');
    return {
      OR: [
        { sellerPhone: { contains: last } },
        { sellerPhone: { contains: `${last.slice(0, -6)} ${last.slice(-6)}` } },
      ],
    };
  }
  const words = q
    .split(/\s+/)
    .map((w) => w.replace(FULL_POSTCODE, '$1 $2'))
    .filter(Boolean)
    .slice(0, 6);
  return {
    AND: words.map((word) => {
      const has = { contains: word, mode: 'insensitive' as const };
      return {
        OR: [
          { sellerName: has },
          { postcode: has },
          { address: has },
          { sellerEmail: has },
        ],
      };
    }),
  };
}

const placeOf = (d: {
  sellerName: string | null;
  address: string;
  postcode: string;
}): string => {
  const address =
    d.sellerName && d.address !== ADDRESS_NOT_GIVEN ? d.address : null;
  const postcode = outwardCode(d.postcode) ? d.postcode : null;
  return [address, postcode].filter(Boolean).join(', ') || 'No address yet';
};

const FOUND = {
  id: true,
  status: true,
  sellerName: true,
  sellerPhone: true,
  sellerEmail: true,
  address: true,
  postcode: true,
} satisfies Prisma.DealSelect;

function toFound(
  d: Prisma.DealGetPayload<{ select: typeof FOUND }>,
  parked: Set<string>
): FoundSeller {
  const person = d.sellerName || dialable(d.sellerPhone) || d.sellerEmail;
  return {
    id: d.id,
    name: cardName(d),
    place: placeOf(d),
    stage: parked.has(d.id) ? NOT_NOW : stageLabel(d.status),
    closed: CLOSED.has(d.status),
    href: person ? threadPath(d.id) : `/deals/${d.id}`,
  };
}

const rank = (s: FoundSeller, q: string): number =>
  (s.name.toLowerCase().startsWith(q.toLowerCase()) ? 0 : 2) +
  (s.closed ? 1 : 0);

export async function findSellers(
  q: string,
  take = 50
): Promise<FoundSeller[]> {
  const [found, parked] = await Promise.all([
    database.deal.findMany({
      where: searchWhere(q),
      orderBy: { updatedAt: 'desc' },
      take,
      select: FOUND,
    }),
    notNowIds(),
  ]);
  const later = new Set(parked);
  return found
    .map((d) => toFound(d, later))
    .sort((a, b) => rank(a, q) - rank(b, q));
}

/** How far back to look for the last few: a busy morning on the phone. */
const LOOK_BACK = 80;

/** The sellers this person dealt with last, newest first. */
export async function lastSellers(
  userId: string | null,
  take = 5
): Promise<FoundSeller[]> {
  const touched = await database.dealActivity.findMany({
    where: { userId: userId ?? { not: null } },
    orderBy: { createdAt: 'desc' },
    take: LOOK_BACK,
    select: { dealId: true },
  });
  const ids = [...new Set(touched.map((t) => t.dealId))].slice(0, take);
  if (ids.length === 0) {
    return [];
  }
  const [deals, parked] = await Promise.all([
    database.deal.findMany({ where: { id: { in: ids } }, select: FOUND }),
    notNowIds(),
  ]);
  const later = new Set(parked);
  return deals
    .map((d) => toFound(d, later))
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}
