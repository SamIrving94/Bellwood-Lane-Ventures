// @vitest-environment node
/**
 * /cron/auction-unsold-photos with the database faked in memory, the lot
 * page served from saved real pages, and the photo reader stubbed.
 *
 * Locks down: only Worth a call homes are read, each once; a page that
 * will not load is tried again later and never stored as a condition; the
 * heartbeat is written only when the job really read something (or had
 * nothing to do); nothing is fetched before the tables exist.
 */
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, test, vi } from 'vitest';

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  lots: [] as Row[],
  details: [] as Row[],
  reads: new Map<string, Row>(),
  settings: new Map<string, unknown>(),
  tableMissing: false,
}));
const net = vi.hoisted(() => ({
  pageDown: false,
  requests: [] as string[],
}));
const ai = vi.hoisted(() => ({
  hasKey: true,
  screened: [] as Array<{ ref: string; photoUrls: string[] }>,
  fail: false,
}));

vi.mock('server-only', () => ({}));
vi.mock('@/env', () => ({ env: { CRON_SECRET: 'cron-secret' } }));
vi.mock('@repo/observability/log', () => ({
  log: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
vi.mock('@repo/ai/claude', () => ({
  CLAUDE_SONNET: 'test-model',
  callClaudeWithMeta: vi.fn(),
  hasLlmProvider: () => ai.hasKey,
}));
vi.mock('@repo/auctions', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    screenPropertyCondition: async (input: {
      ref: string;
      photoUrls: string[];
    }) => {
      ai.screened.push(input);
      return ai.fail
        ? null
        : {
            conditionScore: 5,
            condition: 'tired',
            flags: ['no_kitchen'],
            rationale: 'Kitchen stripped out.',
            photoCount: Math.min(10, input.photoUrls.length),
            confidence: 0.8,
            modelUsed: 'test-model',
          };
    },
  };
});
vi.mock('@repo/database', () => ({
  database: {
    unsoldAuctionLot: { findMany: async () => db.lots },
    unsoldLotDetail: { findMany: async () => db.details },
    photoConditionRead: {
      findMany: async () => {
        if (db.tableMissing) {
          throw Object.assign(new Error('no table'), { code: 'P2021' });
        }
        return [...db.reads.values()];
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { subject_subjectId: { subjectId: string } };
        create: Row;
        update: Row;
      }) => {
        const id = where.subject_subjectId.subjectId;
        const had = db.reads.get(id);
        db.reads.set(id, had ? { ...had, ...update } : { ...create });
      },
    },
    setting: {
      upsert: async ({
        where,
        create,
      }: {
        where: { key: string };
        create: { value: unknown };
      }) => {
        db.settings.set(where.key, create.value);
      },
    },
  },
}));

const fixture = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8');
// A real lot page (text) with the real photo carousel of another lot.
const LOT_PAGE =
  fixture(
    '../../../packages/auctions/src/__tests__/fixtures/auction-house-lot-154971-2026-12-13.html'
  ) +
  fixture(
    '../../../packages/auctions/src/__tests__/fixtures/auction-house-lot-photos-154721-2026-12-13.html'
  );

vi.stubGlobal('fetch', (async (input: string | URL) => {
  const url = String(input);
  net.requests.push(url);
  if (url.includes('/auction/lot/')) {
    return net.pageDown
      ? new Response('', { status: 503 })
      : new Response(LOT_PAGE);
  }
  return new Response('', { status: 404 });
}) as unknown as typeof fetch);

const { POST } = await import('../app/cron/auction-unsold-photos/route');

const run = async () => {
  const res = await POST(
    new Request('http://localhost/cron/auction-unsold-photos', {
      method: 'POST',
      headers: { authorization: 'Bearer cron-secret' },
    })
  );
  return { status: res.status, body: await res.json() };
};

const NOW = new Date();
const lot = (over: Row): Row => ({
  id: 'ross-dec',
  sourceHouse: 'auction_house_uk',
  address: '18 Sample Way, Luton, LU1 4DD',
  postcode: 'LU1 4DD',
  propertyType: 'semi_detached',
  summary: '3 Bed Semi-Detached House',
  guidePriceMinPence: 25_000_000,
  availablePricePence: null,
  auctionDate: new Date(NOW.getTime() - 4 * 86_400_000),
  lotUrl: 'https://www.auctionhouse.co.uk/london/auction/lot/1',
  firstSeenAt: NOW,
  goneAt: null,
  ...over,
});
/** Vacant, needs work, freehold, failed twice with a cut: Worth a call. */
const worthACall = () => {
  db.lots = [
    lot({}),
    lot({
      id: 'ross-nov',
      auctionDate: new Date(NOW.getTime() - 18 * 86_400_000),
      guidePriceMinPence: 30_000_000,
    }),
  ];
  db.details = [
    {
      lotId: 'ross-dec',
      tenure: 'Freehold',
      signals: ['vacant', 'needs_work'],
      pageGone: false,
      localSales: { medianPence: 40_000_000, count: 40 },
    },
  ];
};
const heartbeatWritten = () =>
  [...db.settings.keys()].some((key) => key.includes('auction-unsold-photos'));

beforeEach(() => {
  db.lots = [];
  db.details = [];
  db.reads.clear();
  db.settings.clear();
  db.tableMissing = false;
  net.pageDown = false;
  net.requests = [];
  ai.hasKey = true;
  ai.screened = [];
  ai.fail = false;
});

describe('/cron/auction-unsold-photos', () => {
  test('reads up to ten photos of a Worth a call home, once', async () => {
    worthACall();
    const { body } = await run();
    expect(body).toMatchObject({ success: true, read: 1, failed: 0 });
    expect(ai.screened).toHaveLength(1);
    // All 16 carousel photos are offered; the reader samples ten of them.
    expect(ai.screened[0].photoUrls).toHaveLength(16);
    expect(db.reads.get('ross-dec')).toMatchObject({
      subject: 'unsold_lot',
      outcome: 'read',
      condition: 'tired',
      flags: ['no_kitchen'],
      photosRead: 10,
      photosFound: 16,
      attempts: 1,
    });
    expect(heartbeatWritten()).toBe(true);

    // The next morning it is not read again.
    ai.screened = [];
    net.requests = [];
    const again = await run();
    expect(again.body).toMatchObject({ read: 0, due: 0 });
    expect(net.requests).toEqual([]);
    expect(ai.screened).toEqual([]);
  });

  test('a home that is not Worth a call is never fetched', async () => {
    db.lots = [lot({ summary: 'Garage', propertyType: 'other' })];
    const { body } = await run();
    expect(body).toMatchObject({ success: true, due: 0 });
    expect(net.requests).toEqual([]);
    // Nothing was due: the job did its work.
    expect(heartbeatWritten()).toBe(true);
  });

  test('a page that will not load stores no condition and no heartbeat', async () => {
    worthACall();
    net.pageDown = true;
    const { body } = await run();
    expect(body).toMatchObject({ success: false, failed: 1 });
    expect(db.reads.get('ross-dec')).toMatchObject({
      outcome: 'failed',
      condition: null,
      attempts: 1,
    });
    expect(ai.screened).toEqual([]);
    expect(heartbeatWritten()).toBe(false);

    // Tried again the next morning.
    net.pageDown = false;
    const again = await run();
    expect(again.body).toMatchObject({ read: 1 });
    expect(db.reads.get('ross-dec')).toMatchObject({
      outcome: 'read',
      attempts: 2,
    });
  });

  test('a reader that answers nothing is a failure, not a guess', async () => {
    worthACall();
    ai.fail = true;
    const { body } = await run();
    expect(body).toMatchObject({ success: false, failed: 1 });
    expect(db.reads.get('ross-dec')).toMatchObject({
      outcome: 'failed',
      condition: null,
      photosFound: 16,
    });
  });

  test('fetches nothing before the table exists', async () => {
    worthACall();
    db.tableMissing = true;
    const { body } = await run();
    expect(body.skipped).toBe(true);
    expect(body.reason).toContain('pnpm migrate');
    expect(net.requests).toEqual([]);
    expect(heartbeatWritten()).toBe(false);
  });

  test('without a model key it reads nothing and says why', async () => {
    worthACall();
    ai.hasKey = false;
    const { body } = await run();
    expect(body.skipped).toBe(true);
    expect(net.requests).toEqual([]);
    expect(heartbeatWritten()).toBe(false);
  });

  test('is on the watchdog', async () => {
    const { CRON_MAX_STALENESS_HOURS } = await import(
      '../app/cron/_lib/heartbeat'
    );
    expect(CRON_MAX_STALENESS_HOURS['auction-unsold-photos']).toBe(28);
  });
});
