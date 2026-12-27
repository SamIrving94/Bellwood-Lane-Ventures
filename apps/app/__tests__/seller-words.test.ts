import { describe, expect, it, vi } from 'vitest';

vi.mock('@repo/database', () => ({ database: {} }));
vi.mock('@repo/sms', () => ({
  ukMobileE164: () => null,
  phoneKey: () => null,
}));

import { rowLine, sellerRow } from '../lib/inbox-list';
import type { UpdateEvent } from '../lib/latest-update';
import {
  type Contact,
  NO_CONTACT,
  type Need,
  type NeedCard,
  needFor,
} from '../lib/needs-you';
import { OWN_STEPS } from '../lib/pipeline-stages';
import { cardWords, factsLine, toPerson } from '../lib/seller-cards';
import { cardName, dialable, readablePhone } from '../lib/seller-people';

/**
 * What one seller's row says in the Inbox and on Home. Every seller here is
 * made up.
 */

// Monday 4 January 2027, 9am.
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
const message = (
  at: Date,
  over: Partial<Extract<UpdateEvent, { kind: 'text' | 'email' }>> = {}
): UpdateEvent => ({
  kind: 'text',
  direction: 'inbound',
  body: 'Can you ring me today?',
  failed: false,
  auto: false,
  from: null,
  at,
  ...over,
});
const log = (at: Date, action: string, detail: string): UpdateEvent => ({
  kind: 'log',
  action,
  detail,
  at,
});

describe('a row in the Inbox', () => {
  const row = (events: UpdateEvent[], waitingSince: Date | null = null) =>
    sellerRow(card(), events, { waitingSince, now });

  it('shows what a waiting seller said, not our automatic answer', () => {
    const r = row(
      [
        message(hours(-2)),
        message(hours(-1), {
          direction: 'outbound',
          auto: true,
          body: 'Thanks, when suits?',
        }),
      ],
      hours(-2)
    );
    expect(r?.row).toMatchObject({
      name: 'Fiona Gale',
      tag: 'CR2',
      href: '/inbox/seller/x',
      line: '“Can you ring me today?”',
      via: 'text',
      waiting: true,
    });
  });

  it('shows the last thing said, whichever way it was sent', () => {
    const r = row([
      message(days(-2)),
      message(days(-1), {
        kind: 'email',
        direction: 'outbound',
        body: 'Friday at 10 then.',
      }),
    ]);
    expect(r?.row).toMatchObject({
      line: 'Kept: Friday at 10 then.',
      via: 'email',
      when: 'Yesterday',
      waiting: false,
    });
    expect(r?.wroteBack).toBe(true);
  });

  it('knows who has never written back', () => {
    const r = row([message(days(-1), { direction: 'outbound', auto: true })]);
    expect(r?.wroteBack).toBe(false);
  });

  it('is no row at all when nobody has written: a call is not a message', () => {
    expect(row([log(days(-1), 'contact', 'Called, no answer')])).toBeNull();
    expect(row([])).toBeNull();
  });

  it('is on the list when they rang, though a call has no words', () => {
    const r = row(
      [log(hours(-1), 'contact', 'Seller rang the text number')],
      hours(-1)
    );
    expect(r?.row).toMatchObject({
      line: 'They rang the Kept number.',
      via: 'call',
      waiting: true,
    });
  });
});

describe('rowLine', () => {
  const said = {
    at: now,
    via: 'email' as const,
    theirs: false,
    auto: false,
    words: 'Friday at 10',
    failed: false,
  };

  it('says who wrote, and when it did not arrive', () => {
    expect(rowLine({ ...said, theirs: true })).toBe('Friday at 10');
    expect(rowLine(said)).toBe('Kept: Friday at 10');
    expect(rowLine({ ...said, failed: true })).toBe(
      'Not delivered: Friday at 10'
    );
  });

  it('does not repeat our set emails, or show an empty line', () => {
    expect(rowLine({ ...said, auto: true })).toBe(
      'Kept sent an automatic email.'
    );
    expect(rowLine({ ...said, via: 'text', auto: true, words: '' })).toBe(
      'Kept sent an automatic text.'
    );
    expect(rowLine({ ...said, words: '' })).toBe('Kept sent an email.');
    expect(rowLine({ ...said, theirs: true, words: '' })).toBe(
      'They sent an email.'
    );
  });
});

describe('a card on Home', () => {
  const words = (
    c: NeedCard,
    over: {
      contact?: Contact;
      events?: UpdateEvent[] | null;
      about?: string;
    } = {}
  ) =>
    cardWords(
      needFor(c, over.contact ?? NO_CONTACT, now) as Need,
      { events: over.events ?? [], about: over.about ?? null, agent: null },
      now
    );
  const at = hours(-2);
  const waiting: Contact = {
    ...NO_CONTACT,
    wrote: { at, knownAt: at, by: 'text' },
  };

  it('quotes them, and says an automatic reply is not an answer', () => {
    expect(
      words(card(), {
        contact: waiting,
        events: [
          message(at),
          message(hours(-1), { direction: 'outbound', auto: true }),
        ],
      })
    ).toEqual({
      when: '7am',
      late: false,
      line: '“Can you ring me today?”',
      small: 'Kept sent an automatic reply. They still need you.',
    });
  });

  it('never says "no contact yet" because a read failed', () => {
    expect(words(card(), { contact: waiting, events: null }).line).toBe(
      'They sent a text.'
    );
    const quiet = cardWords(
      needFor(card(), NO_CONTACT, now) as Need,
      { events: null, about: null, agent: null },
      now
    );
    expect(quiet.line).toBe('Open to see the latest.');
  });

  it('says what a new seller wants, a planned step, and what is late', () => {
    const lead = card({ status: 'new_lead', stageEnteredAt: hours(-3) });
    expect(words(lead, { about: 'Inherited home.' })).toMatchObject({
      when: '3 hours ago',
      line: 'Inherited home.',
    });
    expect(
      words(card({ nextStepAt: hours(5), nextStepNote: 'Ask about the keys' }))
    ).toMatchObject({ when: '2pm', line: 'Ask about the keys.' });
    expect(
      words(card({ nextStepAt: days(-3), nextStepNote: 'Call' }), {
        events: [log(days(-4), 'contact', 'Called, spoke to them')],
      })
    ).toEqual({
      when: '3 days late',
      late: true,
      line: 'Called, spoke to them.',
      small: 'You planned: Call.',
    });
    expect(words(card()).small).toBe('Nothing is booked.');
  });

  it('says so when they have waited too long, but not over the holidays', () => {
    const contact = { ...NO_CONTACT, wrote: null };
    const wroteAt = (at: Date) => ({
      ...contact,
      wrote: { at, knownAt: at, by: 'text' as const },
    });
    const head = (at: Date, backOn: string | null = null) => {
      const need = needFor(card(), wroteAt(at), now) as Need;
      const facts = { events: null, about: null, agent: null };
      const { when, late } = cardWords(need, facts, now, backOn);
      return [when, late];
    };
    expect(head(hours(-20))).toEqual(['Yesterday', false]);
    expect(head(days(-3))).toEqual(['3 days ago', true]);
    expect(head(days(-3), '2027-01-04')).toEqual(['Friday', false]);
  });

  it('puts a time that is due first, and still says what they wrote', () => {
    const at = hours(-0.5);
    const booked = card({ nextStepAt: at, nextStepNote: 'Ask about the keys' });
    expect(words(booked)).toMatchObject({
      when: '30 min late',
      late: true,
      line: 'Ask about the keys.',
    });
    expect(
      words(booked, {
        contact: {
          ...NO_CONTACT,
          wrote: { at: hours(-2), knownAt: hours(-2), by: 'text' },
        },
        events: [message(hours(-2))],
      })
    ).toMatchObject({
      when: '30 min late',
      line: '“Can you ring me today?”',
      small: 'Booked for 8:30am: Ask about the keys.',
    });
  });

  it('asks how a viewing went, and says when our offer is due', () => {
    const seen = (at: Date, over: Partial<NeedCard> = {}) =>
      card({ nextStepAt: at, nextStepNote: 'Viewing', ...over });
    expect(words(seen(hours(-1)))).toEqual({
      when: '8am',
      late: false,
      line: 'How did the viewing go?',
      small: 'If we want it, our offer is due by Wed 6 Jan.',
    });
    // Wednesday 30 December. New Year's Day and the weekend do not count.
    expect(words(seen(days(-5)))).toMatchObject({
      late: false,
      small: 'If we want it, our offer is due today.',
    });
    expect(words(seen(days(-7)))).toMatchObject({
      late: true,
      small: 'Our offer was due on Wednesday.',
    });
    // They have our offer already, so nothing is owed.
    expect(words(seen(days(-7), { status: 'offer_made' }))).toMatchObject({
      late: false,
      small: null,
    });
  });

  it('counts the days to an offer, not the hours', () => {
    const owed = (at: Date) =>
      words(card({ nextStepAt: at, nextStepNote: OWN_STEPS.sendOffer }));
    expect(owed(hours(1))).toEqual({
      when: 'Today',
      late: false,
      line: 'Send the offer.',
      small: 'We promised it by the end of today.',
    });
    expect(owed(days(-1))).toEqual({
      when: '1 day late',
      late: true,
      line: 'Send the offer.',
      small: 'We promised it yesterday.',
    });
  });

  it('says the viewing or the offer under what they have just written', () => {
    const contact = {
      ...NO_CONTACT,
      wrote: { at: hours(-2), knownAt: hours(-2), by: 'text' as const },
    };
    const facts = { contact, events: [message(hours(-2))] };
    const seen = card({ nextStepAt: days(-1), nextStepNote: 'Viewing' });
    expect(words(seen, facts)).toMatchObject({
      line: '“Can you ring me today?”',
      small: 'We saw it yesterday. How did the viewing go?',
    });
    const owed = card({
      nextStepAt: days(-1),
      nextStepNote: OWN_STEPS.sendOffer,
    });
    expect(words(owed, facts)).toMatchObject({
      when: '1 day late',
      line: '“Can you ring me today?”',
      small: 'Late as well: Send the offer.',
    });
  });

  it('gives a follow-up of its own a day, not a clock', () => {
    const own = card({
      nextStepAt: hours(1),
      nextStepNote: 'Did they reply?',
    });
    expect(words(own)).toMatchObject({ when: 'Today', late: false });
  });

  it('adds up three tries', () => {
    const lead = card({ status: 'new_lead', stageEnteredAt: days(-6) });
    expect(
      words(lead, {
        contact: { ...NO_CONTACT, tries: 3 },
        events: [
          log(days(-5), 'contact', 'Called, no answer'),
          log(days(-4), 'contact', 'Called, no answer'),
          log(days(-2), 'contact', 'Opened WhatsApp'),
        ],
      })
    ).toMatchObject({
      when: '3 tries',
      line: 'Rang twice, used WhatsApp once. No reply.',
    });
  });
});

describe('who to ring', () => {
  it('uses the agent when the card has no seller details', () => {
    const bare = card({
      sellerName: null,
      sellerPhone: null,
      sellerEmail: null,
    });
    const agent = {
      name: 'Jo Reed',
      firm: 'Reed Homes',
      phone: '01632 960001',
      email: 'jo@agent.example',
    };
    expect(toPerson(bare, { agent, now })).toMatchObject({
      name: 'Jo Reed',
      first: 'Jo',
      phone: '01632 960001',
      // The founders' WhatsApp draft is written to a seller.
      whatsapp: null,
    });
    // A seller's own details always win.
    expect(toPerson(card(), { agent, now }).name).toBe('Fiona Gale');
  });

  it('says when they told us to stop, and drops WhatsApp with the texts', () => {
    const person = toPerson(card(), { now, stoppedAt: days(-1) });
    expect(person.stopped).toBe('They said STOP to texts yesterday.');
    expect(person.whatsapp).toBeNull();
    expect(person.phone).toBe('07700 900111');
    expect(toPerson(card(), { now }).stopped).toBeNull();
  });

  it('knows when a call is still to come today', () => {
    const later = (c: NeedCard) => toPerson(c, { now }).laterToday;
    expect(later(card({ nextStepAt: hours(6) }))).toBe(true);
    expect(later(card({ nextStepAt: hours(-1) }))).toBe(false);
    expect(later(card({ nextStepAt: days(1) }))).toBe(false);
    expect(later(card({ nextStepAt: hours(6), nextStepNote: '2nd try' }))).toBe(
      false
    );
  });

  it('offers to keep a later date, never today’s or a close-it note', () => {
    const keep = (c: NeedCard) => toPerson(c, { now }).keep?.label ?? null;
    expect(keep(card({ nextStepAt: days(3), nextStepNote: 'Viewing' }))).toBe(
      'Viewing, Thu 7 Jan, 9am'
    );
    expect(
      keep(card({ nextStepAt: days(1), nextStepNote: OWN_STEPS.sendOffer }))
    ).toBe('Send the offer by tomorrow');
    expect(keep(card({ nextStepAt: hours(3) }))).toBeNull();
    expect(
      keep(
        card({
          nextStepAt: days(1),
          nextStepNote: 'No reply after 3 tries: close it?',
        })
      )
    ).toBeNull();
  });
});

describe('small words', () => {
  it('writes a shouted name the way they would', () => {
    expect(
      cardName({ sellerName: 'MARGARET SMITH', address: '19 Juniper Court' })
    ).toBe('Margaret Smith');
  });

  it('names a card with no name, and one with nothing', () => {
    expect(cardName({ sellerName: ' ', address: '19 Juniper Court' })).toBe(
      '19 Juniper Court'
    );
    expect(
      cardName({ sellerName: null, address: 'Address not given yet' })
    ).toBe('Name not known');
  });

  it('reads the form back in a few words', () => {
    expect(
      factsLine({
        sellerType: 'probate',
        bedrooms: 3,
        propertyType: 'terraced',
        form: 'meta_instant_form',
      })
    ).toBe('Facebook form. Inherited home. 3 bed terraced.');
    expect(
      factsLine({
        sellerType: 'other',
        bedrooms: null,
        propertyType: 'unknown',
        form: null,
      })
    ).toBeNull();
    // Added by hand: there was no form to name.
    expect(
      factsLine({
        sellerType: 'other',
        bedrooms: 3,
        propertyType: 'terraced',
        form: null,
      })
    ).toBe('3 bed terraced.');
  });

  it('dials real numbers only, and prints them the way people say them', () => {
    expect(dialable('+44 7700 900 123')).toBe('+447700900123');
    expect(dialable('7700 900123')).toBe('07700900123');
    expect(dialable('n/a')).toBeNull();
    expect(dialable(null)).toBeNull();
    expect(readablePhone('+447700900123')).toBe('07700 900123');
    expect(readablePhone('07700900123')).toBe('07700 900123');
    expect(readablePhone('07700 900 123')).toBe('07700 900123');
    expect(readablePhone('ask at the pub')).toBe('ask at the pub');
    expect(readablePhone('7700900123')).toBe('07700 900123');
    expect(readablePhone('02079460188')).toBe('020 7946 0188');
    expect(readablePhone('+441614960123')).toBe('0161 496 0123');
    expect(readablePhone('01134960123')).toBe('0113 496 0123');
    expect(readablePhone('01632960123')).toBe('01632 960123');
  });
});
