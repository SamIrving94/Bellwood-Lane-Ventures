import { describe, expect, it } from 'vitest';
import {
  alertFor,
  deviceLabel,
  firstName,
  outwardCode,
  readOffKinds,
} from '../message';

describe('firstName', () => {
  it('keeps the first name only', () => {
    expect(firstName('Margaret Smith')).toBe('Margaret');
    expect(firstName('mrs jane doe')).toBe('Jane');
    expect(firstName('Dr. A. Patel')).toBe('Patel');
  });
  it('shows nothing for an email or a number', () => {
    expect(firstName('jane@example.com')).toBeNull();
    expect(firstName('07700 900123')).toBeNull();
    expect(firstName(null)).toBeNull();
  });
});

describe('outwardCode', () => {
  it('keeps the first half of a postcode', () => {
    expect(outwardCode('SE9 1AB')).toBe('SE9');
    expect(outwardCode('sw1a1aa')).toBe('SW1A');
    expect(outwardCode('M14')).toBe('M14');
  });
  it('drops anything that is not a postcode', () => {
    expect(outwardCode('Address not given yet')).toBeNull();
    expect(outwardCode('')).toBeNull();
  });
});

describe('alertFor', () => {
  const deal = { id: 'd1', sellerName: 'Margaret Smith', postcode: 'SE9 1AB' };

  it('never carries contact details, the full postcode or the surname', () => {
    for (const kind of [
      'new_lead',
      'seller_email',
      'seller_text',
      'call_booked',
    ] as const) {
      const a = alertFor(kind, deal, { via: 'Meta form' });
      const text = `${a.title} ${a.body}`;
      expect(text).not.toContain('Smith');
      expect(text).not.toContain('1AB');
      expect(a.url).toBe('/deals/d1');
    }
  });

  it('says where a new lead came from', () => {
    expect(alertFor('new_lead', deal, { via: 'website form' }).body).toBe(
      'Margaret, SE9 · website form'
    );
  });

  it('falls back to "a seller" with no name or postcode', () => {
    const a = alertFor('seller_email', {
      id: 'd2',
      sellerName: null,
      postcode: null,
    });
    expect(a.body).toBe('About a seller');
  });

  it('gives each card and kind its own tag, so repeats replace each other', () => {
    expect(alertFor('seller_email', deal).tag).toBe('email-d1');
    expect(alertFor('new_lead', deal).tag).toBe('lead-d1');
  });
});

describe('deviceLabel', () => {
  it('names the phone', () => {
    expect(
      deviceLabel(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
      )
    ).toBe('iPhone');
    expect(
      deviceLabel(
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'
      )
    ).toBe('Android, Chrome');
  });
});

describe('readOffKinds', () => {
  it('keeps only known kinds', () => {
    expect(readOffKinds({ off: ['new_lead', 'nonsense', 'test', 3] })).toEqual([
      'new_lead',
    ]);
  });
  it('treats anything odd as nothing switched off', () => {
    expect(readOffKinds(null)).toEqual([]);
    expect(readOffKinds({ off: 'new_lead' })).toEqual([]);
  });
});
