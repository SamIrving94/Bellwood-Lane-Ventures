// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Calls a seller booked, and the buzz before one (/cron/calls). */

const ANT = '+447700900999';
const texts: string[] = [];
const answered = vi.fn(async () => true);
let waiting: unknown[] = [];

vi.mock('@repo/google', () => ({}));
vi.mock('@repo/database', () => ({
  database: {
    deal: {
      findUnique: async ({ where }: { where: { id: string } }) => ({
        sellerName: where.id === 'a' ? 'Jo Example' : 'Bo Example',
        sellerPhone: null,
        postcode: 'ME14 1AA',
      }),
    },
  },
}));
vi.mock('@repo/calendly/calls', async (original) => ({
  ...(await original<typeof import('@repo/calendly/calls')>()),
  readCalls: async () => waiting,
  readCall: async () => null,
  answerCall: answered,
}));
vi.mock('@repo/sms', async (original) => ({
  ...(await original<typeof import('@repo/sms')>()),
  isFromUs: async (_: unknown, from: string) => from === ANT,
  textUs: async (_: unknown, body: string) => {
    texts.push(body);
    return { ok: true };
  },
}));

const { answeredByUs } = await import('../app/cron/_lib/booked-calls');
const { buzzKey, dueNow } = await import('../app/cron/_lib/calls-due');

const held = (dealId: string) => ({
  dealId,
  record: {
    at: '2027-01-05T14:00:00.000Z',
    status: 'held',
    askedAt: '2027-01-05T09:00:00.000Z',
    secret: 's',
    rev: 'r',
  },
});

describe('our YES to a call', () => {
  beforeEach(() => {
    texts.length = 0;
    answered.mockClear();
    waiting = [held('a')];
  });

  it('confirms the one that is waiting', async () => {
    expect(await answeredByUs(ANT, 'Yes')).toBe(true);
    expect(answered).toHaveBeenCalledWith(
      expect.anything(),
      'a',
      'yes',
      expect.objectContaining({ at: '2027-01-05T14:00:00.000Z' })
    );
    // Google never answered here, so it must not say it is in there.
    expect(texts[0]).toContain('NOT in your calendar');
  });

  it('never guesses between two', async () => {
    waiting = [held('a'), held('b')];
    expect(await answeredByUs(ANT, 'yes')).toBe(true);
    expect(answered).not.toHaveBeenCalled();
    expect(texts[0]).toContain('Jo in ME14, Tue 5 Jan, 2pm: ');
    expect(texts[0]).toContain('Bo in ME14, Tue 5 Jan, 2pm: ');
  });

  it('leaves every other text alone', async () => {
    expect(await answeredByUs('+447700900123', 'yes')).toBe(false);
    expect(await answeredByUs(ANT, 'yes, ring me later')).toBe(false);
    expect(texts).toEqual([]);
  });
});

describe('a buzz when a call is due', () => {
  const at = new Date('2027-01-05T14:00:00Z');
  const card = (note: string, booked: Date | null = null) => ({
    id: 'a',
    sellerName: 'Jo Example',
    postcode: 'ME14 1AA',
    calendlyEventAt: booked,
    plan: { nextStepAt: at, nextStepNote: note },
  });
  const buzz = (c: ReturnType<typeof card>, minutes: number) =>
    dueNow(c, new Date(at.getTime() + minutes * 60_000)).map(
      (d) => `${d.what} ${d.when}`
    );

  it('goes ten minutes before, and again if nobody said how it went', () => {
    expect(buzz(card('Call'), -11)).toEqual([]);
    expect(buzz(card('Call'), -10)).toEqual(['Call soon']);
    expect(buzz(card('Call'), 12)).toEqual([]);
    expect(buzz(card('Call'), 15)).toEqual(['Call after']);
    expect(buzz(card('Call'), 60)).toEqual([]);
  });

  it('does not ask how a viewing went while they are still in it', () => {
    expect(buzz(card('Viewing with Sam'), -5)).toEqual(['Viewing soon']);
    expect(buzz(card('Viewing with Sam'), 20)).toEqual([]);
  });

  it('is quiet for a step with no agreed time', () => {
    expect(buzz(card('2nd try'), -5)).toEqual([]);
    expect(buzz(card('Send the offer'), -5)).toEqual([]);
  });

  it('is one buzz for a booked call that is also the next step', () => {
    expect(buzz(card('Call: they booked it', at), -5)).toEqual(['Call soon']);
  });

  it('buzzes again when the call has moved', () => {
    const [first] = dueNow(card('Call'), at);
    const moved = { ...first, at: new Date(at.getTime() + 3_600_000) };
    expect(buzzKey(first)).not.toBe(buzzKey(moved));
  });
});
