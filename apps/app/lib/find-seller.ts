import { howNear, wordsOf } from '@/lib/near-name';
import { notNowIds } from '@/lib/pipeline-queries';
import { NOT_NOW, stageLabel } from '@/lib/pipeline-stages';
import {
  cardName,
  detailsPath,
  dialable,
  threadPath,
  wholePlace,
} from '@/lib/seller-people';
import { type Prisma, database } from '@repo/database';

/**
 * Find a seller from a few letters: their name, address, postcode, phone or
 * email, in any order. Or by somebody else on the sale: people ring and say
 * "it is Patricia Lowe", and she is the solicitor. When nothing matches as it
 * was typed, the nearest names are offered ("Did you mean").
 */

export type FoundSeller = {
  id: string;
  name: string;
  /** "9 Mill Lane, CT1 9ZZ", or who else on the sale it was that matched. */
  under: string;
  /** "Talking", "Not now", "Closed". */
  stage: string;
  /** Closed or parked: shown after everyone who is still open. */
  closed: boolean;
  /** Where tapping them goes: what was said, or the card for a plain address. */
  href: string;
};

export type Found = {
  sellers: FoundSeller[];
  /** Nobody matched, and these are close. */
  near: boolean;
};

const CLOSED = new Set(['completed', 'rejected', 'withdrawn']);
const FULL_POSTCODE = /^([a-z]{1,2}\d[a-z\d]?)(\d[a-z]{2})$/i;
const LETTERS = /\p{L}/u;
const NOT_DIGITS = /\D/g;
const SPACES = /\s+/;
const FIRST_ZERO = /^0/;

/** "Ends in 0123", read off a missed call. */
const LAST_DIGITS = /^\d{3,}$/;
/** From here on it is a phone number, however it is spaced. */
const PHONE_DIGITS = 6;
const MOST_WORDS = 6;
/** Not the ones we wrote: "Ant" is not who a home belongs to. */
const THEIRS = 'inbound';

/** These mean "anything" to the database, and here they are only letters. */
const WILD = /[\\%_]/g;

const has = (text: string) => ({
  contains: text.replace(WILD, '\\$&'),
  mode: 'insensitive' as const,
});

/** Every word must match something, so "hazel mill" finds Hazel on Mill Lane. */
export function searchWhere(q: string): Prisma.DealWhereInput {
  const digits = q.replace(NOT_DIGITS, '');
  // With or without its spaces, and with or without its first 0.
  if (digits.length >= PHONE_DIGITS && !LETTERS.test(q)) {
    const last = digits.slice(-10).replace(FIRST_ZERO, '');
    const ways = [last, `${last.slice(0, -6)} ${last.slice(-6)}`].map(
      (contains) => ({ contains })
    );
    return {
      OR: ways.flatMap((number) => [
        { sellerPhone: number },
        { solicitorPhone: number },
        { enquiryLinks: { some: { quoteRequest: { contactPhone: number } } } },
      ]),
    };
  }
  const words = q
    .split(SPACES)
    .map((w) => w.replace(FULL_POSTCODE, '$1 $2'))
    .filter(Boolean)
    .slice(0, MOST_WORDS);
  return {
    AND: words.map((word) => ({
      OR: [
        { sellerName: has(word) },
        { postcode: has(word) },
        { address: has(word) },
        { sellerEmail: has(word) },
        ...(LAST_DIGITS.test(word)
          ? [{ sellerPhone: { endsWith: word } }]
          : []),
        // Everybody else on the sale.
        { solicitorName: has(word) },
        { solicitorFirm: has(word) },
        { emails: { some: { direction: THEIRS, fromName: has(word) } } },
        {
          enquiryLinks: {
            some: {
              quoteRequest: {
                OR: [{ contactName: has(word) }, { firmName: has(word) }],
              },
            },
          },
        },
      ],
    })),
  };
}

const BASIC = {
  id: true,
  status: true,
  sellerName: true,
  sellerPhone: true,
  sellerEmail: true,
  address: true,
  postcode: true,
} satisfies Prisma.DealSelect;

/** More people than ever write about one home. */
const MOST_WRITERS = 20;

const WITH_OTHERS = {
  ...BASIC,
  solicitorName: true,
  solicitorFirm: true,
  enquiryLinks: {
    select: {
      quoteRequest: {
        select: { source: true, contactName: true, firmName: true },
      },
    },
  },
  emails: {
    where: { direction: THEIRS, fromName: { not: null } },
    distinct: ['fromName'],
    select: { fromName: true },
    take: MOST_WRITERS,
  },
} satisfies Prisma.DealSelect;

type Basic = Prisma.DealGetPayload<{ select: typeof BASIC }>;
type WithOthers = Prisma.DealGetPayload<{ select: typeof WITH_OTHERS }>;

const inWords = (...parts: (string | null)[]) =>
  parts.filter(Boolean).join(', ');

/** Everybody on the sale but the seller, and how to say who each one is. */
const othersOn = (deal: WithOthers) =>
  [
    {
      who: inWords(deal.solicitorName, deal.solicitorFirm),
      say: (who: string) => `Solicitor: ${who}`,
    },
    ...deal.enquiryLinks.map(({ quoteRequest: from }) => ({
      who: inWords(from.contactName, from.firmName),
      say: (who: string) =>
        from.source.startsWith('agent') ? `Agent: ${who}` : `Form from ${who}`,
    })),
    ...deal.emails.map(({ fromName }) => ({
      who: fromName ?? '',
      say: (who: string) => `${who} wrote to us about it`,
    })),
  ].filter(({ who }) => who);

/**
 * Who it was, when it was not the seller: "Solicitor: Patricia Lowe". Null
 * when the seller's own card has every word.
 */
export function whoElse(deal: WithOthers, q: string): string | null {
  const own = [
    deal.sellerName,
    deal.address,
    deal.postcode,
    deal.sellerEmail,
    deal.sellerPhone,
  ]
    .join(' ')
    .toLowerCase();
  const missing = q
    .toLowerCase()
    .split(SPACES)
    .filter((word) => word && !own.includes(word));
  // A postcode typed in one piece, or a phone number.
  if (missing.length === 0 || !missing.some((w) => LETTERS.test(w))) {
    return null;
  }
  const match = othersOn(deal).find(({ who }) =>
    missing.some((word) => who.toLowerCase().includes(word))
  );
  return match ? match.say(match.who) : null;
}

function toFound(
  d: Basic,
  parked: Set<string>,
  matched: string | null = null
): FoundSeller {
  const person = d.sellerName || dialable(d.sellerPhone) || d.sellerEmail;
  return {
    id: d.id,
    name: cardName(d),
    under: matched ?? wholePlace(d) ?? 'No address yet',
    stage: parked.has(d.id) ? NOT_NOW : stageLabel(d.status),
    closed: CLOSED.has(d.status),
    href: person ? threadPath(d.id) : detailsPath(d.id),
  };
}

/** Far more sellers than we have. */
const EVERYBODY = 5000;
const A_FEW = 5;
/** With less than this typed, anything is near. */
const ENOUGH = 3;

type Near = { deal: WithOthers; off: number; matched: string | null };

/** How far this one is from what was typed. Null when it is not near. */
export function nearOne(deal: WithOthers, typed: string[]): Near | null {
  const own = wordsOf([deal.sellerName, deal.address, deal.postcode].join(' '));
  const closed = Number(CLOSED.has(deal.status));
  const off = howNear(typed, own);
  if (off !== null) {
    return { deal, off: off + closed, matched: null };
  }
  for (const { who, say } of othersOn(deal)) {
    const far = howNear(typed, [...own, ...wordsOf(who)]);
    if (far !== null) {
      return { deal, off: far + 1 + closed, matched: say(who) };
    }
  }
  return null;
}

/**
 * Compares with every seller, so only once nobody matched as it was typed.
 * Never for a number: one digit out is somebody else.
 */
async function nearest(q: string): Promise<Near[]> {
  const typed = wordsOf(q);
  if (q.length < ENOUGH || !LETTERS.test(q)) {
    return [];
  }
  const all = await database.deal.findMany({
    orderBy: { updatedAt: 'desc' },
    take: EVERYBODY,
    select: WITH_OTHERS,
  });
  return all
    .map((deal) => nearOne(deal, typed))
    .filter((near) => near !== null)
    .sort((a, b) => a.off - b.off)
    .slice(0, A_FEW);
}

export async function findSellers(q: string, take = 8): Promise<Found> {
  const [exact, parkedIds] = await Promise.all([
    database.deal.findMany({
      where: searchWhere(q),
      orderBy: { updatedAt: 'desc' },
      take: take * 2,
      select: WITH_OTHERS,
    }),
    notNowIds(),
  ]);
  const parked = new Set(parkedIds);
  if (exact.length === 0) {
    const close = await nearest(q);
    return {
      sellers: close.map((n) => toFound(n.deal, parked, n.matched)),
      near: close.length > 0,
    };
  }
  const start = q.toLowerCase();
  const rank = (s: FoundSeller, matched: string | null) =>
    (s.name.toLowerCase().startsWith(start) ? 0 : 2) +
    (matched ? 2 : 0) +
    Number(s.closed);
  const sellers = exact
    .map((d) => {
      const matched = whoElse(d, q);
      const seller = toFound(d, parked, matched);
      return { seller, rank: rank(seller, matched) };
    })
    .sort((a, b) => a.rank - b.rank)
    .slice(0, take)
    .map(({ seller }) => seller);
  return { sellers, near: false };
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
    database.deal.findMany({ where: { id: { in: ids } }, select: BASIC }),
    notNowIds(),
  ]);
  const later = new Set(parked);
  return deals
    .map((d) => toFound(d, later))
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}
