// @vitest-environment node
/**
 * /cron/avm-backtest with the database faked in memory.
 *
 * Locks down the order that keeps the monthly reading safe: the reading,
 * the founder card and the heartbeat are stored FIRST, and the model's read
 * of the worst misses is added last. A model that fails, or is not
 * connected, costs the month nothing.
 */
import { beforeEach, describe, expect, test, vi } from 'vitest';

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  matched: [] as Row[],
  events: [] as { id: string; payload: Row }[],
  cards: [] as Row[],
  heartbeats: [] as string[],
  log: [] as string[],
}));
const model = vi.hoisted(() => ({
  hasProvider: true,
  answer: null as unknown,
  throws: false,
  calls: 0,
}));

vi.mock('server-only', () => ({}));
vi.mock('@/env', () => ({ env: { CRON_SECRET: 'cron-secret' } }));
vi.mock('@repo/ai/claude', () => ({
  CLAUDE_SONNET: 'claude-sonnet-4-5',
  hasLlmProvider: () => model.hasProvider,
  callClaudeForObject: () => {
    model.calls += 1;
    db.log.push('model');
    if (model.throws) {
      return Promise.reject(new Error('model down'));
    }
    return Promise.resolve(model.answer);
  },
}));
vi.mock('@repo/property-data/src/hmlr', () => ({
  fetchPricePaidWithAddresses: () => Promise.resolve([]),
}));
vi.mock('../app/cron/_lib/heartbeat', () => ({
  recordCronHeartbeat: (name: string) => {
    db.heartbeats.push(name);
    db.log.push('heartbeat');
    return Promise.resolve();
  },
}));
vi.mock('@repo/database', () => ({
  Prisma: {},
  database: {
    deal: { findMany: () => Promise.resolve([]) },
    avmSnapshot: {
      findMany: ({ where }: { where: { matchStatus: string } }) =>
        Promise.resolve(where.matchStatus === 'matched' ? db.matched : []),
      groupBy: () =>
        Promise.resolve([
          { matchStatus: 'matched', _count: { _all: db.matched.length } },
        ]),
      update: () => Promise.resolve(),
    },
    agentEvent: {
      create: ({ data }: { data: { payload: Row } }) => {
        const event = {
          id: `evt_${db.events.length + 1}`,
          payload: data.payload,
        };
        db.events.push(event);
        db.log.push('event');
        return Promise.resolve(event);
      },
      update: ({
        where,
        data,
      }: {
        where: { id: string };
        data: { payload: Row };
      }) => {
        const event = db.events.find((e) => e.id === where.id);
        if (event) {
          event.payload = data.payload;
        }
        db.log.push('event-read');
        return Promise.resolve(event);
      },
    },
    founderAction: {
      upsert: ({ create }: { create: Row }) => {
        db.cards.push(create);
        db.log.push('card');
        return Promise.resolve(create);
      },
    },
  },
}));

import { GET } from '../app/cron/avm-backtest/route';

/** 42 matched appraisals: 30 close houses, 12 unsized flats, 10 far too high. */
const seed = () => {
  const rows: Row[] = [];
  const base = {
    appraisedAt: new Date('2026-03-01T08:00:00Z'),
    soldDate: new Date('2026-07-10T00:00:00Z'),
    lowPence: null,
    highPence: null,
    source: 'scout_lead',
    engineVersion: 'abc1234',
  };
  for (let i = 0; i < 30; i++) {
    rows.push({
      ...base,
      id: `house_${i}`,
      postcode: 'SW16 4AB',
      comparableCount: 9,
      pointEstimatePence: i % 2 === 0 ? 31_200_000 : 28_800_000,
      soldPricePence: 30_000_000,
      confidenceLevel: 'high',
      propertyType: 'terraced',
      csaSource: 'distance',
      resultJson: { floorAreaSource: 'epc_uprn' },
    });
  }
  for (let i = 0; i < 12; i++) {
    rows.push({
      ...base,
      id: `flat_${i}`,
      postcode: 'M14 5AB',
      comparableCount: 2,
      pointEstimatePence: Math.round(
        20_000_000 * (i < 10 ? 1.3 + i * 0.02 : 1.01)
      ),
      soldPricePence: 20_000_000,
      confidenceLevel: 'low',
      propertyType: 'flat',
      csaSource: 'hmlr',
      resultJson: { floorAreaSource: null },
    });
  }
  return rows;
};

const call = () =>
  GET(
    new Request('https://api.test/cron/avm-backtest', {
      headers: { authorization: 'Bearer cron-secret' },
    })
  );

type Stored = {
  facts: { enough: boolean; worstN?: number; misses?: Row[] };
  read: { status: string; notes?: { title: string }[] };
};
const stored = () => db.events[0].payload.worstMisses as Stored;

beforeEach(() => {
  db.matched = seed();
  db.events = [];
  db.cards = [];
  db.heartbeats = [];
  db.log = [];
  model.hasProvider = true;
  model.answer = null;
  model.throws = false;
  model.calls = 0;
});

describe('/cron/avm-backtest: worst misses', () => {
  test('the reading, card and heartbeat are stored before the model is asked', async () => {
    model.answer = {
      notes: [
        {
          title: 'Flats with no verified size',
          reading: 'With no size the engine might lean on larger homes nearby.',
          test: 'Value unsized flats against sized flats only.',
          where: [
            { feature: 'propertyType', value: 'flat' },
            { feature: 'floorAreaSource', value: 'none' },
          ],
          refs: ['M1', 'M2', 'M3'],
        },
      ],
    };
    const res = await call();
    const body = (await res.json()) as { worstMissesRead: string };

    expect(db.log).toEqual([
      'event',
      'card',
      'heartbeat',
      'model',
      'event-read',
    ]);
    expect(body.worstMissesRead).toBe('done');
    expect(stored().facts.worstN).toBe(10);
    expect(stored().read.notes?.[0].title).toBe('Flats with no verified size');
    // The founder card names the strongest count.
    expect(String(db.cards[0].description)).toContain(
      'Worst misses: 10 of the 10'
    );
  });

  test('what is stored names a house by record id only', async () => {
    await call();
    const text = JSON.stringify(db.events[0].payload.worstMisses);
    expect(text).toContain('flat_9');
    expect(text).not.toContain('M14 5AB');
    expect(text).not.toContain('SW16');
  });

  test('a model that fails costs the month nothing', async () => {
    model.throws = true;
    const res = await call();
    const body = (await res.json()) as { ok: boolean; worstMissesRead: string };

    expect(body.ok).toBe(true);
    expect(body.worstMissesRead).toBe('failed');
    expect(db.heartbeats).toEqual(['avm-backtest']);
    expect(db.cards).toHaveLength(1);
    expect(stored().facts.misses).toHaveLength(10);
    expect(stored().read.status).toBe('failed');
  });

  test('no model connected: the counts are still stored', async () => {
    model.hasProvider = false;
    await call();
    expect(model.calls).toBe(0);
    expect(stored().facts.enough).toBe(true);
    expect(stored().read.status).toBe('no_provider');
  });

  test('too few matched sales: no list, no model call, no card line', async () => {
    db.matched = seed().slice(0, 12);
    await call();
    expect(model.calls).toBe(0);
    expect(stored()).toEqual({
      facts: { enough: false, n: 12, need: 30 },
      read: { status: 'too_few' },
    });
    expect(String(db.cards[0].description)).not.toContain('Worst misses');
    // Nothing changed after the first write, so the event is not rewritten.
    expect(db.log).not.toContain('event-read');
  });
});
