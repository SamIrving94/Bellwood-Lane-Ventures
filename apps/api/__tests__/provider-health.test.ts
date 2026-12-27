// @vitest-environment node
/**
 * /cron/provider-health end to end, with fetch stubbed per provider and the
 * database faked in memory. Locks down: a dead key raises ONE card, a known
 * outage doesn't nag, recovery closes the card, and no key value is ever
 * stored or returned.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const KEYS = vi.hoisted(() => {
  const keys = {
    EPC_API_TOKEN: 'epc-secret-token-123',
    PROPERTYDATA_API_KEY: 'pd-secret-key-789',
    OPENROUTER_API_KEY: 'or-secret-key-456',
    OPENROUTER_MANAGEMENT_KEY: 'or-management-secret-654',
    TWILIO_ACCOUNT_SID: 'ACsecretaccount321',
    TWILIO_AUTH_TOKEN: 'twilio-secret-token-987',
    RESEND_TOKEN: 're_secret_token_741',
  };
  // propertydata.ts reads its key once at import, so set before any import.
  Object.assign(process.env, keys, { TWILIO_FROM_NUMBER: '+447700900000' });
  return keys;
});

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  settings: new Map<string, unknown>(),
  actions: new Map<string, Row>(),
  events: [] as Row[],
}));

vi.mock('@/env', () => ({ env: { CRON_SECRET: 'cron-secret' } }));
vi.mock('../app/cron/_lib/heartbeat', () => ({
  recordCronHeartbeat: vi.fn(async () => undefined),
}));
const tell = vi.hoisted(() => ({
  email: vi.fn(async (_m: { subject: string; text: string }) => true),
  push: vi.fn(async (_a: { kind: string; body: string }) => ({
    skipped: false,
    sent: 1,
  })),
}));
vi.mock('@repo/email/founders', () => ({ emailFounders: tell.email }));
vi.mock('@repo/push', () => ({ pushToFounders: tell.push }));
vi.mock('@repo/database', () => {
  const isOpen = (r: Row) =>
    r.status === 'pending' || r.status === 'in_progress';
  return {
    database: {
      setting: {
        findUnique: async ({ where }: { where: { key: string } }) =>
          db.settings.has(where.key)
            ? { key: where.key, value: db.settings.get(where.key) }
            : null,
        upsert: async ({
          where,
          create,
        }: { where: { key: string }; create: { value: unknown } }) => {
          db.settings.set(where.key, create.value);
        },
      },
      founderAction: {
        upsert: async ({
          where,
          create,
          update,
        }: { where: { dedupKey: string }; create: Row; update: Row }) => {
          const existing = db.actions.get(where.dedupKey);
          db.actions.set(
            where.dedupKey,
            existing
              ? { ...existing, ...update }
              : { status: 'pending', ...create }
          );
        },
        updateMany: async ({
          where,
          data,
        }: { where: { dedupKey: string }; data: Row }) => {
          const row = db.actions.get(where.dedupKey);
          if (row && isOpen(row)) {
            db.actions.set(where.dedupKey, { ...row, ...data });
            return { count: 1 };
          }
          return { count: 0 };
        },
      },
      agentEvent: {
        create: async ({ data }: { data: Row }) => {
          db.events.push(data);
        },
      },
    },
  };
});

const { GET } = await import('../app/cron/provider-health/route');
const { __clearMemoryCache } = await import(
  '@repo/property-data/src/propertydata'
);
const { __resetRateLimiter } = await import(
  '@repo/property-data/src/rate-limiter'
);
const { redactSecrets, cardActionFor } = await import(
  '../app/cron/_lib/provider-health'
);

const { askTwice } = await import('../app/cron/_lib/account-checks');

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

let epcStatus = 200;
let pdEchoesKey = false;
let uprnsHaveHomes = true;

/** What each account answers. Reset to all well before every test. */
const well = () => ({
  key: () => json({ data: { limit_remaining: null } }),
  chat: () => json({ choices: [] }),
  credits: () => json({ data: { total_credits: 50, total_usage: 20 } }),
  twilio: () => json({ balance: '18.40', currency: 'GBP' }),
  resend: () => json({ data: [] }),
});
let account: Record<keyof ReturnType<typeof well>, () => Response> = well();

const fetchMock = vi.fn(async (input: string | URL) => {
  const url = String(input);
  if (url === 'https://openrouter.ai/api/v1/key') return account.key();
  if (url === 'https://openrouter.ai/api/v1/chat/completions')
    return account.chat();
  if (url === 'https://openrouter.ai/api/v1/credits') return account.credits();
  if (url.endsWith('/Balance.json')) return account.twilio();
  if (url === 'https://api.resend.com/domains') return account.resend();
  if (url.includes('get-energy-performance-data')) {
    return epcStatus === 200
      ? json({ data: [{ certificateNumber: '1', postcode: 'SW1A 2AA' }] })
      : json({ error: 'nope' }, epcStatus);
  }
  if (url.includes('propertydata.co.uk')) {
    // Some upstreams echo the credential back in an error body.
    if (pdEchoesKey) {
      return new Response(`bad key ${KEYS.PROPERTYDATA_API_KEY}`, {
        status: 403,
      });
    }
    if (url.includes('/uprns')) {
      return json({
        status: 'success',
        data: uprnsHaveHomes
          ? [
              {
                uprn: 217012345,
                address: '1 Test Road',
                classificationCode: 'RD04',
              },
            ]
          : [
              {
                uprn: 217099999,
                address: 'Corner Shop',
                classificationCode: 'CR08',
              },
            ],
      });
    }
    return json({ status: 'success', result: { credits_remaining: 500 } });
  }
  throw new Error(`unexpected fetch ${url}`);
});

const run = () =>
  GET(
    new Request('https://api.test/cron/provider-health', {
      headers: { authorization: 'Bearer cron-secret' },
    })
  );

beforeEach(() => {
  db.settings.clear();
  db.actions.clear();
  db.events.length = 0;
  epcStatus = 200;
  pdEchoesKey = false;
  uprnsHaveHomes = true;
  account = well();
  tell.email.mockReset().mockResolvedValue(true);
  tell.push.mockReset().mockResolvedValue({ skipped: false, sent: 1 });
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  __clearMemoryCache();
  __resetRateLimiter();
});

afterEach(() => vi.unstubAllGlobals());

describe('/cron/provider-health', () => {
  test('rejects a request without the cron secret', async () => {
    const res = await GET(new Request('https://api.test/cron/provider-health'));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('all healthy: one call per provider, logged, no card', async () => {
    const res = await run();
    const body = await res.json();
    expect(body.checks.map((c: Row) => c.status)).toEqual(
      new Array(6).fill('ok')
    );
    // Three data keys, three questions to OpenRouter, one each to the others.
    expect(fetchMock).toHaveBeenCalledTimes(8);
    expect(tell.email).not.toHaveBeenCalled();
    // OS Places' licence has expired: it must never be probed.
    expect(
      fetchMock.mock.calls.some(([u]) => String(u).includes('api.os.uk'))
    ).toBe(false);
    expect(db.events).toHaveLength(1);
    expect(db.events[0]).toMatchObject({
      eventType: 'provider_health',
      count: 0,
    });
    expect(db.actions.size).toBe(0);
  });

  test('a dead EPC token raises one card with the error', async () => {
    epcStatus = 401;
    const body = await (await run()).json();
    expect(body.raised).toEqual(['epc']);
    const card = db.actions.get('provider-health:epc');
    expect(card).toMatchObject({ status: 'pending', priority: 'high' });
    expect(String(card?.description)).toContain(
      'EPC API: invalid bearer token'
    );
    expect(db.events[0]).toMatchObject({ count: 1 });
  });

  test('/uprns answering with no homes is a failure of its own', async () => {
    uprnsHaveHomes = false;
    const body = await (await run()).json();
    expect(body.raised).toEqual(['propertydata-uprns']);
    const statuses = Object.fromEntries(
      body.checks.map((c: Row) => [c.provider, c.status])
    );
    expect(statuses).toMatchObject({
      epc: 'ok',
      propertydata: 'ok',
      'propertydata-uprns': 'failing',
    });
    expect(
      String(db.actions.get('provider-health:propertydata-uprns')?.description)
    ).toContain('returned no homes for SW6 3EF');
  });

  test('a known outage does not reopen a card the founder closed', async () => {
    epcStatus = 401;
    await run();
    db.actions.set('provider-health:epc', {
      ...db.actions.get('provider-health:epc'),
      status: 'dismissed',
    });
    const body = await (await run()).json();
    expect(body.raised).toEqual([]);
    expect(db.actions.get('provider-health:epc')?.status).toBe('dismissed');
  });

  test('recovery closes the card; a later failure raises it again', async () => {
    epcStatus = 401;
    await run();
    epcStatus = 200;
    await run();
    expect(db.actions.get('provider-health:epc')?.status).toBe('completed');
    epcStatus = 401;
    const body = await (await run()).json();
    expect(body.raised).toEqual(['epc']);
    expect(db.actions.get('provider-health:epc')?.status).toBe('pending');
  });

  test('no key value appears in anything stored or returned', async () => {
    epcStatus = 500;
    pdEchoesKey = true;
    account.twilio = () =>
      json({ balance: '1', currency: KEYS.TWILIO_ACCOUNT_SID });
    const body = await (await run()).json();
    const everything = JSON.stringify({
      body,
      events: db.events,
      actions: [...db.actions.values()],
      settings: [...db.settings.values()],
    });
    expect(body.checks.map((c: Row) => c.status)).toEqual([
      'failing',
      'failing',
      'failing',
      'ok',
      'low',
      'ok',
    ]);
    for (const secret of Object.values(KEYS)) {
      expect(everything).not.toContain(secret);
    }
  });
});

describe('the accounts that run on credit', () => {
  const statusOf = async (provider: string) => {
    const body = await (await run()).json();
    return body.checks.find((c: Row) => c.provider === provider);
  };
  const emailed = () => tell.email.mock.calls.map(([m]) => m);

  test('a low Twilio balance: one card, one email, then quiet', async () => {
    account.twilio = () => json({ balance: '3.2', currency: 'GBP' });
    expect(await statusOf('twilio')).toMatchObject({ status: 'low' });
    expect(emailed()).toHaveLength(1);
    expect(emailed()[0].subject).toBe('Texts (Twilio) is running low');
    expect(emailed()[0].text).toContain('3.20 GBP');
    expect(db.actions.get('provider-health:twilio')).toMatchObject({
      status: 'pending',
      title: 'Texts (Twilio) is running low',
    });
    await run();
    expect(emailed()).toHaveLength(1);
  });

  test('low, then empty: says so again. Fixed: the card closes', async () => {
    account.twilio = () => json({ balance: '3.2', currency: 'GBP' });
    await run();
    account.twilio = () => json({ balance: '-0.1', currency: 'GBP' });
    await run();
    expect(emailed().map((m) => m.subject)).toEqual([
      'Texts (Twilio) is running low',
      'Texts (Twilio) is not working',
    ]);
    account.twilio = well().twilio;
    await run();
    expect(db.actions.get('provider-health:twilio')?.status).toBe('completed');
  });

  test('Twilio stopped the account', async () => {
    account.twilio = () => json({ code: 20005 }, 401);
    expect(await statusOf('twilio')).toMatchObject({
      status: 'failing',
      error: 'Twilio has stopped the account',
    });
  });

  test('a refused key is not blamed on money', async () => {
    account.twilio = () => json({ code: 20003 }, 401);
    await run();
    expect(emailed()[0].text).toContain('The key is the problem');
    expect(emailed()[0].text).not.toContain('add money');
  });

  test('OpenRouter: the key is fine but the account is empty', async () => {
    account.chat = () => json({ error: { code: 402 } }, 402);
    expect(await statusOf('openrouter')).toMatchObject({ status: 'failing' });
    expect(emailed()[0].subject).toBe('AI (OpenRouter) is not working');
  });

  test('OpenRouter: credit under $5 is low', async () => {
    account.credits = () =>
      json({ data: { total_credits: 50, total_usage: 46.5 } });
    expect(await statusOf('openrouter')).toMatchObject({
      status: 'low',
      error: 'Running low: $3.50 of AI credit',
    });
  });

  test('OpenRouter: the key has nearly reached its own cap', async () => {
    account.key = () => json({ data: { limit_remaining: 1 } });
    expect(await statusOf('openrouter')).toMatchObject({ status: 'low' });
  });

  test('OpenRouter: one bad model is not an alarm', async () => {
    account.chat = () => json({}, 404);
    expect(await statusOf('openrouter')).toMatchObject({ status: 'ok' });
  });

  test('OpenRouter: says plainly when it may not read the credit', async () => {
    vi.stubEnv('OPENROUTER_MANAGEMENT_KEY', '');
    const check = await statusOf('openrouter');
    vi.unstubAllEnvs();
    expect(check).toMatchObject({ status: 'ok' });
    expect(check.detail).toContain('not visible to us');
  });

  test.each([
    ['20', '900', 'ok'],
    ['85', '900', 'low'],
    ['10', '2500', 'low'],
    ['100', '900', 'failing'],
  ])(
    'Resend free plan, %s today and %s this month: %s',
    async (day, month, status) => {
      account.resend = () =>
        new Response('{}', {
          headers: {
            'x-resend-daily-quota': day,
            'x-resend-monthly-quota': month,
          },
        });
      expect(await statusOf('resend')).toMatchObject({ status });
    }
  );

  test('Resend paid plan: many emails is not an alarm', async () => {
    account.resend = () =>
      new Response('{}', { headers: { 'x-resend-monthly-quota': '9000' } });
    expect(await statusOf('resend')).toMatchObject({ status: 'ok' });
  });

  test('Resend: a key that can only send still counts as working', async () => {
    account.resend = () => json({ name: 'restricted_api_key' }, 401);
    expect(await statusOf('resend')).toMatchObject({ status: 'ok' });
  });

  test('email is what broke: the phones buzz instead', async () => {
    account.resend = () => json({ name: 'invalid_api_key' }, 403);
    tell.email.mockResolvedValue(false);
    await run();
    expect(tell.push).toHaveBeenCalledTimes(1);
    expect(tell.push.mock.calls[0][0]).toMatchObject({
      kind: 'service',
      body: 'Email (Resend) is not working',
    });
  });

  test('nobody could be told: tries again the next morning', async () => {
    account.twilio = () => json({ balance: '1', currency: 'GBP' });
    tell.email.mockResolvedValue(false);
    tell.push.mockResolvedValue({ skipped: false, sent: 0 });
    await run();
    tell.email.mockResolvedValue(true);
    await run();
    expect(tell.email).toHaveBeenCalledTimes(2);
    await run();
    expect(tell.email).toHaveBeenCalledTimes(2);
  });

  test('a dead data key makes a card, not an email', async () => {
    epcStatus = 401;
    await run();
    expect(tell.email).not.toHaveBeenCalled();
  });
});

describe('askTwice', () => {
  test('a blip is not an alarm; a clear no is not asked twice', async () => {
    const blip = vi
      .fn()
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValue({ status: 'ok', detail: '' });
    expect(await askTwice(blip, 0)).toMatchObject({ status: 'ok' });
    const no = vi.fn().mockResolvedValue({ status: 'failing', error: 'no' });
    expect(await askTwice(no, 0)).toMatchObject({ status: 'failing' });
    expect(no).toHaveBeenCalledTimes(1);
  });
});

describe('redactSecrets', () => {
  test('strips configured values and any key= query param', () => {
    expect(
      redactSecrets('failed https://x/?postcode=A&key=abc123 with s3cr3t', [
        's3cr3t',
      ])
    ).toBe('failed https://x/?postcode=A&key=[redacted] with [redacted]');
  });
});

describe('cardActionFor', () => {
  test('raises only on a flip to failing', () => {
    expect(cardActionFor(null, 'failing')).toBe('raise');
    expect(cardActionFor('ok', 'failing')).toBe('raise');
    expect(cardActionFor('failing', 'failing')).toBe('refresh');
    expect(cardActionFor('failing', 'ok')).toBe('resolve');
    expect(cardActionFor('low', 'low')).toBe('refresh');
    expect(cardActionFor('low', 'failing')).toBe('raise');
    expect(cardActionFor('failing', 'low')).toBe('refresh');
  });
});
