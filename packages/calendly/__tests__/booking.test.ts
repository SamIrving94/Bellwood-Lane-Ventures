import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  bookingLinkFor,
  findBookedCall,
  formatUkTime,
  normaliseCalendarEmail,
  normaliseBookingUrl,
  normaliseHostName,
  parseBookingSettings,
} from '../booking';
import { verifyWebhookSignature } from '../index';

describe('normaliseBookingUrl', () => {
  it('accepts an https booking page', () => {
    expect(normaliseBookingUrl('  https://calendly.com/ant/call  ')).toBe(
      'https://calendly.com/ant/call'
    );
    expect(normaliseBookingUrl('https://calendar.app.google/abc123')).toBe(
      'https://calendar.app.google/abc123'
    );
  });

  it('refuses anything that is not a real https link', () => {
    expect(normaliseBookingUrl('')).toBeNull();
    expect(normaliseBookingUrl('calendly.com/ant')).toBeNull();
    expect(normaliseBookingUrl('http://calendly.com/ant')).toBeNull();
    expect(normaliseBookingUrl('javascript:alert(1)')).toBeNull();
    expect(normaliseBookingUrl('https://localhost/x')).toBeNull();
  });
});

describe('normaliseHostName', () => {
  it('trims, collapses spaces and caps the length', () => {
    expect(normaliseHostName('  Ant  ')).toBe('Ant');
    expect(normaliseHostName('Ant   Smith')).toBe('Ant Smith');
    expect(normaliseHostName('')).toBeNull();
    expect(normaliseHostName(null)).toBeNull();
    expect(normaliseHostName('x'.repeat(100))).toHaveLength(40);
  });
});

describe('parseBookingSettings', () => {
  it('reads a saved value', () => {
    expect(
      parseBookingSettings({
        url: 'https://calendly.com/ant/call',
        hostName: 'Ant',
        showToSellers: true,
      })
    ).toEqual({
      url: 'https://calendly.com/ant/call',
      hostName: 'Ant',
      showToSellers: true,
      calendarEmail: null,
    });
  });

  it('keeps sellers off unless switched on explicitly', () => {
    expect(
      parseBookingSettings({ url: 'https://calendly.com/ant/call' })
        ?.showToSellers
    ).toBe(false);
    expect(
      parseBookingSettings({
        url: 'https://calendly.com/ant/call',
        showToSellers: 'yes',
      })?.showToSellers
    ).toBe(false);
  });

  it('reads anything malformed as not set', () => {
    expect(parseBookingSettings(null)).toBeNull();
    expect(parseBookingSettings('https://calendly.com/ant')).toBeNull();
    expect(parseBookingSettings({ url: 'not a url' })).toBeNull();
  });
});

describe('bookingLinkFor', () => {
  it('tags the link with our id so the webhook can match it', () => {
    const url = new URL(
      bookingLinkFor('https://calendly.com/ant/call', { refId: 'q_123' })
    );
    expect(url.searchParams.get('utm_source')).toBe('bellwood');
    expect(url.searchParams.get('utm_content')).toBe('q_123');
  });

  it('fills in name and email on Calendly', () => {
    const url = new URL(
      bookingLinkFor('https://calendly.com/ant/call', {
        refId: 'q_123',
        name: ' Jo Bloggs ',
        email: 'jo@example.com',
      })
    );
    expect(url.searchParams.get('name')).toBe('Jo Bloggs');
    expect(url.searchParams.get('email')).toBe('jo@example.com');
  });

  it('does not send name or email to other booking pages', () => {
    const url = new URL(
      bookingLinkFor('https://calendar.app.google/abc123', {
        refId: 'q_123',
        name: 'Jo Bloggs',
        email: 'jo@example.com',
      })
    );
    expect(url.searchParams.get('name')).toBeNull();
    expect(url.searchParams.get('email')).toBeNull();
    expect(url.searchParams.get('utm_content')).toBe('q_123');
  });

  it('keeps parameters already on the link', () => {
    const url = new URL(
      bookingLinkFor('https://calendly.com/ant/call?month=2026-12', {
        refId: 'q_1',
      })
    );
    expect(url.searchParams.get('month')).toBe('2026-12');
  });
});

describe('verifyWebhookSignature', () => {
  const secret = 'whsec_test';
  const body = '{"event":"invitee.created"}';
  const sign = (t: string, payload: string) =>
    createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex');

  it('accepts a correctly signed payload', () => {
    const sig = `t=1700000000,v1=${sign('1700000000', body)}`;
    expect(verifyWebhookSignature(body, sig, secret)).toBe(true);
  });

  it('refuses a tampered or unsigned payload', () => {
    const sig = `t=1700000000,v1=${sign('1700000000', body)}`;
    expect(verifyWebhookSignature(`${body} `, sig, secret)).toBe(false);
    expect(verifyWebhookSignature(body, null, secret)).toBe(false);
    expect(verifyWebhookSignature(body, 'garbage', secret)).toBe(false);
  });
});

describe('findBookedCall', () => {
  const note = (booking?: string, title = 'x') => ({
    title,
    metadata: booking ? { booking } : {},
  });

  it('finds a booked call', () => {
    expect(findBookedCall([note(), note('booked', 'Call booked')])?.title).toBe(
      'Call booked'
    );
  });

  it('reads a later cancellation as not booked (newest first)', () => {
    expect(findBookedCall([note('cancelled'), note('booked')])).toBeNull();
  });

  it('reads a rebooking after a cancellation as booked', () => {
    expect(
      findBookedCall([
        note('booked', 'again'),
        note('cancelled'),
        note('booked'),
      ])?.title
    ).toBe('again');
  });

  it('is null with no booking updates', () => {
    expect(findBookedCall([note(), { title: 'y', metadata: null }])).toBeNull();
  });
});

describe('normaliseCalendarEmail', () => {
  it('accepts and lower-cases an email', () => {
    expect(normaliseCalendarEmail('  Ant@WeAreKept.co.uk ')).toBe(
      'ant@wearekept.co.uk'
    );
  });
  it('refuses anything else', () => {
    expect(normaliseCalendarEmail('ant')).toBeNull();
    expect(normaliseCalendarEmail('')).toBeNull();
    expect(normaliseCalendarEmail(null)).toBeNull();
  });
  it('is read back from the saved setting', () => {
    expect(
      parseBookingSettings({
        url: 'https://calendar.app.google/abc',
        calendarEmail: 'Ant@Example.com',
      })?.calendarEmail
    ).toBe('ant@example.com');
  });
});

describe('formatUkTime', () => {
  it('shows UK time in winter and summer', () => {
    expect(formatUkTime(new Date('2026-12-03T10:30:00Z'))).toBe(
      'Thu 3 Dec, 10:30'
    );
    // BST: 09:30 UTC is 10:30 in London.
    expect(formatUkTime(new Date('2026-06-04T09:30:00Z'))).toBe(
      'Thu 4 Jun, 10:30'
    );
  });
});
