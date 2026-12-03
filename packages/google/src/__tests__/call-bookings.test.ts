import { describe, expect, it } from 'vitest';
import { matchBookingToQuote, readBookingEvent } from '../call-bookings';

const booking = {
  id: 'evt1',
  status: 'confirmed',
  start: { dateTime: '2026-12-03T10:30:00Z' },
  attendees: [
    { email: 'ant@wearekept.co.uk', self: true, organizer: true },
    { email: 'Jo@Example.com', responseStatus: 'accepted' },
  ],
};

describe('readBookingEvent', () => {
  it('reads a booking with its guest emails, lower-cased', () => {
    const r = readBookingEvent(booking);
    expect(r).toEqual({
      kind: 'active',
      eventId: 'evt1',
      start: new Date('2026-12-03T10:30:00Z'),
      guestEmails: ['jo@example.com'],
    });
  });

  it('never counts Ant (self or organiser) as a guest', () => {
    expect(
      readBookingEvent({
        ...booking,
        attendees: [{ email: 'ant@wearekept.co.uk', self: true }],
      })
    ).toBeNull();
  });

  it('ignores events with no guests (our own viewing entries)', () => {
    expect(readBookingEvent({ ...booking, attendees: undefined })).toBeNull();
  });

  it('ignores all-day events', () => {
    expect(
      readBookingEvent({ ...booking, start: { date: '2026-12-03' } })
    ).toBeNull();
  });

  it('reads a cancelled event by id alone', () => {
    expect(readBookingEvent({ id: 'evt1', status: 'cancelled' })).toEqual({
      kind: 'cancelled',
      eventId: 'evt1',
    });
  });

  it('reads every guest declining as a cancellation', () => {
    expect(
      readBookingEvent({
        ...booking,
        attendees: [
          { email: 'ant@wearekept.co.uk', self: true },
          { email: 'jo@example.com', responseStatus: 'declined' },
        ],
      })
    ).toEqual({ kind: 'cancelled', eventId: 'evt1' });
  });

  it('ignores an event with no id', () => {
    expect(readBookingEvent({ ...booking, id: undefined })).toBeNull();
  });
});

describe('matchBookingToQuote', () => {
  const q1 = { id: 'q1' };
  const q2 = { id: 'q2' };

  it('files a booking when exactly one enquiry has the email', () => {
    const map = new Map([['jo@example.com', [q1]]]);
    expect(matchBookingToQuote(['jo@example.com'], map)).toEqual({
      kind: 'one',
      quote: q1,
    });
  });

  it('never guesses between two enquiries', () => {
    const map = new Map([['jo@example.com', [q1, q2]]]);
    expect(matchBookingToQuote(['jo@example.com'], map).kind).toBe('several');
  });

  it('counts the same enquiry once across two guest emails', () => {
    const map = new Map([
      ['jo@example.com', [q1]],
      ['jo2@example.com', [q1]],
    ]);
    expect(
      matchBookingToQuote(['jo@example.com', 'jo2@example.com'], map).kind
    ).toBe('one');
  });

  it('is none when no enquiry has the email', () => {
    expect(matchBookingToQuote(['x@example.com'], new Map()).kind).toBe('none');
  });
});
