import { describe, expect, it, vi } from 'vitest';
import {
  type Contact,
  NO_CONTACT,
  type Need,
  type NeedCard,
  homeGroups,
  isLate,
  leavesTheList,
  needFor,
  needsYouLine,
  nextLine,
  saidOnlyStop,
  timesTaken,
  waitedTooLong,
  whoNeedsYou,
} from '../lib/needs-you';
import { CHASE_DONE_NOTE, OWN_STEPS } from '../lib/pipeline-stages';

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
    expect(list.booked.map((b) => b.card.id)).toEqual([
      'tomorrow',
      'next-week',
    ]);
  });

  it('says the number plainly', () => {
    expect(needsYouLine(1)).toBe('1 seller needs you');
    expect(needsYouLine(6)).toBe('6 sellers need you');
  });
});

describe('a time that was agreed', () => {
  const minutes = (n: number) => hours(n / 60);
  const due = (at: Date, over: Partial<NeedCard> = {}, contact = NO_CONTACT) =>
    needFor(card({ nextStepAt: at, ...over }), contact, now)?.due ?? null;

  it('is due from ten minutes before, for the rest of that day', () => {
    expect(due(minutes(30))).toBeNull();
    expect(due(minutes(9))).toEqual(minutes(9));
    expect(due(hours(-6))).toEqual(hours(-6));
    // Yesterday's is a catch-up, not a phone about to ring.
    expect(due(days(-1))).toBeNull();
  });

  it('is only for a time a person agreed, on a card that is open', () => {
    expect(due(minutes(-5), { nextStepNote: OWN_STEPS.replied })).toBeNull();
    expect(due(minutes(-5), { nextStepNote: CHASE_DONE_NOTE })).toBeNull();
    expect(
      due(minutes(-5), { status: 'rejected' }, wrote(hours(-1)))
    ).toBeNull();
  });

  it('says late after a quarter of an hour, not after a minute', () => {
    expect(isLate(minutes(-5), now)).toBe(false);
    expect(isLate(minutes(-15), now)).toBe(true);
    expect(isLate(null, now)).toBe(false);
    const missed = card({ nextStepAt: minutes(-25), nextStepNote: 'Call' });
    expect(nextLine(missed, needFor(missed, NO_CONTACT, now), now)).toBe(
      'Call. 25 min late'
    );
  });

  it('calls nobody late for a viewing they are standing in', () => {
    const viewing = (at: Date) =>
      card({ nextStepAt: at, nextStepNote: 'Viewing with Mo' });
    const says = (at: Date) =>
      nextLine(viewing(at), needFor(viewing(at), NO_CONTACT, now), now);
    // On the way there it is due, like any time somebody agreed.
    expect(due(minutes(5), { nextStepNote: 'Viewing with Mo' })).not.toBeNull();
    expect(due(minutes(-30), { nextStepNote: 'Viewing with Mo' })).toBeNull();
    expect(says(minutes(-30))).toBe('Viewing with Mo, today, 8:30am');
    expect(says(minutes(-46))).toBe('How did the viewing go?');
  });

  it('comes before everything else, the first one promised first', () => {
    // The fault on 26 Dec 2026: a call for 4:23pm sat under 61 others at 6pm.
    const list = whoNeedsYou(
      [
        card({ id: 'wrote' }),
        card({ id: 'any-time', nextStepAt: hours(1), nextStepNote: '2nd try' }),
        card({ id: 'at-2', nextStepAt: hours(5) }),
        card({ id: 'now', nextStepAt: minutes(5) }),
        card({ id: 'missed', nextStepAt: minutes(-90) }),
      ],
      new Map([['wrote', wrote(hours(-1))]]),
      now
    );
    expect(list.items.map((i) => i.card.id)).toEqual([
      'missed',
      'now',
      'wrote',
      'at-2',
      'any-time',
    ]);
    expect(
      homeGroups(list.items).groups.map((g) => [g.label, g.items.length])
    ).toEqual([
      ['Due now', 2],
      ['They got in touch', 1],
      ['Booked for today', 2],
    ]);
  });

  it('knows which times are promised already', () => {
    const list = whoNeedsYou(
      [
        card({ id: 'a', nextStepAt: hours(3) }),
        card({ id: 'b', nextStepAt: days(2) }),
        // Nobody is sitting by the phone for these.
        card({ id: 'c', nextStepAt: days(3), nextStepNote: OWN_STEPS.again }),
        card({ id: 'd', nextStepAt: hours(-3) }),
      ],
      new Map(),
      now
    );
    expect(timesTaken(list, now)).toEqual([
      hours(3).toISOString(),
      days(2).toISOString(),
    ]);
  });
});

describe('a home we have seen, and an offer we promised', () => {
  const seen = (at: Date, over: Partial<NeedCard> = {}) =>
    card({ nextStepAt: at, nextStepNote: 'Viewing', ...over });
  const owed = (at: Date, over: Partial<NeedCard> = {}) =>
    card({ nextStepAt: at, nextStepNote: OWN_STEPS.sendOffer, ...over });
  const order = (cards: NeedCard[], contacts = new Map<string, Contact>()) => {
    const { items } = whoNeedsYou(cards, contacts, now);
    return homeGroups(items).groups.map((g) => [
      g.label,
      g.items.map((n) => n.card.id),
    ]);
  };

  it('never count as gone quiet, however long ago', () => {
    expect(kind(seen(days(-9)))).toBe('today');
    expect(kind(owed(days(-9)))).toBe('today');
    // A viewing tomorrow, and an offer due tomorrow, are for tomorrow.
    expect(kind(seen(days(1)))).toBeNull();
    expect(kind(owed(days(1)))).toBeNull();
  });

  it('sit with what is due now, the oldest promise first', () => {
    expect(
      order([
        card({ id: 'call-later', nextStepAt: hours(3) }),
        owed(hours(1), { id: 'offer-today' }),
        card({ id: 'call-now', nextStepAt: hours(-0.5) }),
        seen(days(-1), { id: 'seen-yesterday' }),
        owed(days(-2), { id: 'offer-late' }),
      ])
    ).toEqual([
      ['Due now', ['offer-late', 'seen-yesterday', 'call-now']],
      // It has until the end of the day.
      ['Booked for today', ['call-later', 'offer-today']],
    ]);
  });

  it('are over for a seller who is closed or parked', () => {
    expect(kind(seen(days(-1), { status: 'rejected' }))).toBeNull();
    const parked = seen(days(-1), { status: 'withdrawn', parked: true });
    expect(needFor(parked, NO_CONTACT, now)?.viewed).toBeNull();
  });

  it('are still said when they have written as well', () => {
    const c = seen(days(-1));
    const need = needFor(c, wrote(hours(-1)), now);
    expect(need?.kind).toBe('wrote');
    expect(nextLine(c, need, now)).toBe(
      'They are waiting for an answer. How did the viewing go?'
    );
  });
});

describe('somebody waiting longer than we say they will', () => {
  it('is after 24 hours', () => {
    expect(waitedTooLong(hours(-23), now)).toBe(false);
    expect(waitedTooLong(hours(-25), now)).toBe(true);
  });

  it('starts counting on the day we said we are back', () => {
    // They wrote on 29 December, when the site said Monday 4 January.
    expect(waitedTooLong(days(-6), now, '2027-01-04')).toBe(false);
    expect(waitedTooLong(days(-6), days(1.1), '2027-01-04')).toBe(true);
    // Being away in the past excuses nobody who wrote after it.
    expect(waitedTooLong(hours(-30), now, '2026-09-01')).toBe(true);
  });
});

describe('whether a tap takes them off at once', () => {
  const off = (
    input: Parameters<typeof leavesTheList>[0],
    facts?: Parameters<typeof leavesTheList>[1]
  ) => leavesTheList(input, facts, now);

  it('does for no answer, unless they are still ours today', () => {
    expect(off({ kind: 'no_answer' }, { tries: 0 })).toBe(true);
    expect(off({ kind: 'no_answer' }, { tries: null })).toBe(true);
    // The third try: close them, or once more?
    expect(off({ kind: 'no_answer' }, { tries: 2 })).toBe(false);
    expect(off({ kind: 'no_answer' }, { laterToday: true })).toBe(false);
  });

  it('does not for a date today, or for the date after a move', () => {
    expect(off({ kind: 'book', at: days(2).toISOString() })).toBe(true);
    expect(off({ kind: 'book', at: hours(3).toISOString() })).toBe(false);
    const moved = { kind: 'book', at: days(2).toISOString(), moved: true };
    expect(off(moved)).toBe(true);
    // Their message is still not answered.
    expect(off(moved, { waiting: true })).toBe(false);
  });

  it('does not for a try, while an offer or a viewing is still open', () => {
    const job = { kind: 'offer' };
    expect(off({ kind: 'no_answer' }, { job, tries: 0 })).toBe(false);
    expect(off({ kind: 'spoke' }, { job })).toBe(false);
    expect(off({ kind: 'seen' }, { job })).toBe(false);
    // A date, or the end of it, answers it.
    const later = days(2).toISOString();
    expect(off({ kind: 'offer_sent', at: later }, { job })).toBe(true);
    expect(off({ kind: 'close' }, { job })).toBe(true);
  });

  it('does not for a message we only saw being opened', () => {
    expect(off({ kind: 'whatsapp' })).toBe(false);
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

describe('what happens next, in one line', () => {
  const next = (c: NeedCard, contact = NO_CONTACT) =>
    nextLine(c, needFor(c, contact, now), now);

  it('says the step and the day', () => {
    expect(
      next(card({ nextStepAt: days(1), nextStepNote: 'Ask about the keys' }))
    ).toBe('Ask about the keys, tomorrow, 9am');
    expect(next(card({ nextStepAt: days(-2) }))).toBe('Call. 2 days late');
    expect(next(card())).toBe('Nothing is booked');
    expect(next(card({ status: 'new_lead', stageEnteredAt: hours(-1) }))).toBe(
      'First call'
    );
  });

  it('does not put a comma after a question', () => {
    const asked = { nextStepNote: 'Did they reply?' };
    // One of the app's own follow-ups: nobody agreed a time, so none is said.
    expect(next(card({ ...asked, nextStepAt: days(1) }))).toBe(
      'Did they reply? Tomorrow'
    );
    expect(next(card({ ...asked, nextStepAt: days(-2) }))).toBe(
      'Did they reply? 2 days late'
    );
  });

  it('puts an answer they are waiting for before the booked step', () => {
    const c = card({ nextStepAt: days(1), nextStepNote: 'Viewing' });
    expect(next(c, wrote(hours(-1)))).toBe(
      'They are waiting for an answer. Then: Viewing, tomorrow, 9am'
    );
  });

  it('is honest about closed, parked and three tries', () => {
    expect(next(card({ status: 'rejected' }))).toBe('Closed');
    expect(next(card({ status: 'completed' }))).toBe('Sale completed');
    const parked = { status: 'withdrawn' as const, parked: true };
    expect(next(card({ ...parked, nextStepAt: days(1) }))).toBe(
      'Not now. We ask again tomorrow, 9am'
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
