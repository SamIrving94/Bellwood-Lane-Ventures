// @vitest-environment node
/**
 * The email that goes to both founders when something needs a person now
 * (@repo/email/founders), tested down to what Resend is sent.
 *
 * Its yes or no matters: when the database is down this email is the only
 * copy of an enquiry, and the website tells the seller "thank you" on the
 * strength of it (apps/web/lib/enquiry-rescue.ts).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const database = vi.hoisted(() => ({ used: false }));
vi.mock('@repo/database', () => {
  database.used = true;
  return { database: {} };
});

type Sent = { to: string; subject: string; key: string | null; auth: string };
const sent: Sent[] = [];
/** What Resend answers, by address. Default: accepted. */
let answers: Record<string, Array<'ok' | 'fail' | 'hang'>> = {};

const wire = vi.fn(async (_url: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body)) as { to: string; subject: string };
  const headers = new Headers(init.headers);
  const answer = answers[body.to]?.shift() ?? 'ok';
  sent.push({
    to: body.to,
    subject: body.subject,
    key: headers.get('Idempotency-Key'),
    auth: headers.get('Authorization') ?? '',
  });
  if (answer === 'hang') {
    return new Promise<Response>(() => undefined);
  }
  return answer === 'ok'
    ? Response.json({ id: `email_${sent.length}` })
    : Response.json(
        { name: 'application_error', message: 'no' },
        { status: 500 }
      );
});

const SAM = 'sam@example.com';
const ANT = 'ant@example.com';
const message = { subject: 'Hello', text: 'Words' };

const load = async () => {
  vi.resetModules();
  return (await import('@repo/email/founders')).emailFounders;
};

beforeEach(() => {
  sent.length = 0;
  answers = {};
  vi.stubGlobal('fetch', wire);
  vi.stubEnv('RESEND_TOKEN', 're_test');
  vi.stubEnv('RESEND_FROM', 'hello@example.com');
  vi.stubEnv('NEW_LEAD_ALERT_EMAILS', `${SAM}, ${ANT}`);
  for (const level of ['info', 'warn', 'error'] as const) {
    vi.spyOn(console, level).mockImplementation(() => undefined);
  }
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('emailFounders', () => {
  it('sends one to each founder, and says yes', async () => {
    const emailFounders = await load();
    expect(await emailFounders(message)).toBe(true);
    expect(sent.map((s) => s.to)).toEqual([SAM, ANT]);
    expect(sent.every((s) => s.auth === 'Bearer re_test')).toBe(true);
    expect(sent.every((s) => s.key === null)).toBe(true);
  });

  it('never touches the database: some of these say it is down', async () => {
    const emailFounders = await load();
    await emailFounders(message);
    expect(database.used).toBe(false);
  });

  it('tries a failed send once more, and only that one', async () => {
    answers = { [ANT]: ['fail', 'ok'] };
    const emailFounders = await load();
    expect(await emailFounders(message)).toBe(true);
    expect(sent.map((s) => s.to)).toEqual([SAM, ANT, ANT]);
  });

  it('is still a yes when only one founder can be reached', async () => {
    answers = { [SAM]: ['fail', 'fail'] };
    const emailFounders = await load();
    expect(await emailFounders(message)).toBe(true);
  });

  it('says no when nobody got it', async () => {
    answers = { [SAM]: ['fail', 'fail'], [ANT]: ['fail', 'fail'] };
    const emailFounders = await load();
    expect(await emailFounders(message)).toBe(false);
  });

  it('says no when email is not set up', async () => {
    vi.stubEnv('RESEND_TOKEN', undefined);
    const emailFounders = await load();
    expect(await emailFounders(message)).toBe(false);
    expect(sent).toEqual([]);
  });

  it('does not wait for ever on a mail service that never answers', async () => {
    answers = { [SAM]: ['hang', 'hang'], [ANT]: ['hang', 'hang'] };
    const emailFounders = await load();
    vi.useFakeTimers();
    const said = emailFounders(message);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await said).toBe(false);
  });

  it('puts the send-once key on the wire, one per founder', async () => {
    const emailFounders = await load();
    await emailFounders(message, { onceKey: 'down/1' });
    expect(sent.map((s) => s.key)).toEqual([`down/1/${SAM}`, `down/1/${ANT}`]);
    // The key's headers replace the library's own, so sign-in must survive.
    expect(sent.every((s) => s.auth === 'Bearer re_test')).toBe(true);
  });
});
