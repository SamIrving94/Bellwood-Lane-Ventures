import type { PrismaClient } from '@repo/database/generated/client';
import { describe, expect, it } from 'vitest';
import { NO_CONTACT, needFor } from '../lib/needs-you';
import { CHASE_DONE_NOTE, NOT_NOW, OWN_STEPS } from '../lib/pipeline-stages';
import {
  type Outcome,
  type SellerState,
  type UndoToken,
  applyOutcome,
  decide,
  lastByOther,
  nothingBooked,
  sayWhoElse,
  undoOutcome,
} from '../lib/seller-outcome';

// Monday 4 January 2027, 9am.
const now = new Date('2027-01-04T09:00:00Z');
const at = (iso: string) => new Date(iso);
const TOMORROW = at('2027-01-05T10:00:00Z');

const state = (over: Partial<SellerState> = {}): SellerState => ({
  status: 'contacted',
  stageEnteredAt: at('2026-12-20T09:00:00Z'),
  nextStepAt: null,
  nextStepNote: null,
  lostReason: null,
  activities: [],
  ...over,
});
const tried = (day: string) => ({
  action: 'contact',
  detail: 'Called, no answer',
  createdAt: at(`${day}T10:00:00Z`),
});
const spoke = (when: string | null = null, note?: string): Outcome => ({
  kind: 'spoke',
  at: when,
  note,
});

describe('every tap leaves a date, or closes the card', () => {
  it('"Spoke to them" books what was picked and moves New to Talking', () => {
    const c = decide(
      state({ status: 'new_lead' }),
      spoke('2027-01-07T10:00:00.000Z', 'Ask about the keys'),
      now
    );
    expect(c.status).toBe('contacted');
    expect(c.plan).toEqual({
      nextStepAt: at('2027-01-07T10:00:00Z'),
      nextStepNote: 'Ask about the keys',
      lostReason: null,
    });
    expect(c.logs.map((l) => l.detail)).toEqual([
      'Called, spoke to them',
      'Moved from New to Talking (call answered)',
      'Next step 7 Jan 2027, 10:00: Ask about the keys',
    ]);
  });

  it('"Spoke to them" with no date keeps a later one, or books one', () => {
    const later = at('2027-01-20T14:00:00Z');
    const kept = decide(
      state({ nextStepAt: later, nextStepNote: 'Visit' }),
      spoke(),
      now
    );
    expect(kept.plan).toMatchObject({
      nextStepAt: later,
      nextStepNote: 'Visit',
    });
    // Overdue is not "later": it gets a new date.
    const fresh = decide(
      state({ nextStepAt: at('2027-01-02T10:00:00Z') }),
      spoke(),
      now
    );
    expect(fresh.plan?.nextStepAt).toEqual(at('2027-01-06T10:00:00Z'));
  });

  it('"No answer" books the 2nd and 3rd try, then asks a person', () => {
    const lead = (...activities: SellerState['activities']) =>
      decide(
        state({ status: 'new_lead', activities }),
        { kind: 'no_answer' },
        now
      ).plan;
    expect(lead()).toMatchObject({
      nextStepAt: TOMORROW,
      nextStepNote: '2nd try',
    });
    expect(lead(tried('2026-12-22'))).toMatchObject({
      nextStepAt: at('2027-01-07T10:00:00Z'),
      nextStepNote: '3rd try',
    });
    expect(lead(tried('2026-12-22'), tried('2026-12-23'))).toMatchObject({
      nextStepNote: CHASE_DONE_NOTE,
    });
  });

  it('never moves a date a person agreed further ahead', () => {
    const agreed = {
      nextStepAt: at('2027-01-20T14:00:00Z'),
      nextStepNote: 'Back from holiday',
    };
    for (const status of ['new_lead', 'contacted'] as const) {
      expect(
        decide(state({ status, ...agreed }), { kind: 'no_answer' }, now).plan
      ).toBeNull();
      expect(
        decide(state({ status, ...agreed }), { kind: 'texted' }, now).plan
      ).toBeNull();
    }
  });

  it('a missed 2pm call becomes tomorrow; a text before it does not', () => {
    const booked = state({
      nextStepAt: at('2027-01-04T14:00:00Z'),
      nextStepNote: 'Call: they picked the time',
    });
    const two = at('2027-01-04T14:03:00Z');
    expect(decide(booked, { kind: 'no_answer' }, two).plan?.nextStepAt).toEqual(
      TOMORROW
    );
    expect(decide(booked, { kind: 'texted' }, now).plan).toBeNull();
  });

  it('a reply to someone at Talking comes back in two working days', () => {
    const friday = at('2027-01-08T09:00:00Z');
    expect(decide(state(), { kind: 'emailed' }, friday).plan).toMatchObject({
      nextStepAt: at('2027-01-12T10:00:00Z'),
      nextStepNote: 'Did they reply?',
    });
  });

  it('"Not now" parks them for three months and "Not for us" closes', () => {
    expect(
      decide(state(), { kind: 'not_now', months: 3, called: true }, now)
    ).toMatchObject({
      status: 'withdrawn',
      // 4 April is a Sunday, so it is asked on the Monday, by the UK clock.
      plan: { nextStepAt: at('2027-04-05T09:00:00Z'), lostReason: NOT_NOW },
    });
    expect(
      decide(
        state({ nextStepAt: TOMORROW }),
        { kind: 'close', reason: 'Not suitable', called: false },
        now
      )
    ).toMatchObject({
      status: 'withdrawn',
      plan: { nextStepAt: null, lostReason: 'Not suitable' },
    });
    expect(
      decide(state(), { kind: 'close', reason: 'No reply', called: false }, now)
        .status
    ).toBe('rejected');
  });

  it('ringing back a closed seller puts them on the board again', () => {
    const lost = state({ status: 'rejected', lostReason: 'Sold elsewhere' });
    expect(decide(lost, spoke(TOMORROW.toISOString()), now)).toMatchObject({
      status: 'contacted',
      plan: { nextStepAt: TOMORROW, lostReason: null },
    });
    // Answering their "no thanks" does not.
    expect(decide(lost, { kind: 'texted' }, now)).toMatchObject({
      status: null,
      plan: null,
    });
  });

  it('leaves a completed sale completed', () => {
    const sold = state({ status: 'completed' });
    expect(decide(sold, spoke(), now)).toMatchObject({
      status: null,
      plan: null,
    });
    expect(() =>
      decide(sold, { kind: 'not_now', months: 1, called: false }, now)
    ).toThrow(/completed/);
  });

  it('refuses a date that has passed', () => {
    expect(() =>
      decide(state(), spoke('2027-01-03T10:00:00.000Z'), now)
    ).toThrow(/not passed/);
  });

  it('empties the list: after any tap, nobody is left without a date', () => {
    const taps: Outcome[] = [
      { kind: 'no_answer' },
      spoke(),
      { kind: 'whatsapp' },
      { kind: 'email_opened' },
      { kind: 'texted' },
      { kind: 'emailed' },
      { kind: 'seen', at: null },
      { kind: 'not_now', months: 1, called: false },
      { kind: 'close', reason: 'Not suitable', called: false },
    ];
    for (const status of ['new_lead', 'contacted', 'offer_made'] as const) {
      for (const tap of taps) {
        const before = state({ status });
        const c = decide(before, tap, now);
        const after = {
          id: 'x',
          status: c.status ?? status,
          parked: c.plan?.lostReason === NOT_NOW,
          stageEnteredAt: now,
          nextStepAt: c.plan?.nextStepAt ?? null,
          nextStepNote: c.plan?.nextStepNote ?? null,
          sellerName: null,
          address: '',
          postcode: '',
          sellerPhone: null,
          sellerEmail: null,
        };
        expect([status, tap.kind, needFor(after, NO_CONTACT, now)]).toEqual([
          status,
          tap.kind,
          null,
        ]);
      }
    }
  });
});

describe('after a viewing, and until our offer has gone', () => {
  const YESTERDAY = at('2027-01-03T11:00:00Z');
  const seen = (over: Partial<SellerState> = {}) =>
    state({
      status: 'valuation',
      nextStepAt: YESTERDAY,
      nextStepNote: 'Viewing with Mo',
      ...over,
    });
  const WEDNESDAY = at('2027-01-06T10:00:00Z');
  const owed = (over: Partial<SellerState> = {}) =>
    seen({
      nextStepAt: WEDNESDAY,
      nextStepNote: OWN_STEPS.sendOffer,
      ...over,
    });
  const sent = (over: Partial<Outcome> = {}) =>
    ({
      kind: 'offer_sent',
      at: null,
      pence: 21_500_000,
      called: false,
      ...over,
    }) as Outcome;

  it('no try makes us forget either of them', () => {
    const tries: Outcome[] = [
      { kind: 'no_answer' },
      { kind: 'whatsapp' },
      { kind: 'email_opened' },
      { kind: 'texted' },
      { kind: 'emailed' },
      { kind: 'seen', at: null },
    ];
    for (const card of [seen(), owed(), owed({ nextStepAt: YESTERDAY })]) {
      for (const tap of tries) {
        const { plan, status, logs } = decide(card, tap, now);
        expect([tap.kind, plan, status]).toEqual([tap.kind, null, null]);
        // The call or the message is still written down.
        expect(logs.length + Number(tap.kind === 'texted')).toBe(1);
      }
    }
  });

  it('keeps the day we promised, even when that is over', () => {
    const late = at('2027-01-02T10:00:00Z').toISOString();
    const want: Outcome = {
      kind: 'book',
      at: late,
      note: OWN_STEPS.sendOffer,
      moved: false,
    };
    expect(decide(seen(), want, now).plan).toMatchObject({
      nextStepAt: at(late),
      nextStepNote: 'Send the offer',
    });
    // Any other date in the past is a slip of the thumb.
    expect(() => decide(seen(), { ...want, note: 'Call' }, now)).toThrow(
      /not passed/
    );
  });

  it('"The offer is sent" moves the card and asks about it', () => {
    const c = decide(owed(), sent(), now);
    expect(c.status).toBe('offer_made');
    expect(c.plan).toMatchObject({
      nextStepAt: WEDNESDAY,
      nextStepNote: OWN_STEPS.askOffer,
    });
    expect(c.logs).toEqual([
      { action: 'contact', detail: 'Offer sent: £215,000' },
      { action: 'status_change', detail: 'Moved from valuation to offer made' },
      {
        action: 'next_step',
        detail: `Next step 6 Jan 2027, 10:00: ${OWN_STEPS.askOffer}`,
      },
    ]);
  });

  it('writes down the call too, and the day somebody picked', () => {
    const c = decide(
      owed(),
      sent({ called: true, pence: null, at: TOMORROW.toISOString() }),
      now
    );
    expect(c.logs.map((l) => l.detail)).toEqual([
      'Called, spoke to them',
      'Offer sent',
      'Moved from valuation to offer made',
      'Next step 5 Jan 2027, 10:00: Offer: ask how they feel',
    ]);
    expect(c.plan?.nextStepAt).toEqual(TOMORROW);
  });

  it('a chat about something else does not put the offer off', () => {
    for (const nextStepAt of [WEDNESDAY, YESTERDAY]) {
      const c = decide(owed({ nextStepAt }), spoke(), now);
      expect(c.plan).toMatchObject({
        nextStepAt,
        nextStepNote: OWN_STEPS.sendOffer,
      });
      expect(c.logs.map((l) => l.detail)).toEqual(['Called, spoke to them']);
    }
  });

  it('replaces a follow-up of our own, which was for before the offer', () => {
    const c = decide(owed({ nextStepNote: OWN_STEPS.replied }), sent(), now);
    expect(c.plan?.nextStepNote).toBe(OWN_STEPS.askOffer);
  });

  it('a second offer keeps the stage, and a date still to come', () => {
    const later = {
      nextStepAt: at('2027-01-20T14:00:00Z'),
      nextStepNote: 'Call',
    };
    const c = decide(owed({ status: 'under_offer', ...later }), sent(), now);
    expect(c.status).toBeNull();
    expect(c.plan).toMatchObject(later);
  });

  it('puts a closed seller back on the board at Offer sent', () => {
    const c = decide(
      state({ status: 'rejected', lostReason: 'Wants more money' }),
      sent(),
      now
    );
    expect(c).toMatchObject({
      status: 'offer_made',
      plan: { lostReason: null, nextStepAt: WEDNESDAY },
    });
  });
});

type Row = Record<string, unknown> & { id: string };

/** Just enough of the database to save a tap and take it back. */
function fakeDb(deal: Row & { plan: Record<string, unknown> | null }) {
  const activities: Row[] = [];
  const todos: Row[] = [
    {
      id: 'todo',
      status: 'pending',
      metadata: { sourceType: 'email_inbound' },
    },
    { id: 'other', status: 'pending', metadata: { sourceType: 'deal_email' } },
  ];
  const inList = (rows: Row[], ids: string[]) =>
    rows.filter((r) => ids.includes(r.id));
  const db = {
    deal: {
      findUnique: async () => ({
        ...deal,
        plan: deal.plan && { ...deal.plan },
      }),
      update: async ({ data }: { data: Row }) => Object.assign(deal, data),
    },
    dealPlan: {
      upsert: async ({ update }: { update: Row }) => {
        deal.plan = { ...deal.plan, ...update };
      },
    },
    dealActivity: {
      // Everything, or the newest of what somebody else wrote.
      findMany: async ({ where }: never) => {
        const { userId } = where as { userId?: { notIn: string[] } };
        return userId
          ? activities
              .filter((a) => a.userId && !userId.notIn.includes(`${a.userId}`))
              .reverse()
          : activities;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        activities.find((a) => a.id === where.id) ?? null,
      create: async ({ data }: { data: Row }) => {
        if (activities.some((a) => a.id === data.id)) {
          throw Object.assign(new Error('Taken'), { code: 'P2002' });
        }
        const row = { ...data, id: data.id ?? `log${activities.length}` };
        activities.push(row);
        return row;
      },
      updateMany: async ({ where, data }: never) =>
        inList(activities, (where as { id: { in: string[] } }).id.in).map((r) =>
          Object.assign(r, data)
        ),
    },
    founderAction: {
      findMany: async () => todos,
      updateMany: async ({ where, data }: never) =>
        inList(todos, (where as { id: { in: string[] } }).id.in).map((r) =>
          Object.assign(r, data)
        ),
    },
    quoteDealLink: { findMany: async () => [] },
    $transaction: (all: Promise<unknown>[]) => Promise.all(all),
  };
  return { db: db as unknown as PrismaClient, deal, activities, todos };
}

describe('nothingBooked: ask for a date after a move by hand', () => {
  const booked = (iso: string, nextStepNote: string | null) =>
    nothingBooked({ nextStepAt: at(iso), nextStepNote }, now);

  it('asks when there is no date, an old one, or only a planned chase', () => {
    expect(nothingBooked(null, now)).toBe(true);
    expect(nothingBooked({ nextStepAt: null, nextStepNote: null }, now)).toBe(
      true
    );
    expect(booked('2027-01-02T10:00:00Z', 'Call')).toBe(true);
    // "3rd try" was for somebody nobody had spoken to.
    expect(booked('2027-01-07T10:00:00Z', '3rd try')).toBe(true);
    // Moved to Offer sent, so there is nothing left to send.
    expect(booked('2027-01-07T10:00:00Z', 'Send the offer')).toBe(true);
  });

  it('does not ask when a person has already picked one', () => {
    expect(booked('2027-01-07T10:00:00Z', 'Viewing')).toBe(false);
  });
});

describe('saving a tap, and Undo', () => {
  const start = () =>
    fakeDb({
      id: 'd1',
      status: 'new_lead',
      sellerName: 'Fiona Gale',
      stageEnteredAt: at('2027-01-03T09:00:00Z'),
      plan: null,
    });

  it('saves it all, says what is next, and puts it all back', async () => {
    const { db, deal, activities, todos } = start();
    const done = await applyOutcome(db, {
      dealId: 'd1',
      outcome: spoke(TOMORROW.toISOString()),
      userId: 'ant',
      now,
    });
    expect(done.said).toBe('Fiona is booked for tomorrow, 10am.');
    expect(deal).toMatchObject({
      status: 'contacted',
      plan: { nextStepAt: TOMORROW },
    });
    // The copy of the same job is ticked off; an unrelated to-do is not.
    expect(todos.map((t) => t.status)).toEqual(['completed', 'pending']);

    await undoOutcome(db, done.undo as UndoToken, 'ant');
    expect(deal).toMatchObject({
      status: 'new_lead',
      stageEnteredAt: at('2027-01-03T09:00:00Z'),
      plan: { nextStepAt: null, lostReason: null },
    });
    expect(new Set(activities.map((a) => a.action))).toEqual(
      new Set(['undone'])
    );
    expect(todos[0].status).toBe('pending');
  });

  it('puts what we offered on the card, and Undo puts the old figure back', async () => {
    const { db, deal } = fakeDb({
      id: 'd1',
      status: 'valuation',
      sellerName: 'Fiona Gale',
      stageEnteredAt: at('2027-01-03T09:00:00Z'),
      ourOfferPence: 19_000_000,
      plan: { nextStepAt: TOMORROW, nextStepNote: OWN_STEPS.sendOffer },
    });
    const done = await applyOutcome(db, {
      dealId: 'd1',
      outcome: {
        kind: 'offer_sent',
        at: null,
        pence: 21_500_000,
        called: false,
      },
      userId: 'ant',
      now,
    });
    expect(done.said).toBe('Offer sent. We ask Fiona about it on Wed 6 Jan.');
    expect(deal).toMatchObject({
      status: 'offer_made',
      ourOfferPence: 21_500_000,
    });
    await undoOutcome(db, done.undo as UndoToken, 'ant');
    expect(deal).toMatchObject({
      status: 'valuation',
      ourOfferPence: 19_000_000,
      plan: { nextStepAt: TOMORROW, nextStepNote: OWN_STEPS.sendOffer },
    });
  });

  it.each([
    [{ kind: 'no_answer' }, 'Send Fiona the offer by tomorrow.'],
    [{ kind: 'seen', at: null }, 'Send Fiona the offer by tomorrow.'],
  ] as const)('says what is still owed after %j', async (outcome, said) => {
    const { db } = fakeDb({
      id: 'd1',
      status: 'valuation',
      sellerName: 'Fiona Gale',
      stageEnteredAt: at('2027-01-03T09:00:00Z'),
      plan: { nextStepAt: TOMORROW, nextStepNote: OWN_STEPS.sendOffer },
    });
    const done = await applyOutcome(db, {
      dealId: 'd1',
      outcome,
      userId: 'ant',
      now,
    });
    expect(done.said).toBe(said);
  });

  it('will not undo over something newer', async () => {
    const { db, deal } = start();
    const done = await applyOutcome(db, {
      dealId: 'd1',
      outcome: { kind: 'no_answer' },
      userId: 'ant',
      now,
    });
    expect(done.said).toBe('We try Fiona again tomorrow.');
    deal.plan = { ...deal.plan, nextStepAt: at('2027-02-01T10:00:00Z') };
    await expect(
      undoOutcome(db, done.undo as UndoToken, 'sam')
    ).rejects.toThrow(/changed since/);
    expect(deal.plan.nextStepAt).toEqual(at('2027-02-01T10:00:00Z'));
  });

  it('saves the same tap once, however often the phone sends it', async () => {
    const { db, activities } = start();
    const tap = {
      dealId: 'd1',
      outcome: { kind: 'no_answer' } as const,
      userId: 'ant',
      key: 'abc-1234567',
      now,
    };
    expect((await applyOutcome(db, tap)).undo).not.toBeNull();
    // The answer got lost, so the phone sends it again.
    const second = await applyOutcome(db, { ...tap, again: true });
    expect(second).toEqual({ said: 'Saved.', undo: null });
    // Both on their way at once: the database lets one in.
    expect(await applyOutcome(db, tap)).toEqual(second);
    expect(activities).toHaveLength(1);
  });

  it('says who else has just been on to them, by name', async () => {
    const { db, activities } = start();
    activities.push({
      id: 'theirs',
      action: 'contact',
      detail: 'Called, no answer',
      userId: 'sam',
      createdAt: new Date(now.getTime() - 4 * 60_000),
    });
    const done = await applyOutcome(db, {
      dealId: 'd1',
      outcome: spoke(TOMORROW.toISOString()),
      userId: 'ant',
      now,
      nameOf: async () => 'Sam',
    });
    expect(done.said).toBe(
      'Fiona is booked for tomorrow, 10am. Sam rang them 4 min ago.'
    );
  });

  it('names the thing worth knowing out of one tap', async () => {
    const { db, activities } = start();
    const theirs = (action: string, detail: string, ms: number) =>
      activities.push({
        id: `theirs${ms}`,
        action,
        detail,
        userId: 'sam',
        createdAt: new Date(now.getTime() - 2 * 60_000 + ms),
      });
    const since = new Date(now.getTime() - 60 * 60_000);
    const ask = { dealId: 'd1', userId: 'ant', since };
    expect(await lastByOther(db, ask)).toBeNull();
    theirs('contact', 'Called, spoke to them', 0);
    theirs('status_change', 'Moved from New to Talking (call answered)', 1);
    theirs('next_step', 'Next step 5 Jan 2027, 10:00: Call', 2);
    const row = await lastByOther(db, ask);
    expect(row && sayWhoElse(row, 'Sam', now, 'Fiona')).toBe(
      'Sam spoke to Fiona 2 min ago.'
    );
    // My own taps are no news to me.
    expect(await lastByOther(db, { ...ask, userId: 'sam' })).toBeNull();
  });

  it.each([
    ['status_change', 'Talking to Viewing', "moved Fiona's card"],
    ['contact', 'Opened WhatsApp', 'was writing to Fiona'],
    ['contact', 'Email sent', 'sent Fiona a message'],
    ['next_step', 'Next step cleared', 'cleared the date for Fiona'],
    ['removed', 'Removed from the pipeline: Sold', 'closed Fiona'],
    ['not_now', 'Not now. Check in 4 Apr 2027', 'put Fiona on "Not now"'],
  ])('says "%s, %s" as "%s"', (action, detail, words) => {
    const row = { action, detail, createdAt: now };
    expect(sayWhoElse(row, 'Sam', now, 'Fiona')).toBe(`Sam ${words} just now.`);
  });

  it('never lets a tap that waited for a signal wipe a newer date', async () => {
    // Ant rang from a car park. Before the signal came back, Sam booked them.
    const { db, deal, activities, todos } = start();
    const thursday = at('2027-01-07T10:00:00Z');
    deal.plan = {
      nextStepAt: thursday,
      nextStepNote: 'Viewing',
      lostReason: null,
      updatedAt: new Date(now.getTime() + 20 * 60_000),
      updatedBy: 'sam',
    };
    const done = await applyOutcome(db, {
      dealId: 'd1',
      outcome: spoke(TOMORROW.toISOString()),
      userId: 'ant',
      now,
    });
    expect(deal.plan.nextStepAt).toEqual(thursday);
    expect(done).toEqual({
      said: 'Fiona: their card has changed since. That stands.',
      undo: null,
    });
    // The call was made, so it is still written down.
    expect(activities.map((a) => a.detail)).toEqual(['Called, spoke to them']);
    expect(todos[0].status).toBe('pending');
  });
});
