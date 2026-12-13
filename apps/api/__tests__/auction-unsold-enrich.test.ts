// @vitest-environment node
/**
 * /cron/auction-unsold-enrich with the database faked in memory and the
 * network stubbed with real saved pages.
 *
 * Locks down three rules: nothing is fetched before the tables exist, a
 * page that would not load is left for tomorrow (never marked gone), and
 * the heartbeat is written only when the job really read its sources.
 */
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, test, vi } from 'vitest';

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  lots: [] as Row[],
  details: new Map<string, Row>(),
  settings: new Map<string, unknown>(),
  tableMissing: false,
}));
const net = vi.hoisted(() => ({
  pagesDown: false,
  lastYearDown: false,
  requests: [] as string[],
}));

vi.mock('server-only', () => ({}));
vi.mock('@/env', () => ({ env: { CRON_SECRET: 'cron-secret' } }));
vi.mock('@repo/observability/log', () => ({
  log: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
vi.mock('@repo/database', () => ({
  Prisma: {},
  database: {
    unsoldAuctionLot: {
      findMany: async () => db.lots.filter((l) => l.goneAt === null),
      update: async ({ where, data }: { where: { id: string }; data: Row }) => {
        Object.assign(db.lots.find((l) => l.id === where.id) ?? {}, data);
      },
    },
    unsoldLotDetail: {
      findMany: async () => {
        if (db.tableMissing) {
          throw Object.assign(new Error('no table'), { code: 'P2021' });
        }
        return [...db.details.values()];
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { lotId: string };
        create: Row;
        update: Row;
      }) => {
        const had = db.details.get(where.lotId);
        db.details.set(
          where.lotId,
          had ? { ...had, ...update } : { ...create }
        );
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
const LOT_PAGE = fixture(
  '../../../packages/auctions/src/__tests__/fixtures/auction-house-lot-154971-2026-12-13.html'
);
const GONE_PAGE = fixture(
  '../../../packages/auctions/src/__tests__/fixtures/auction-house-lot-gone-152054-2026-12-13.html'
);
const SOLD = fixture(
  '../../../packages/property-data/src/__tests__/fixtures/pp-sample-2026.csv'
);

vi.stubGlobal('fetch', (async (input: string | URL) => {
  const url = String(input);
  net.requests.push(url);
  if (url.includes('/auction/lot/')) {
    if (net.pagesDown) {
      return new Response('', { status: 503 });
    }
    return new Response(url.endsWith('/152054') ? GONE_PAGE : LOT_PAGE);
  }
  const year = Number(url.match(/pp-(\d{4})\.csv/)?.[1]);
  if (year) {
    return net.lastYearDown && year === new Date().getUTCFullYear() - 1
      ? new Response('', { status: 503 })
      : new Response(SOLD);
  }
  return new Response('', { status: 404 });
}) as unknown as typeof fetch);

const { POST } = await import('../app/cron/auction-unsold-enrich/route');

const run = async (secret = 'cron-secret') => {
  const res = await POST(
    new Request('http://localhost/cron/auction-unsold-enrich', {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}` },
    })
  );
  return { status: res.status, body: await res.json() };
};

const lot = (over: Row): Row => ({
  id: 'hassock',
  sourceHouse: 'auction_house_uk',
  lotUrl: 'https://www.auctionhouse.co.uk/london/auction/lot/154971',
  postcode: 'DE75 7JB',
  propertyType: 'semi_detached',
  summary: '2 Bed Semi-Detached House',
  auctionDate: null,
  firstSeenAt: new Date('2026-12-13T06:20:00Z'),
  goneAt: null,
  ...over,
});
const heartbeatWritten = () =>
  [...db.settings.keys()].some((key) => key.includes('auction-unsold-enrich'));

beforeEach(() => {
  db.lots = [];
  db.details.clear();
  db.settings.clear();
  db.tableMissing = false;
  net.pagesDown = false;
  net.lastYearDown = false;
  net.requests = [];
});

describe('/cron/auction-unsold-enrich', () => {
  test('refuses a call without the cron secret', async () => {
    const { status } = await run('wrong');
    expect(status).toBe(401);
    expect(net.requests).toEqual([]);
  });

  test('before pnpm migrate: says so, fetches nothing, no heartbeat', async () => {
    db.lots = [lot({})];
    db.tableMissing = true;
    const { body } = await run();
    expect(body.skipped).toBe(true);
    expect(body.reason).toMatch(/pnpm migrate/);
    expect(net.requests).toEqual([]);
    expect(heartbeatWritten()).toBe(false);
  });

  test('reads a new lot page, fills the sale date, adds sold prices', async () => {
    db.lots = [
      lot({}),
      lot({
        id: 'shires',
        sourceHouse: 'clive_emson',
        lotUrl: 'https://www.cliveemson.co.uk/properties/267/136/',
        postcode: 'SS3 0NH',
        propertyType: 'detached',
        summary: 'FOUR-BEDROOM DETACHED HOUSE FOR REPAIR AND MODERNISATION',
        auctionDate: new Date('2026-07-23T12:00:00Z'),
      }),
    ];
    const { body } = await run();

    expect(body.success).toBe(true);
    expect(body.lotPages).toMatchObject({ wanted: 1, read: 1, failed: 0 });
    expect(body.fromCliveEmsonHeading).toBe(1);

    const hassock = db.details.get('hassock');
    expect(hassock).toMatchObject({
      tenure: 'Freehold',
      branchPhone: '020 7625 9007',
      pageGone: false,
    });
    expect(hassock?.signals).toEqual(
      expect.arrayContaining(['executors', 'vacant', 'needs_work'])
    );
    expect(hassock?.localSales).toMatchObject({
      kind: 'semi',
      sector: 'DE75 7',
      medianPence: 17_250_000,
    });
    // The list prints no sale date; the page does.
    expect((db.lots[0].auctionDate as Date | null)?.toISOString()).toBe(
      '2026-12-09T12:00:00.000Z'
    );

    // Clive Emson: signals from the heading, its site never opened again.
    expect(db.details.get('shires')?.signals).toEqual(['needs_work']);
    expect(net.requests.some((url) => url.includes('cliveemson'))).toBe(false);
    expect(heartbeatWritten()).toBe(true);
  });

  test('a second run opens no page it has already read', async () => {
    db.lots = [lot({})];
    await run();
    net.requests = [];
    const { body } = await run();
    expect(body.lotPages.wanted).toBe(0);
    expect(net.requests).toEqual([]);
  });

  test('a taken-down lot is recorded as gone from the page, once', async () => {
    db.lots = [
      lot({
        id: 'gone',
        lotUrl:
          'https://www.auctionhouse.co.uk/northantsbedsandbucks/auction/lot/152054',
      }),
    ];
    const { body } = await run();
    expect(body.lotPages.takenDown).toBe(1);
    expect(db.details.get('gone')).toMatchObject({ pageGone: true });
    expect(db.lots[0].auctionDate).toBeNull();
  });

  test('pages that would not load are left for tomorrow, and no heartbeat', async () => {
    db.lots = [lot({})];
    net.pagesDown = true;
    const { body } = await run();
    expect(body.success).toBe(false);
    expect(body.lotPages).toMatchObject({ read: 0, failed: 1 });
    // Not read is not "gone": no detail row claims the page was read.
    expect(db.details.get('hassock')?.detailReadAt).toBeUndefined();
    expect(db.details.get('hassock')?.pageGone).toBeUndefined();
    expect(heartbeatWritten()).toBe(false);
  });

  test('a missing Land Registry file writes no sold prices, and no heartbeat', async () => {
    db.lots = [lot({})];
    net.lastYearDown = true;
    const { body } = await run();
    expect(body.success).toBe(false);
    expect(body.soldPrices.written).toBe(0);
    expect(db.details.get('hassock')?.localSales).toBeUndefined();
    // The page itself was still read and kept.
    expect(db.details.get('hassock')?.tenure).toBe('Freehold');
    expect(heartbeatWritten()).toBe(false);
  });

  test('the watchdog knows this job', async () => {
    const { CRON_MAX_STALENESS_HOURS } = await import(
      '../app/cron/_lib/heartbeat'
    );
    expect(CRON_MAX_STALENESS_HOURS['auction-unsold-enrich']).toBe(28);
  });
});
