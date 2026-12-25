// @vitest-environment node
/**
 * A text from a seller that the app could not deal with goes to the founders
 * by email, word for word (/webhooks/sms/inbound).
 *
 * Twilio does not send a text twice, so on 24 Dec 2026, with the database
 * refusing every query, a seller's text would have reached our server and
 * been dropped. These tests post a signed text to the real route.
 */
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const PHONE = '+447700900123';
const URL_ = 'http://localhost/webhooks/sms/inbound';
const TOKEN = 'twilio-token';

// Read once, when the email code is first loaded.
vi.hoisted(() => {
  process.env.RESEND_TOKEN = 're_test';
  process.env.RESEND_FROM = 'hello@example.com';
});
vi.mock('@/env', () => ({ env: { TWILIO_AUTH_TOKEN: 'twilio-token' } }));

/** The work the route leaves for after its reply, so a test can wait for it. */
const later = vi.hoisted(() => ({ work: [] as Promise<unknown>[] }));
vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  after: (work: () => Promise<unknown>) => later.work.push(work()),
}));

const db = vi.hoisted(() => ({ hangs: false }));
vi.mock('@repo/database', () => {
  const refused = () =>
    db.hangs
      ? new Promise(() => undefined)
      : Promise.reject(new Error('code: "53000", exceeded the quota'));
  const table = new Proxy({}, { get: () => refused });
  return { database: new Proxy({}, { get: () => table }) };
});

const sent: { to: string; subject: string; text: string }[] = [];
let mailWorks = true;
let logged = '';

const textUs = async (body: string) => {
  const params = { Body: body, From: PHONE, MessageSid: 'SM1' };
  const signed = Object.entries(params).sort().flat().join('');
  const { POST } = await import('../app/webhooks/sms/inbound/route');
  const res = await POST(
    new Request(URL_, {
      method: 'POST',
      body: new URLSearchParams(params),
      headers: {
        'x-twilio-signature': createHmac('sha1', TOKEN)
          .update(URL_ + signed)
          .digest('base64'),
      },
    })
  );
  expect(res.status).toBe(200);
};

beforeEach(() => {
  sent.length = 0;
  later.work.length = 0;
  logged = '';
  mailWorks = true;
  db.hangs = false;
  vi.stubEnv('NEW_LEAD_ALERT_EMAILS', 'sam@example.com, ant@example.com');
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    if (!mailWorks) {
      return Response.json({ message: 'no' }, { status: 500 });
    }
    sent.push(JSON.parse(String(init.body)));
    return Response.json({ id: `email_${sent.length}` });
  });
  for (const level of ['info', 'log', 'warn', 'error'] as const) {
    vi.spyOn(console, level).mockImplementation((...words) => {
      logged += JSON.stringify(words);
    });
  }
});

afterEach(() => {
  // Never a phone number or a seller's words in a log, whatever went wrong.
  expect(logged).not.toContain('7700900123');
  expect(logged).not.toContain('boiler');
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a text the app could not save', () => {
  it('is emailed to both founders with the number and the words', async () => {
    await textUs('Hi, the boiler is broken, can you still look?');
    await Promise.all(later.work);
    expect(sent.map((s) => s.to)).toEqual([
      'sam@example.com',
      'ant@example.com',
    ]);
    expect(sent[0].text).toContain(PHONE);
    expect(sent[0].text).toContain('the boiler is broken');
    expect(sent[0].text).toContain('get back to them yourself');
  });

  it('is emailed when the database hangs instead of refusing', async () => {
    db.hangs = true;
    await import('../app/webhooks/sms/inbound/route');
    vi.useFakeTimers();
    await textUs('Is anyone there? The boiler is broken');
    await vi.advanceTimersByTimeAsync(50_000);
    await Promise.all(later.work);
    expect(sent).toHaveLength(2);
  });

  it('tells the founders not to text someone who said STOP', async () => {
    await textUs('STOP');
    await Promise.all(later.work);
    expect(sent[0].text).toContain('do not text them again');
    expect(sent[0].text).not.toContain('get back to them');
  });

  it('is logged as lost, by its id only, when the email fails too', async () => {
    mailWorks = false;
    await textUs('The boiler is broken');
    await Promise.all(later.work);
    expect(sent).toEqual([]);
    expect(logged).toContain('LOST');
    expect(logged).toContain('SM1');
  });
});
