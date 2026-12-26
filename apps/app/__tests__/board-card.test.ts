import { describe, expect, it, vi } from 'vitest';
import {
  boardLine,
  boardOrder,
  stageToShow,
  underName,
} from '../lib/board-card';
import {
  type Contact,
  NO_CONTACT,
  type NeedCard,
  needFor,
} from '../lib/needs-you';
import { OWN_STEPS } from '../lib/pipeline-stages';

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
const line = (c: NeedCard, contact: Contact = NO_CONTACT) =>
  boardLine(c, needFor(c, contact, now), now);
const got = (at: Date, by: 'text' | 'call'): Contact => ({
  ...NO_CONTACT,
  wrote: { at, knownAt: at, by },
});

describe('what a card on the board says', () => {
  it('puts somebody who is waiting for us first, whatever is booked', () => {
    const booked = card({ nextStepAt: days(5) });
    expect(line(booked, got(hours(-1), 'text'))).toEqual({
      text: 'Reply to them',
      tone: 'bad',
    });
    expect(line(booked, got(hours(-1), 'call')).text).toBe('Ring them back');
  });

  it('times a new seller against the 24 hours we promise', () => {
    const lead = (since: Date) =>
      line(card({ status: 'new_lead', stageEnteredAt: since }));
    expect(lead(hours(-0.02))).toEqual({ text: 'Just in', tone: 'good' });
    expect(lead(hours(-0.5))).toEqual({
      text: 'Waiting 30 min',
      tone: 'good',
    });
    expect(lead(hours(-5))).toEqual({ text: 'Waiting 5 hours', tone: 'warn' });
    expect(lead(hours(-30)).tone).toBe('bad');
    // "686h" is a sum to do in your head.
    expect(lead(days(-10)).text).toBe('Waiting 10 days');
  });

  it('puts a time that is due over a message', () => {
    const due = card({ nextStepAt: hours(-0.5) });
    expect(line(due, got(hours(-2), 'text'))).toEqual({
      text: 'Call. 30 min late',
      tone: 'bad',
    });
  });

  it('asks about a home we have seen, and never calls it late', () => {
    const seen = card({ nextStepAt: days(-2), nextStepNote: 'Viewing' });
    expect(line(seen)).toEqual({
      text: 'How did the viewing go?',
      tone: 'warn',
    });
  });

  it('says when an offer is due, and is loud once we broke our word', () => {
    const owed = (at: Date) =>
      line(card({ nextStepAt: at, nextStepNote: OWN_STEPS.sendOffer }));
    expect(owed(days(1))).toEqual({
      text: 'Send the offer by tomorrow',
      tone: null,
    });
    expect(owed(hours(1))).toEqual({
      text: 'Send the offer today',
      tone: 'warn',
    });
    expect(owed(days(-1))).toEqual({
      text: 'Send the offer. 1 day late',
      tone: 'bad',
    });
  });

  it('is louder about a date that went by than about no date', () => {
    expect(line(card({ nextStepAt: days(-3) }))).toEqual({
      text: 'Call. 3 days late',
      tone: 'bad',
    });
    expect(line(card())).toEqual({ text: 'Nothing is booked', tone: 'warn' });
  });

  it('leaves a card with a later date alone, however old it is', () => {
    const old = { stageEnteredAt: days(-90), nextStepAt: days(1) };
    expect(line(card({ ...old, nextStepNote: 'Viewing' }))).toEqual({
      text: 'Viewing, tomorrow, 9am',
      tone: null,
    });
    // Nor is a new seller with a call booked on the clock.
    expect(line(card({ ...old, status: 'new_lead' })).tone).toBeNull();
  });

  it('keeps the date in sight when the note is an essay', () => {
    const nextStepNote =
      'Ring after the solicitor has written, and ask about the damp in the back bedroom';
    expect(line(card({ nextStepAt: days(1), nextStepNote })).text).toBe(
      'Ring after the solicitor has written, and… Tomorrow, 9am'
    );
  });

  it('says what is on today, and when three tries got no reply', () => {
    expect(line(card({ nextStepAt: hours(5) }))).toEqual({
      text: 'Call, today, 2pm',
      tone: 'warn',
    });
    const lead = card({ status: 'new_lead', stageEnteredAt: hours(-3) });
    expect(line(lead, { ...NO_CONTACT, tries: 3 }).text).toBe(
      '3 tries, no reply'
    );
  });
});

describe('the money under a name', () => {
  const deal = { askingPricePence: 21_000_000, ourOfferPence: 18_500_000 };

  it('never shows our own working figure as an offer', () => {
    // Sam, 20 Dec 2026: "We offered" on a card nobody had been offered on.
    expect(underName('CR2', { ...deal, status: 'contacted' })).toBe(
      'CR2, asks £210,000'
    );
    expect(underName('CR2', { ...deal, status: 'offer_made' })).toBe(
      'CR2, offered £185,000'
    );
  });

  it('copes with nothing', () => {
    const none = { askingPricePence: null, ourOfferPence: 18_500_000 };
    expect(underName(null, { ...none, status: 'new_lead' })).toBe(
      'No address yet'
    );
  });
});

describe('the order in a column', () => {
  it('is Home’s order, then the soonest date, then the newest', () => {
    const late = card({ id: 'late', nextStepAt: days(-2) });
    const today = card({ id: 'today', nextStepAt: hours(2) });
    const soon = card({ id: 'soon', nextStepAt: days(1) });
    const next = card({ id: 'next', nextStepAt: days(4) });
    const old = card({ id: 'old', stageEnteredAt: days(-9) });
    const fresh = card({ id: 'fresh', stageEnteredAt: days(-1) });
    const needs = [today, late].flatMap(
      (c) => needFor(c, NO_CONTACT, now) ?? []
    );
    expect(
      boardOrder([old, next, late, fresh, soon, today], needs).map((c) => c.id)
    ).toEqual(['today', 'late', 'soon', 'next', 'fresh', 'old']);
  });
});

describe('the stage a phone opens on', () => {
  const at = (...status: NeedCard['status'][]) =>
    status.map((s) => ({ status: s }));

  it('is the one in the address, or the first with anyone in it', () => {
    expect(stageToShow('valuation', at('contacted'))).toBe('valuation');
    expect(stageToShow(undefined, at('offer_made', 'contacted'))).toBe(
      'contacted'
    );
    expect(stageToShow('nonsense', at('exchanged'))).toBe('exchanged');
    expect(stageToShow(undefined, [])).toBe('new_lead');
  });
});
