// @vitest-environment node
/**
 * The website forms on the day the database says no.
 *
 * 24 Dec 2026: it refused every query for hours. A seller pressed send four
 * times, was told it had not gone through, and we kept nothing. These tests
 * run the real routes against a database that refuses the same way, and read
 * what the founders are emailed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const refused = () =>
  Promise.reject(
    new Error(
      'PostgresError { code: "53000", message: "Your account or project has exceeded the quota." }'
    )
  );

/** How the database behaves in this test. */
const db = vi.hoisted(() => ({
  is: 'refusing' as 'up' | 'refusing' | 'hanging',
}));
vi.mock('@repo/database', () => {
  const save = () => {
    if (db.is === 'hanging') {
      return new Promise(() => undefined);
    }
    return db.is === 'up' ? Promise.resolve({ id: 'quote_1' }) : refused();
  };
  return {
    database: {
      quoteRequest: { create: save, update: save, findUnique: save },
      quoteRequestSource: { create: save },
      rateLimitCounter: { upsert: () => save().then(() => ({ count: 1 })) },
    },
  };
});
vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  // Outside a request there is nothing to run after.
  after: vi.fn(),
}));

type Email = { to: string; subject: string; text: string };
const emails: Email[] = [];
let mailWorks = true;
const mail = vi.fn(async ({ to, ...rest }: Email) => {
  if (!mailWorks) {
    throw new Error('Resend error');
  }
  emails.push({ to, ...rest });
  return { skipped: false, messageId: 'email_1' };
});
vi.mock('@repo/email', () => ({ sendEmail: mail }));

const seller = {
  contactName: 'Jane Example',
  contactEmail: 'jane@example.com',
  contactPhone: '07700 900123',
  situation: 'relocation',
  submissionSource: 'homepage_offer_form',
  leadSource: { referrerHost: 'www.google.com', landingPath: '/sell' },
};
const wholeForm = {
  ...seller,
  address: '12 Example Road',
  postcode: 'AB12 3CD',
  propertyType: 'terraced_house',
  bedrooms: 2,
  condition: 6,
  urgencyDays: 45,
  role: 'seller',
};

const post = async (path: 'quote' | 'quote/start', body: unknown) => {
  const { POST } =
    path === 'quote'
      ? await import('@/app/api/quote/route')
      : await import('@/app/api/quote/start/route');
  return POST(
    new Request(`http://localhost/api/${path}`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  );
};

let logs: ReturnType<typeof vi.spyOn>[] = [];

beforeEach(() => {
  vi.resetModules();
  emails.length = 0;
  db.is = 'refusing';
  mailWorks = true;
  logs = (['info', 'warn', 'error', 'log'] as const).map((level) =>
    vi.spyOn(console, level).mockImplementation(() => undefined)
  );
});

afterEach(() => {
  // Whatever went wrong, a seller's details never go to the server log.
  const logged = JSON.stringify(logs.flatMap((l) => l.mock.calls.map(String)));
  expect(logged).not.toContain('900123');
  expect(logged).not.toContain('jane@example.com');
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a finished form the database would not take', () => {
  it('is emailed to both founders, and the seller sees the thank-you', async () => {
    const res = await post('quote', wholeForm);

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ quoteId: null, trackUrl: null });
    expect(emails.map((e) => e.to)).toEqual([
      'sam@wearekept.co.uk',
      'anthony@wearekept.co.uk',
    ]);
    const [{ subject, text }] = emails;
    expect(subject).toBe('Website enquiry, not saved: Jane in AB12');
    for (const fact of [
      'Name: Jane Example',
      'Phone: 07700 900123',
      'Email: jane@example.com',
      'Address: 12 Example Road, AB12 3CD',
      'Home: Terraced house, 2 bed, condition 6 out of 10',
      'Situation: Relocation',
      'Wants to move within: 45 days',
      'Came from: Search (unpaid), first page /sell',
    ]) {
      expect(text).toContain(fact);
    }
  });

  it('is an error when the email fails too: never a false thank-you', async () => {
    mailWorks = false;
    const res = await post('quote', wholeForm);

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: 'Could not save your request. Please try again.',
    });
  });

  it('is emailed when the database hangs instead of refusing', async () => {
    db.is = 'hanging';
    await import('@/app/api/quote/route');
    vi.useFakeTimers();
    const reply = post('quote', { ...wholeForm, startedQuoteId: 'quote_1' });
    await vi.advanceTimersByTimeAsync(20_000);

    expect((await reply).status).toBe(200);
    expect(emails).toHaveLength(2);
  });

  it('covers an estate agent, with the firm', async () => {
    const res = await post('quote', {
      ...wholeForm,
      role: 'agent',
      firmName: 'Example Estates',
      submissionSource: 'agent_quick_form',
    });

    expect(res.status).toBe(200);
    expect(emails[0].text).toContain('Jane, an estate agent, has just sent');
    expect(emails[0].text).toContain('Firm: Example Estates');
  });
});

describe('the first screen (name, phone, email)', () => {
  it('is emailed when it cannot be saved, and the form carries on', async () => {
    const res = await post('quote/start', seller);

    // Not a 200: the form must not think it has a saved enquiry to add to.
    expect(res.status).toBe(500);
    expect(emails).toHaveLength(2);
    expect(emails[0].subject).toBe('Website form started, not saved: Jane');
    expect(emails[0].text).toContain('Phone: 07700 900123');
    expect(emails[0].text).toContain('They may still be filling in the rest.');
  });

  it('sends no such email when the save worked', async () => {
    db.is = 'up';
    const res = await post('quote/start', seller);

    expect(await res.json()).toEqual({ quoteId: 'quote_1' });
    expect(emails).toEqual([]);
  });
});

describe('the words in the email', () => {
  it('keeps the subject to one short line, whatever was typed', async () => {
    const { rescueEmail } = await import('@/lib/enquiry-rescue');
    const { subject } = rescueEmail(
      {
        ...wholeForm,
        contactName: `Jane\r\nBcc: x@example.com ${'a'.repeat(300)}`,
      },
      'finished'
    );
    expect(subject).toBe('Website enquiry, not saved: Jane in AB12');
  });

  it('leaves out what was not asked, and says when there is no phone', async () => {
    const { rescueEmail } = await import('@/lib/enquiry-rescue');
    const { text } = rescueEmail(
      { ...seller, contactPhone: undefined, leadSource: undefined },
      'finished'
    );
    expect(text).toContain('Phone: none given');
    expect(text).not.toMatch(/undefined|null|Address|Home:|Asking price/);
  });

  it('says the postcode once when they typed it with the address', async () => {
    const { rescueEmail } = await import('@/lib/enquiry-rescue');
    const { text } = rescueEmail(
      { ...wholeForm, address: '12 Example Road, ab123cd' },
      'finished'
    );
    expect(text).toContain('Address: 12 Example Road, ab123cd\n');
  });

  it('gives their reason in the words on the form, once we have asked', async () => {
    const { rescueEmail } = await import('@/lib/enquiry-rescue');
    // The homepage form files a separation as "other", with the words beside it.
    const asked = { ...seller, situation: 'other', triggerLabel: 'Separation' };
    expect(rescueEmail(asked, 'finished').text).toContain(
      'Situation: Separation'
    );
    // Its first screen says "other" because it has not asked yet.
    const notYet = { ...seller, situation: 'other' };
    expect(rescueEmail(notYet, 'started').text).not.toContain('Situation');
  });
});

it('stops after 20 an hour, so a bot cannot bury the inbox', async () => {
  const { rescueEnquiry } = await import('@/lib/enquiry-rescue');
  const results: boolean[] = [];
  for (let i = 0; i < 22; i++) {
    results.push(await rescueEnquiry(wholeForm, 'finished'));
  }
  expect(results.filter(Boolean)).toHaveLength(20);
  expect(results.at(-1)).toBe(false);
});
