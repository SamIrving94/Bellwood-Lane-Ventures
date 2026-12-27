/**
 * What somebody asked the Auctions page to show, kept in its address so that
 * Back and a refresh come to the same list. Pure, used on the server and in
 * the browser, and tested (__tests__/auctions.test.ts).
 */

export type LotStatus = 'new' | 'contacted' | 'passed';

/** The tabs. "Coming up" has not been to auction yet; the rest did not sell. */
export const LOT_LISTS = [
  { key: 'worth', title: 'Worth a call' },
  { key: 'unsold', title: 'All unsold' },
  { key: 'soon', title: 'Coming up' },
  { key: 'contacted', title: 'Contacted' },
  { key: 'passed', title: 'Passed' },
] as const;
export type LotList = (typeof LOT_LISTS)[number]['key'];

export const LOT_KINDS = [
  {
    key: 'house',
    title: 'Houses',
    types: ['terraced_house', 'semi_detached', 'detached'],
  },
  { key: 'flat', title: 'Flats', types: ['flat'] },
  { key: 'shop', title: 'Shops and offices', types: ['commercial'] },
  { key: 'land', title: 'Land', types: ['land'] },
  { key: 'other', title: 'Not sure', types: ['other'] },
] as const;
export type LotKind = (typeof LOT_KINDS)[number]['key'];

export const LOT_ORDERS = [
  { key: 'best', title: 'Best first' },
  { key: 'newest', title: 'Newest' },
  { key: 'cheapest', title: 'Cheapest' },
] as const;
export type LotOrder = (typeof LOT_ORDERS)[number]['key'];

/** In pounds. */
export const LIMITS = [100_000, 150_000, 200_000, 300_000, 500_000] as const;

export type AuctionAsk = {
  list: LotList;
  order: LotOrder;
  /** Only in the areas the scout looks in. */
  mine: boolean;
  kind: LotKind | null;
  /** The most it may cost, in pounds. */
  upTo: number | null;
  /** The start of a postcode: "M40". */
  at: string;
};

/** Nothing picked in "Sort and filter". */
export const PLAIN_LOTS = {
  order: 'best',
  mine: false,
  kind: null,
  upTo: null,
  at: '',
} satisfies Partial<AuctionAsk>;

/** What the page needs to know about a lot to put it in the right list. */
export type Sortable = {
  soon: boolean;
  status: LotStatus;
  worth: boolean;
  mine: boolean;
  type: string;
  pence: number | null;
  postcode: string;
  score: number;
  /** When we first saw it, as a time. */
  found: number;
};

const keyIn = <T extends { key: string }>(
  list: readonly T[],
  value: string | null
): T['key'] | null => list.find((x) => x.key === value)?.key ?? null;

const tidyStart = (text: string) =>
  text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 7);

/** The address, read. `start` is the list to open on when it names none. */
export function readLotAsk(q: URLSearchParams, start: LotList): AuctionAsk {
  const upTo = Number(q.get('to'));
  return {
    list: keyIn(LOT_LISTS, q.get('list')) ?? start,
    order: keyIn(LOT_ORDERS, q.get('sort')) ?? 'best',
    mine: q.get('mine') === '1',
    kind: keyIn(LOT_KINDS, q.get('kind')),
    upTo: LIMITS.find((l) => l === upTo) ?? null,
    at: tidyStart(q.get('at') ?? ''),
  };
}

/** The same, written. */
export function lotHref(ask: AuctionAsk): string {
  const q = new URLSearchParams({ list: ask.list });
  if (ask.order !== 'best') {
    q.set('sort', ask.order);
  }
  if (ask.mine) {
    q.set('mine', '1');
  }
  if (ask.kind) {
    q.set('kind', ask.kind);
  }
  if (ask.upTo) {
    q.set('to', String(ask.upTo));
  }
  if (ask.at) {
    q.set('at', ask.at);
  }
  return `/auctions?${q}`;
}

const inList = (lot: Sortable, list: LotList): boolean => {
  switch (list) {
    case 'soon':
      return lot.soon;
    case 'worth':
      return !lot.soon && lot.worth && lot.status === 'new';
    case 'unsold':
      return !lot.soon && lot.status === 'new';
    default:
      return !lot.soon && lot.status === list;
  }
};

/** Does this lot belong in what was asked for? One with no price always may. */
export function fitsAsk(lot: Sortable, ask: AuctionAsk): boolean {
  const kind = LOT_KINDS.find((k) => k.key === ask.kind);
  return (
    inList(lot, ask.list) &&
    (!ask.mine || lot.mine) &&
    (!kind || (kind.types as readonly string[]).includes(lot.type)) &&
    (!ask.upTo || lot.pence === null || lot.pence <= ask.upTo * 100) &&
    (!ask.at || tidyStart(lot.postcode).startsWith(ask.at))
  );
}

/** Lots coming up stay in the order of their sales, whatever was picked. */
export function inOrder<T extends Sortable>(lots: T[], ask: AuctionAsk): T[] {
  if (ask.list === 'soon') {
    return lots;
  }
  const best = (a: T, b: T) =>
    b.score - a.score || Number(b.mine) - Number(a.mine) || b.found - a.found;
  const by: Record<LotOrder, (a: T, b: T) => number> = {
    best,
    newest: (a, b) => b.found - a.found || best(a, b),
    cheapest: (a, b) =>
      (a.pence ?? Number.POSITIVE_INFINITY) -
        (b.pence ?? Number.POSITIVE_INFINITY) || best(a, b),
  };
  return [...lots].sort(by[ask.order]);
}

/** "£150,000". */
export const limitWords = (pounds: number): string =>
  `£${pounds.toLocaleString('en-GB')}`;

/** What is picked, each with the way to take it off again. */
export function pickedLots(
  ask: AuctionAsk
): { title: string; off: AuctionAsk }[] {
  const out: { title: string; off: AuctionAsk }[] = [];
  const add = (title: string, off: Partial<AuctionAsk>) =>
    out.push({ title, off: { ...ask, ...off } });
  const order = LOT_ORDERS.find((o) => o.key === ask.order);
  if (order && order.key !== 'best') {
    add(`${order.title} first`, { order: 'best' });
  }
  if (ask.mine) {
    add('My areas', { mine: false });
  }
  const kind = LOT_KINDS.find((k) => k.key === ask.kind);
  if (kind) {
    add(kind.title, { kind: null });
  }
  if (ask.upTo) {
    add(`Up to ${limitWords(ask.upTo)}`, { upTo: null });
  }
  if (ask.at) {
    add(`Postcode ${ask.at}`, { at: '' });
  }
  return out;
}
