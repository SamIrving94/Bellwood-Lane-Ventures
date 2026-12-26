import { describe, expect, it, vi } from 'vitest';
import {
  type Contact,
  NO_CONTACT,
  type Need,
  type NeedCard,
  homeGroups,
  needFlag,
  needFor,
  needsYouLine,
  nextLine,
  saidOnlyStop,
  whoNeedsYou,
} from '../lib/needs-you';
import { CHASE_DONE_NOTE } from '../lib/pipeline-stages';

vi.mock('@repo/database', () => ({ database: {} }));

// Monday 4 January 2027, the first day back.
const now = new Date('2027-01-04T09:00:00Z');
const hours = (n: number) => new Date(now.getTime() + n * 3_600_000);
const days = (n: number) => hours(n * 24);

const card = (over: Partial<NeedCard> = {}): NeedCard => ({
  id: 'x',
  status: 'contacted',
  parked: false,
  stageEnteredAt: days(-20),
  nextStepAt: null,
  nextStepNote: null,
  sellerName: 'Fiona Gale',
  address: '19 Juniper Court',
  postcode: 'CR2 0AA',
  sellerPhone: '07700 900111',
  sellerEmail: 'fiona@example.com',
  ...over,
});
const wrote = (at: Date, over: Partial<Contact> = {}): Contact => ({
  ...NO_CONTACT,
  wrote: { at, knownAt: at, by: 'text' },
  ...over,
});
const kind = (c: NeedCard, contact = NO_CONTACT) =>
  needFor(c, contact, now)?.kind ?? null;

describe('they got in touch', () => {
  it('puts a seller who wrote on the list, even with a later step booked', () => {
    // The fault on 24 Dec 2026: "Can you ring me today?" stayed hidden
    // behind a call booked for next week.
    expect(kind(card({ nextStepAt: days(5) }), wrote(hours(-2)))).toBe('wrote');
  });

  it('takes them off once a person has done something about it', () => {
    const booked = card({ nextStepAt: days(5) });
    expect(kind(booked, wrote(hours(-2), { dealtAt: hours(-1) }))).toBeNull();
    expect(
      kind(booked, wrote(hours(-2), { answeredAt: hours(-1) }))
    ).toBeNull();
    // Something done before they wrote was about something else.
    expect(kind(booked, wrote(hours(-2), { dealtAt: hours(-3) }))).toBe(
      'wrote'
    );
  });

  it('does not count a tap made before the email reached the app', () => {
    // Sent 9:00, read from Gmail 9:40, and a call logged in between.
    const contact: Contact = {
      ...NO_CONTACT,
      wrote: { at: hours(-3), knownAt: hours(-2), by: 'email' },
      dealtAt: hours(-2.5),
    };
    expect(kind(card(), contact)).toBe('wrote');
    // A reply sent from Gmail in between does answer it.
    expect(
      kind(card({ nextStepAt: days(3) }), {
        ...contact,
        dealtAt: null,
        answeredAt: hours(-2.5),
      })
    ).toBeNull();
  });

  it('brings back a closed or parked seller only if they wrote after that', () => {
    const lost = card({ status: 'rejected', stageEnteredAt: days(-3) });
    expect(kind(lost, wrote(days(-1)))).toBe('wrote');
    expect(kind(lost, wrote(days(-4)))).toBeNull();
    const parked = card({
      status: 'withdrawn',
      parked: true,
      stageEnteredAt: days(-3),
      nextStepAt: days(60),
    });
    expect(kind(parked, wrote(days(-1)))).toBe('wrote');
    expect(kind(parked)).toBeNull();
  });

  it('waits for no answer to a bare STOP, but reads one with more in it', () => {
    for (const text of ['STOP', 'Stop.', ' stop please ', 'Unsubscribe']) {
      expect(saidOnlyStop(text)).toBe(true);
    }
    expect(saidOnlyStop('Please stop texting me')).toBe(true);
    // These end the texts too (isStopRequest), and somebody should read them.
    for (const text of [
      'End of January suits me',
      'Stop texting, ring me',
      'Cancel Tuesday, can you do Friday?',
      'No more than two weeks please',
    ]) {
      expect(saidOnlyStop(text)).toBe(false);
    }
  });

  it('treats a month-old message as catching up', () => {
    expect(kind(card(), wrote(days(-40)))).toBe('late');
  });
});

describe('new, today, late, let go', () => {
  it('keeps the Christmas leads new on the first day back', () => {
    const lead = (d: number) =>
      card({ status: 'new_lead', stageEnteredAt: days(d) });
    expect(kind(lead(-11))).toBe('new');
    expect(kind(lead(-15))).toBe('late');
  });

  it('is today by the UK day: earlier today, later today, not tomorrow', () => {
    expect(kind(card({ nextStepAt: hours(-1) }))).toBe('today');
    expect(kind(card({ nextStepAt: hours(5) }))).toBe('today');
    expect(kind(card({ nextStepAt: hours(25) }))).toBeNull();
    expect(kind(card({ nextStepAt: days(-1) }))).toBe('late');
    expect(kind(card())).toBe('late');
  });

  it('checks in with a parked seller on the day, and not before', () => {
    const parked = (at: Date | null) =>
      card({ status: 'withdrawn', parked: true, nextStepAt: at });
    expect(kind(parked(hours(1)))).toBe('today');
    expect(kind(parked(days(-2)))).toBe('late');
    expect(kind(parked(null))).toBeNull();
  });

  it('asks to let go after three tries, unless a person booked one more', () => {
    const tried: Contact = { ...NO_CONTACT, tries: 3 };
    const lead = card({ status: 'new_lead', stageEnteredAt: days(-6) });
    expect(kind(lead, tried)).toBe('letgo');
    expect(
      kind(
        {
          ...lead,
          nextStepAt: days(-1),
          nextStepNote: CHASE_DONE_NOTE,
        },
        tried
      )
    ).toBe('letgo');
    const again = { ...lead, nextStepNote: 'One more try' };
    expect(kind({ ...again, nextStepAt: days(1) }, tried)).toBeNull();
    expect(kind({ ...again, nextStepAt: hours(1) }, tried)).toBe('today');
  });

  it('never lists a closed seller who has not written', () => {
    for (const status of ['completed', 'rejected', 'withdrawn'] as const) {
      expect(kind(card({ status, nextStepAt: days(-1) }))).toBeNull();
    }
  });
});

describe('the whole list', () => {
  it('is in one order, counts each seller once, and knows who is later', () => {
    const list = whoNeedsYou(
      [
        card({ id: 'none' }),
        card({ id: 'tomorrow', nextStepAt: days(1) }),
        card({ id: 'next-week', nextStepAt: days(7) }),
        card({ id: 'late-old', nextStepAt: days(-9) }),
        card({ id: 'late', nextStepAt: days(-2) }),
        card({ id: 'at-2', nextStepAt: hours(5) }),
        card({ id: 'at-10', nextStepAt: hours(1) }),
        card({ id: 'lead-old', status: 'new_lead', stageEnteredAt: days(-3) }),
        card({ id: 'lead', status: 'new_lead', stageEnteredAt: hours(-1) }),
        card({ id: 'wrote' }),
      ],
      new Map([['wrote', wrote(hours(-1))]]),
      now
    );
    expect(list.items.map((i) => i.card.id)).toEqual([
      'wrote',
      'lead',
      'lead-old',
      'at-10',
      'at-2',
      'late',
      'late-old',
      'none',
    ]);
    expect(list.later).toBe(2);
    expect(list.soon.map((b) => b.card.id)[0]).toBe('tomorrow');
    expect(list.soon).toHaveLength(2);
  });

  it('says the number plainly', () => {
    expect(needsYouLine(1)).toBe('1 seller needs you');
    expect(needsYouLine(6)).toBe('6 sellers need you');
  });
});

describe('how Home shows it', () => {
  const need = (c: NeedCard, contact = NO_CONTACT) =>
    needFor(c, contact, now) as Need;
  const late = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      need(card({ id: `late-${i}`, nextStepAt: days(-2 - i) }))
    );
  const urgent = [
    need(card({ id: 'wrote' }), wrote(hours(-1))),
    need(card({ id: 'today', nextStepAt: hours(2) })),
  ];

  it('shows a few quiet sellers as cards', () => {
    const { groups, quiet } = homeGroups([...urgent, ...late(3)]);
    expect(groups.map((g) => [g.label, g.items.length])).toEqual([
      ['They got in touch', 1],
      ['Booked for today', 1],
      ['Catch up', 3],
    ]);
    expect(quiet).toBe(0);
  });

  it('puts more than that behind one button, and never the urgent ones', () => {
    const { groups, quiet } = homeGroups([...urgent, ...late(19)]);
    expect(groups.map((g) => g.kind)).toEqual(['wrote', 'today']);
    expect(quiet).toBe(19);
  });

  it('loses nobody either way', () => {
    for (const n of [0, 3, 4, 30]) {
      const all = [...urgent, ...late(n)];
      const { groups, quiet } = homeGroups(all);
      const shown = groups.reduce((sum, g) => sum + g.items.length, 0);
      expect(shown + quiet).toBe(all.length);
    }
  });
});

describe('the same reason, in a few words', () => {
  const flag = (c: NeedCard, contact = NO_CONTACT) =>
    needFlag(needFor(c, contact, now) as Need, now);

  it('reads the same on the board as on Home', () => {
    expect(flag(card(), wrote(hours(-1)))).toEqual({
      tone: 'red',
      text: 'Reply to them',
    });
    const rang = { at: hours(-1), knownAt: hours(-1), by: 'call' as const };
    expect(flag(card(), { ...NO_CONTACT, wrote: rang }).text).toBe(
      'Ring them back'
    );
    expect(flag(card({ nextStepAt: hours(5) })).text).toBe('Today, 2:00pm');
    expect(flag(card({ nextStepAt: days(-3) })).text).toBe('3 days late');
    expect(flag(card()).text).toBe('No next step');
    const lead = card({ status: 'new_lead', stageEnteredAt: hours(-3) });
    expect(flag(lead).text).toBe('Call · 3h waiting');
    expect(flag(lead, { ...NO_CONTACT, tries: 3 }).text).toBe(
      '3 tries, no reply'
    );
  });
});

describe('what happens next, in one line', () => {
  const next = (c: NeedCard, contact = NO_CONTACT) =>
    nextLine(c, needFor(c, contact, now), now);

  it('says the step and the day', () => {
    expect(
      next(card({ nextStepAt: days(1), nextStepNote: 'Ask about the keys' }))
    ).toBe('Ask about the keys, tomorrow, 9:00am');
    expect(next(card({ nextStepAt: days(-2) }))).toBe('Call. 2 days late');
    expect(next(card())).toBe('Nothing is booked');
    expect(next(card({ status: 'new_lead', stageEnteredAt: hours(-1) }))).toBe(
      'First call'
    );
  });

  it('does not put a comma after a question', () => {
    const asked = { nextStepNote: 'Did they reply?' };
    expect(next(card({ ...asked, nextStepAt: days(1) }))).toBe(
      'Did they reply? Tomorrow, 9:00am'
    );
    expect(next(card({ ...asked, nextStepAt: days(-2) }))).toBe(
      'Did they reply? 2 days late'
    );
  });

  it('puts an answer they are waiting for before the booked step', () => {
    const c = card({ nextStepAt: days(1), nextStepNote: 'Viewing' });
    expect(next(c, wrote(hours(-1)))).toBe(
      'They are waiting for an answer. Then: Viewing, tomorrow, 9:00am'
    );
  });

  it('is honest about closed, parked and three tries', () => {
    expect(next(card({ status: 'rejected' }))).toBe('Closed');
    expect(next(card({ status: 'completed' }))).toBe('Sale completed');
    const parked = { status: 'withdrawn' as const, parked: true };
    expect(next(card({ ...parked, nextStepAt: days(1) }))).toBe(
      'Not now. We ask again tomorrow, 9:00am'
    );
    expect(next(card({ ...parked, nextStepAt: days(-1) }))).toBe(
      'Not now. Time to ask again'
    );
    const lead = card({ status: 'new_lead', stageEnteredAt: days(-6) });
    expect(next(lead, { ...NO_CONTACT, tries: 3 })).toBe(
      '3 tries, no reply. Close them, or try once more'
    );
  });
});
