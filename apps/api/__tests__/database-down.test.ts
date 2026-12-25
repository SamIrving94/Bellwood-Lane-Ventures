// @vitest-environment node
/**
 * /cron/watchdog when the database itself is the fault.
 *
 * On 24 Dec 2026 the database plan ran out and every query was refused. The
 * watchdog ran every hour, could not write its card, and told nobody. These
 * tests run the real route and the real email code, down to what Resend is
 * sent, with a database that refuses, hangs or comes back.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Read once, when the email code is first loaded.
vi.hoisted(() => {
  process.env.RESEND_TOKEN = 're_test';
  process.env.RESEND_FROM = 'hello@example.com';
});
vi.mock('@/env', () => ({ env: { CRON_SECRET: 'cron-secret' } }));

/** What the database does with each question in turn, then for ever after. */
const db = vi.hoisted(() => ({ asked: 0, does: [] as string[] }));

const PLAN_USED_UP =
  'ConnectorError(PostgresError { code: "53000", message: "Your account or project has exceeded the quota. Upgrade your plan to increase limits." })';

vi.mock('@repo/database', () => ({
  database: {
    setting: {
      findUnique: () => {
        const now = db.does[Math.min(db.asked, db.does.length - 1)];
        db.asked += 1;
        if (now === 'answers') {
          return Promise.resolve({
            value: { lastSuccessAt: new Date().toISOString() },
          });
        }
        if (now === 'hangs') {
          return new Promise(() => undefined);
        }
        return Promise.reject(new Error(now));
      },
    },
    founderAction: { updateMany: async () => ({ count: 0 }) },
  },
}));

type Sent = { to: string; subject: string; text: string; key: string | null };
const sent: Sent[] = [];

const HOUR = 60 * 60 * 1000;
/** The start of one of the six-hour blocks the alarm is counted in. */
const NOON = Date.parse('2026-12-24T12:00:00Z');

const watchdog = async () => {
  const { POST } = await import('../app/cron/watchdog/route');
  const reply = POST(
    new Request('http://localhost/cron/watchdog', {
      method: 'POST',
      headers: { authorization: 'Bearer cron-secret' },
    })
  );
  await vi.advanceTimersByTimeAsync(2 * 60 * 1000);
  const res = await reply;
  return { status: res.status, body: await res.json() };
};

beforeEach(async () => {
  // Loaded before the clock is faked, or the import waits on it.
  await import('../app/cron/watchdog/route');
  vi.useFakeTimers({ now: NOON });
  sent.length = 0;
  db.asked = 0;
  vi.stubEnv('NEW_LEAD_ALERT_EMAILS', 'sam@example.com, ant@example.com');
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const { to, subject, text } = JSON.parse(String(init.body)) as Sent;
    const key = new Headers(init.headers).get('Idempotency-Key');
    sent.push({ to, subject, text, key });
    return Response.json({ id: `email_${sent.length}` });
  });
  for (const level of ['info', 'log', 'warn', 'error'] as const) {
    vi.spyOn(console, level).mockImplementation(() => undefined);
  }
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the database is down', () => {
  it('emails both founders, and says how to fix a plan that ran out', async () => {
    db.does = [PLAN_USED_UP];
    const { status, body } = await watchdog();
    expect(status).toBe(503);
    expect(body).toMatchObject({ fault: 'plan', emailed: true });
    expect(sent.map((s) => s.to)).toEqual([
      'sam@example.com',
      'ant@example.com',
    ]);
    expect(sent[0].subject).toContain('The Kept app is down');
    expect(sent[0].text).toContain('console.neon.tech/app/billing');
  });

  it('does not blame the plan for a fault it does not know', async () => {
    db.does = ['Connection terminated unexpectedly'];
    const { body } = await watchdog();
    expect(body).toMatchObject({ fault: 'silent', emailed: true });
    expect(sent[0].text).not.toContain('billing');
    expect(sent[0].text).toContain('neonstatus.com');
  });

  it('counts a database that never answers as down', async () => {
    db.does = ['hangs'];
    const { status, body } = await watchdog();
    expect(status).toBe(503);
    expect(body).toMatchObject({ fault: 'silent', emailed: true });
  });

  it('says nothing when it answers on a later try', async () => {
    db.does = [PLAN_USED_UP, 'hangs', 'answers'];
    const { status } = await watchdog();
    expect(status).toBe(200);
    expect(sent).toEqual([]);
  });

  it('gives Resend the same key and words for six hours, then a new key', async () => {
    db.does = [PLAN_USED_UP];
    await watchdog();
    vi.setSystemTime(NOON + 5 * HOUR);
    await watchdog();
    vi.setSystemTime(NOON + 6 * HOUR);
    await watchdog();

    const toSam = sent.filter((s) => s.to === 'sam@example.com');
    const [first, fiveHoursOn, sixHoursOn] = toSam;
    expect(first.key).toBeTruthy();
    // The same key AND the same words: Resend refuses one without the other.
    expect(fiveHoursOn).toEqual(first);
    expect(sixHoursOn.key).not.toBe(first.key);
  });
});
