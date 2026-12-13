// @vitest-environment node
/**
 * /cron/watchdog with the database faked in memory.
 *
 * Locks down the first-look grace. A cron newly added to the watch list has
 * no heartbeat between the deploy and its first run (up to a day for a daily
 * job). Alarming in that gap put a false "gone silent" card on the founder's
 * desk, which is why google-sync was never listed. Now a cron with no
 * heartbeat alarms only once the watchdog has looked for a full window.
 */
import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  CRON_MAX_STALENESS_HOURS,
  neverRunIsStale,
} from '../app/cron/_lib/heartbeat';

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  settings: new Map<string, unknown>(),
  actions: new Map<string, Row>(),
}));

vi.mock('@/env', () => ({ env: { CRON_SECRET: 'cron-secret' } }));
vi.mock('@repo/observability/log', () => ({
  log: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
vi.mock('@repo/database', () => ({
  database: {
    setting: {
      findUnique: async ({ where }: { where: { key: string } }) =>
        db.settings.has(where.key)
          ? { key: where.key, value: db.settings.get(where.key) }
          : null,
      upsert: async ({
        where,
        create,
      }: {
        where: { key: string };
        create: { value: unknown };
      }) => {
        db.settings.set(where.key, create.value);
        return { key: where.key, value: create.value };
      },
    },
    founderAction: {
      upsert: async ({
        where,
        create,
      }: {
        where: { dedupKey: string };
        create: Row;
      }) => {
        db.actions.set(where.dedupKey, { ...create, status: 'pending' });
        return create;
      },
      updateMany: async () => ({ count: 0 }),
    },
  },
}));

const HOUR = 3_600_000;
const isoAgo = (hours: number) =>
  new Date(Date.now() - hours * HOUR).toISOString();

const run = async () => {
  const { POST } = await import('../app/cron/watchdog/route');
  const res = await POST(
    new Request('http://localhost/cron/watchdog', {
      method: 'POST',
      headers: { authorization: 'Bearer cron-secret' },
    })
  );
  return (await res.json()) as { stale: string[]; raised: number };
};

/** Every watched cron healthy, so a test can break exactly one. */
const allHealthy = () => {
  for (const name of Object.keys(CRON_MAX_STALENESS_HOURS)) {
    db.settings.set(`cron:heartbeat:${name}`, { lastSuccessAt: isoAgo(0.1) });
  }
};

beforeEach(() => {
  db.settings.clear();
  db.actions.clear();
});

describe('neverRunIsStale', () => {
  const now = Date.parse('2026-12-13T12:00:00Z');
  test('the first look is never an alarm', () => {
    expect(neverRunIsStale(null, 3, now)).toBe(false);
  });
  test('inside the window it waits', () => {
    expect(neverRunIsStale('2026-12-13T10:00:00Z', 3, now)).toBe(false);
  });
  test('past the window it alarms', () => {
    expect(neverRunIsStale('2026-12-13T08:00:00Z', 3, now)).toBe(true);
  });
  test('an unreadable marker is treated as a first look, not an alarm', () => {
    expect(neverRunIsStale('not a date', 3, now)).toBe(false);
  });
});

describe('/cron/watchdog', () => {
  test('the three safety-net jobs are on the watch list', () => {
    expect(CRON_MAX_STALENESS_HOURS['meta-leads-sync']).toBe(3);
    expect(CRON_MAX_STALENESS_HOURS['pipeline-sync']).toBe(3);
    expect(CRON_MAX_STALENESS_HOURS['auction-unsold']).toBe(28);
  });

  test('a newly watched cron with no heartbeat raises nothing on the first look', async () => {
    allHealthy();
    db.settings.delete('cron:heartbeat:auction-unsold');
    const out = await run();
    expect(out.stale).toEqual([]);
    expect(db.actions.size).toBe(0);
    expect(typeof db.settings.get('cron:watch-start:auction-unsold')).toBe(
      'string'
    );
  });

  test('it still raises nothing while inside its window', async () => {
    allHealthy();
    db.settings.delete('cron:heartbeat:auction-unsold');
    db.settings.set('cron:watch-start:auction-unsold', isoAgo(20));
    const out = await run();
    expect(out.stale).toEqual([]);
  });

  test('once the window has passed with still no heartbeat, it raises one card', async () => {
    allHealthy();
    db.settings.delete('cron:heartbeat:auction-unsold');
    db.settings.set('cron:watch-start:auction-unsold', isoAgo(30));
    const out = await run();
    expect(out.stale).toEqual(['auction-unsold']);
    expect(db.actions.has('cron-watchdog:auction-unsold')).toBe(true);
  });

  test('a cron whose last success is too old is stale as before', async () => {
    allHealthy();
    db.settings.set('cron:heartbeat:meta-leads-sync', {
      lastSuccessAt: isoAgo(5),
    });
    const out = await run();
    expect(out.stale).toEqual(['meta-leads-sync']);
  });
});
