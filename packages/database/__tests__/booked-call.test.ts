import { beforeEach, describe, expect, it } from 'vitest';
import {
  BOOKED_CALL_NOTE,
  bookCallOnCard,
  cancelCallOnCard,
} from '../booked-call';

const now = new Date('2027-01-04T09:00:00Z');
const at = (iso: string) => new Date(iso);
const CALL = at('2027-01-06T14:00:00Z');

type Plan = { nextStepAt: Date | null; nextStepNote: string | null };

/** One card, in memory. Only the calls booked-call.ts makes. */
function card(over: { status?: string; plan?: Plan | null } = {}) {
  const state = {
    status: over.status ?? 'contacted',
    calendlyEventAt: null as Date | null,
    plan: over.plan ?? null,
    log: [] as { action: string; detail: string }[],
  };
  const db = {
    deal: {
      updateMany: async ({ data }: { data: { status: string } }) => {
        if (state.status !== 'new_lead') {
          return { count: 0 };
        }
        state.status = data.status;
        return { count: 1 };
      },
      update: async ({ data }: { data: { calendlyEventAt: Date | null } }) => {
        state.calendlyEventAt = data.calendlyEventAt;
      },
    },
    dealActivity: {
      create: async ({
        data,
      }: { data: { action: string; detail: string } }) => {
        state.log.push({ action: data.action, detail: data.detail });
      },
    },
    dealPlan: {
      findUnique: async () => state.plan,
      upsert: async ({ update }: { update: Plan }) => {
        state.plan = { ...update };
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { nextStepNote: { startsWith: string } };
        data: Plan;
      }) => {
        if (
          state.plan?.nextStepNote?.startsWith(where.nextStepNote.startsWith)
        ) {
          state.plan = { ...data };
        }
      },
    },
  };
  return {
    state,
    book: (when: Date | null, moved?: boolean) =>
      // biome-ignore lint/suspicious/noExplicitAny: fake client
      bookCallOnCard(db as any, 'd1', { at: when, moved, now }),
    // biome-ignore lint/suspicious/noExplicitAny: fake client
    cancel: () => cancelCallOnCard(db as any, 'd1'),
  };
}

describe('a call the seller booked', () => {
  let c: ReturnType<typeof card>;
  beforeEach(() => {
    c = card({ status: 'new_lead' });
  });

  it('moves New to Talking and becomes the next step', async () => {
    await c.book(CALL);
    expect(c.state.status).toBe('contacted');
    expect(c.state.plan).toEqual({
      nextStepAt: CALL,
      nextStepNote: BOOKED_CALL_NOTE,
    });
    expect(c.state.calendlyEventAt).toEqual(CALL);
    expect(c.state.log.at(-1)).toEqual({
      action: 'call_booked',
      detail: 'They booked a call: 2027-01-06T14:00:00.000Z',
    });
  });

  it('follows the call when they move it', async () => {
    await c.book(CALL);
    const moved = at('2027-01-08T10:00:00Z');
    await c.book(moved, true);
    expect(c.state.plan?.nextStepAt).toEqual(moved);
    expect(c.state.log.at(-1)?.detail).toBe(
      'They moved their call: 2027-01-08T10:00:00.000Z'
    );
  });

  it('takes the step away when they cancel', async () => {
    await c.book(CALL);
    await c.cancel();
    expect(c.state.plan).toEqual({ nextStepAt: null, nextStepNote: null });
    expect(c.state.calendlyEventAt).toBeNull();
    expect(c.state.log.at(-1)?.action).toBe('call_cancelled');
  });

  it('writes the log and guesses no date when the booking names no time', async () => {
    await c.book(null);
    expect(c.state.plan).toBeNull();
    expect(c.state.log.at(-1)?.detail).toBe('They booked a call');
  });
});

describe('what one of us had planned', () => {
  const planned = (when: string, nextStepNote: string | null) =>
    card({ plan: { nextStepAt: at(when), nextStepNote } });

  it('keeps an earlier step: the viewing is still first', async () => {
    const c = planned('2027-01-05T11:00:00Z', 'Viewing');
    await c.book(CALL);
    expect(c.state.plan).toEqual({
      nextStepAt: at('2027-01-05T11:00:00Z'),
      nextStepNote: 'Viewing',
    });
  });

  it('puts the call first and keeps a later step in the note', async () => {
    const c = planned('2027-01-12T11:00:00Z', 'Viewing');
    await c.book(CALL);
    expect(c.state.plan?.nextStepAt).toEqual(CALL);
    expect(c.state.plan?.nextStepNote).toBe(
      'Call: they booked it. Then: Viewing, Tue 12 Jan, 11:00'
    );
  });

  it('replaces a step in the past, and a chase the app planned', async () => {
    for (const [when, note] of [
      ['2027-01-02T10:00:00Z', 'Ring about the lease'],
      ['2027-01-05T10:00:00Z', '2nd try: call or WhatsApp'],
      ['2027-01-20T10:00:00Z', 'No reply after 3 tries: close it?'],
    ]) {
      const c = planned(when, note);
      await c.book(CALL);
      expect(c.state.plan).toEqual({
        nextStepAt: CALL,
        nextStepNote: BOOKED_CALL_NOTE,
      });
    }
  });

  it('leaves our own step alone when they cancel', async () => {
    const c = planned('2027-01-05T11:00:00Z', 'Viewing');
    await c.cancel();
    expect(c.state.plan?.nextStepNote).toBe('Viewing');
  });
});
