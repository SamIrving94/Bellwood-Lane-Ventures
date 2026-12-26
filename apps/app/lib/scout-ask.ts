import { ukDay } from './uk-time';

/**
 * What somebody asked Scout to show, kept in the page's address so that
 * Back, a refresh and a shared link all come to the same list. Pure, used on
 * the server and in the browser, and tested (__tests__/scout-ask.test.ts).
 */

export type ScoutStatus =
  | 'new'
  | 'shortlisted'
  | 'watching'
  | 'passed'
  | 'converted';

/** The tabs. `status` null is every one of them. */
export const SCOUT_LISTS = [
  { key: 'new', title: 'New', status: 'new' },
  { key: 'shortlist', title: 'Shortlist', status: 'shortlisted' },
  { key: 'watching', title: 'Watching', status: 'watching' },
  { key: 'passed', title: 'Passed', status: 'passed' },
  { key: 'all', title: 'All', status: null },
] as const;
export type ListKey = (typeof SCOUT_LISTS)[number]['key'];

export const SCORES = [
  { key: 'strong', title: 'Strong', verdict: 'STRONG' },
  { key: 'viable', title: 'Viable', verdict: 'VIABLE' },
  { key: 'thin', title: 'Thin', verdict: 'THIN' },
] as const;
export type ScoreKey = (typeof SCORES)[number]['key'];

const starts =
  (...with_: string[]) =>
  (source: string) =>
    with_.some((s) => source.startsWith(s));

/** Where the scout looked. A source that fits none is only in "Anywhere". */
export const PLACES = [
  { key: 'market', title: 'For sale now', is: starts('propertydata_') },
  {
    key: 'probate',
    title: 'Probate notices',
    is: (source: string) => source === 'gazette' || source === 'hmcts_probate',
  },
  {
    key: 'planning',
    title: 'Planning',
    is: starts('planning_', 'brownfield_register'),
  },
  { key: 'shared', title: 'Shared houses', is: starts('hmo_') },
  {
    key: 'company',
    title: 'Companies in trouble',
    is: starts('companies_house_', 'gazette_receivership'),
  },
  { key: 'lease', title: 'Short leases', is: starts('short_lease') },
] as const;
export type PlaceKey = (typeof PLACES)[number]['key'];

export type ScoutAsk = {
  list: ListKey;
  /** Best score first. Otherwise newest first. */
  best: boolean;
  score: ScoreKey | null;
  place: PlaceKey | null;
  /** Only prime homes and whole blocks: our own book. */
  prime: boolean;
  /** Only the ones we have put a figure on, or only the ones we have not. */
  valued: boolean | null;
  /** How many to show. Grows by STEP. */
  show: number;
  /** On a home's page: going through them one at a time, so each answer moves on. */
  one?: boolean;
};

/** Enough for a good look, and light enough for a phone on 4G. */
export const STEP = 30;
const MOST = 600;

type Params = Record<string, string | string[] | undefined>;

/** Links from before Dec 2026 used one word for every kind of filter. */
const OLD_LINKS: Record<string, Partial<ScoutAsk>> = {
  STRONG: { list: 'new', score: 'strong' },
  VIABLE: { list: 'new', score: 'viable' },
  primeblock: { list: 'all', prime: true },
};

const keyIn = <T extends { key: string }>(
  list: readonly T[],
  value: string | undefined
): T['key'] | null => list.find((x) => x.key === value)?.key ?? null;

const VALUED: Record<string, boolean> = { '1': true, '0': false };

/** The address, read. Anything it does not know is left out. */
export function readAsk(params: Params): ScoutAsk {
  const one = (name: string) => {
    const v = params[name];
    return Array.isArray(v) ? v[0] : v;
  };
  const show = Number(one('show'));
  return {
    list: keyIn(SCOUT_LISTS, one('filter')) ?? 'new',
    best: one('sort') === 'best',
    score: keyIn(SCORES, one('score')),
    place: keyIn(PLACES, one('from')),
    prime: one('prime') === '1',
    valued: VALUED[one('valued') ?? ''] ?? null,
    show:
      Number.isInteger(show) && show > STEP
        ? Math.min(Math.ceil(show / STEP) * STEP, MOST)
        : STEP,
    ...(one('one') === '1' && { one: true }),
    ...OLD_LINKS[one('filter') ?? ''],
  };
}

/** The same, written. Only what differs from the plain list is in it. */
function askWords(ask: ScoutAsk): string {
  const q = new URLSearchParams();
  const put = (name: string, value: string | false | null) => {
    if (value) {
      q.set(name, value);
    }
  };
  put('filter', ask.list !== 'new' && ask.list);
  put('sort', ask.best && 'best');
  put('score', ask.score);
  put('from', ask.place);
  put('prime', ask.prime && '1');
  put('valued', ask.valued !== null && (ask.valued ? '1' : '0'));
  put('show', ask.show > STEP && String(ask.show));
  const words = q.toString();
  return words ? `?${words}` : '';
}

export const askHref = (ask: ScoutAsk): string => `/leads${askWords(ask)}`;

/** A home's own page, which remembers the list it was opened from. */
export const homeHref = (id: string, ask: ScoutAsk): string => {
  const words = askWords(ask);
  const one = ask.one ? `${words ? '&' : '?'}one=1` : '';
  return `/leads/${id}${words}${one}`;
};

const NOT_A_HOME = new Set(['calibration', 'scorer-config', 'export']);

/** Whose page this is, from its address. Null for any other page. */
export function homeAt(pathname: string): string | null {
  const id = /^\/leads\/([^/]+)$/.exec(pathname)?.[1];
  return id && !NOT_A_HOME.has(id) ? id : null;
}

/** Nothing picked in "Sort and filter". */
export const PLAIN = {
  best: false,
  score: null,
  place: null,
  prime: false,
  valued: null,
} satisfies Partial<ScoutAsk>;

/** How the two are said, in the picker and on the chip that takes it off. */
export const valuedWords = (valued: boolean): string =>
  valued ? 'Already valued' : 'Not valued yet';

/** What is picked, each with the way to take it off again. */
export function picked(ask: ScoutAsk): { title: string; off: ScoutAsk }[] {
  const without = (part: Partial<ScoutAsk>) => ({
    ...ask,
    ...part,
    show: STEP,
  });
  const out: { title: string; off: ScoutAsk }[] = [];
  if (ask.best) {
    out.push({ title: 'Best score first', off: without({ best: false }) });
  }
  const score = SCORES.find((s) => s.key === ask.score);
  if (score) {
    out.push({ title: score.title, off: without({ score: null }) });
  }
  const place = PLACES.find((p) => p.key === ask.place);
  if (place) {
    out.push({ title: place.title, off: without({ place: null }) });
  }
  if (ask.prime) {
    out.push({ title: 'Prime and blocks', off: without({ prime: false }) });
  }
  if (ask.valued !== null) {
    out.push({
      title: valuedWords(ask.valued),
      off: without({ valued: null }),
    });
  }
  return out;
}

type Placed = { id: string; createdAt: Date; leadScore: number };

/**
 * The order they are shown in. Newest day first, and the best of each day on
 * top: a scout run finds a hundred within a minute, and which of those came
 * first means nothing. Or the best of all of them first.
 */
export function inOrder<T extends Placed>(homes: T[], best: boolean): T[] {
  const placed = homes.map((home) => ({ home, day: ukDay(home.createdAt) }));
  return placed
    .sort(
      (a, b) =>
        (best ? 0 : b.day.localeCompare(a.day)) ||
        b.home.leadScore - a.home.leadScore ||
        b.home.createdAt.getTime() - a.home.createdAt.getTime() ||
        b.home.id.localeCompare(a.home.id)
    )
    .map(({ home }) => home);
}

/** How many homes are alike in all the ways the page can sort them by. */
export type Cell = {
  status: string;
  source: string;
  verdict: string;
  prime: boolean;
  valued: boolean;
  count: number;
};

const fits = (cell: Cell, ask: ScoutAsk): boolean => {
  const status = SCOUT_LISTS.find((l) => l.key === ask.list)?.status ?? null;
  const verdict = SCORES.find((s) => s.key === ask.score)?.verdict;
  const place = PLACES.find((p) => p.key === ask.place);
  return (
    (status === null || cell.status === status) &&
    (!verdict || cell.verdict === verdict) &&
    (!place || place.is(cell.source)) &&
    (!ask.prime || cell.prime) &&
    (ask.valued === null || cell.valued === ask.valued)
  );
};

/** How many homes an ask would show, without going back to the database. */
export const countFor = (cells: readonly Cell[], ask: ScoutAsk): number =>
  cells.reduce((n, cell) => (fits(cell, ask) ? n + cell.count : n), 0);

/** The sources that belong to a place, out of the ones there are. */
export const sourcesFor = (
  cells: readonly Cell[],
  place: PlaceKey
): string[] => {
  const is = PLACES.find((p) => p.key === place)?.is;
  return [...new Set(cells.map((c) => c.source))].filter((s) => is?.(s));
};
