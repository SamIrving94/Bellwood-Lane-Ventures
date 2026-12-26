import { Prisma, database } from '@repo/database';
import { cache } from 'react';
import { pounds } from './money';
import {
  type Cell,
  SCORES,
  SCOUT_LISTS,
  type ScoutAsk,
  type ScoutStatus,
  countFor,
  sourcesFor,
} from './scout-ask';
import { SCOUT_RUN_WHERE } from './scout-runs';
import {
  type OutsideLink,
  VERDICTS,
  type Worth,
  bag,
  factsLine,
  homeAddress,
  number,
  outsideLink,
  risksOf,
  text,
  whyLook,
  worthLine,
  worthOf,
} from './scout-words';
import type { Tone } from './tone';
import { shortDay, ukDay, ukDayTitle } from './uk-time';

/** One scouted home, as its card on Scout needs it. Nothing more is sent. */
export type ScoutCard = {
  id: string;
  price: string | null;
  address: string;
  postcode: string;
  facts: string | null;
  photo: string | null;
  /** The two strongest reasons to look. */
  why: string[];
  risks: string[];
  worth: { line: string; good: boolean } | null;
  score: number;
  verdict: { word: string; tone: Tone };
  status: ScoutStatus;
  dealId: string | null;
  /** The day it was found, as a heading and as a few words. */
  day: { key: string; title: string; short: string };
  link: OutsideLink | null;
};

export type ScoutPage = {
  cards: ScoutCard[];
  /** How many there are of these, shown or not. */
  total: number;
  cells: Cell[];
  lastRun: Date | null;
};

/**
 * Every home counted by what the page can filter on. The words inside the
 * JSON are only looked at here, in the database: sending whole rows across to
 * count them was most of this page's wait.
 */
export const readCells = cache(
  () => database.$queryRaw<Cell[]>`
    SELECT
      "status",
      "source",
      "verdict"::text AS "verdict",
      ("track"::text <> 'volume') AS "prime",
      COALESCE(
        jsonb_typeof("rawPayload" #> '{avmFull,pointEstimatePence}') = 'number',
        false
      ) AS "valued",
      COUNT(*)::int AS "count"
    FROM "ScoutLead"
    GROUP BY 1, 2, 3, 4, 5
  `
);

/** When the scout last went looking, whether or not it found anything. */
export const readLastRun = cache(async (): Promise<Date | null> => {
  const run = await database.agentEvent.findFirst({
    where: SCOUT_RUN_WHERE,
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });
  return run?.createdAt ?? null;
});

function whereFor(ask: ScoutAsk, cells: Cell[]): Prisma.ScoutLeadWhereInput {
  const status = SCOUT_LISTS.find((l) => l.key === ask.list)?.status;
  const verdict = SCORES.find((s) => s.key === ask.score)?.verdict;
  return {
    ...(status && { status }),
    ...(verdict && { verdict }),
    ...(ask.place && { source: { in: sourcesFor(cells, ask.place) } }),
    ...(ask.prime && { track: { not: 'volume' } }),
    ...(ask.valued !== null && {
      rawPayload: {
        path: ['avmFull', 'pointEstimatePence'],
        // Never `NOT gt`: a home with no figure at all answers neither.
        ...(ask.valued ? { gt: 0 } : { equals: Prisma.AnyNull }),
      },
    }),
  };
}

/** At least this far under our figure before it is said in green. */
const WELL_UNDER = 10;

const worthFor = (worth: Worth | null): ScoutCard['worth'] =>
  worth && {
    line: worthLine(worth),
    good: (worth.under ?? 0) >= WELL_UNDER,
  };

const WHY_SHOWN = 2;

type Row = Prisma.ScoutLeadGetPayload<{ select: typeof SELECT }>;

const SELECT = {
  id: true,
  address: true,
  postcode: true,
  leadType: true,
  track: true,
  leadScore: true,
  verdict: true,
  status: true,
  source: true,
  convertedDealId: true,
  createdAt: true,
  rawPayload: true,
} satisfies Prisma.ScoutLeadSelect;

function toCard(row: Row, now: Date): ScoutCard {
  const pd = bag(bag(row.rawPayload).propertyData);
  const price = number(pd.pricePence);
  return {
    id: row.id,
    price: price ? pounds(price) : null,
    address: homeAddress(row.address, row.rawPayload),
    postcode: row.postcode,
    facts: factsLine(row.rawPayload),
    photo: text(pd.imageUrl),
    why: whyLook(row).slice(0, WHY_SHOWN),
    risks: risksOf(row.rawPayload),
    worth: worthFor(worthOf(row.rawPayload)),
    score: row.leadScore,
    verdict: VERDICTS[row.verdict] ?? VERDICTS.INSUFFICIENT_DATA,
    status: row.status as ScoutStatus,
    dealId: row.convertedDealId,
    day: {
      key: ukDay(row.createdAt),
      title: ukDayTitle(row.createdAt, now),
      short: shortDay(row.createdAt, now),
    },
    link: outsideLink(row.rawPayload),
  };
}

const orderFor = (ask: ScoutAsk): Prisma.ScoutLeadOrderByWithRelationInput[] =>
  ask.best
    ? [{ leadScore: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }]
    : [{ createdAt: 'desc' }, { leadScore: 'desc' }, { id: 'desc' }];

export type Around = {
  /** Counted from 1. */
  place: number;
  total: number;
  before: string | null;
  after: string | null;
};

/**
 * Where a home stands in the list it was opened from. A home we have since
 * decided on is no longer in "New", but it keeps its place there: the next
 * one is still the next one.
 */
export async function readAround(
  ask: ScoutAsk,
  id: string
): Promise<Around | null> {
  const inList = whereFor(ask, ask.place ? await readCells() : []);
  const ids = await database.scoutLead.findMany({
    // "All" asks for nothing, and an empty half of an OR matches nothing.
    where: Object.keys(inList).length > 0 ? { OR: [inList, { id }] } : {},
    orderBy: orderFor(ask),
    select: { id: true },
  });
  const at = ids.findIndex((row) => row.id === id);
  return at < 0
    ? null
    : {
        place: at + 1,
        total: ids.length,
        before: ids[at - 1]?.id ?? null,
        after: ids[at + 1]?.id ?? null,
      };
}

export async function readScout(ask: ScoutAsk): Promise<ScoutPage> {
  const [cells, lastRun] = await Promise.all([readCells(), readLastRun()]);
  const rows = await database.scoutLead.findMany({
    where: whereFor(ask, cells),
    orderBy: orderFor(ask),
    take: ask.show,
    select: SELECT,
  });
  const now = new Date();
  return {
    cards: rows.map((row) => toCard(row, now)),
    total: countFor(cells, ask),
    cells,
    lastRun,
  };
}
