import { describe, expect, it } from 'vitest';
import {
  alertFor,
  deviceLabel,
  dueAlert,
  outwardCode,
  readOffKinds,
  unknownTextAlert,
} from '../message';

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
    }
  });

  it('opens a message where it can be answered, and the rest on the card', () => {
    const url = (kind: Parameters<typeof alertFor>[0]) =>
      alertFor(kind, deal).url;
    expect(url('seller_text')).toBe('/inbox/seller/d1');
    expect(url('seller_email')).toBe('/inbox/seller/d1');
    expect(url('new_lead')).toBe('/deals/d1');
    expect(url('call_booked')).toBe('/deals/d1');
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

describe('unknownTextAlert', () => {
  it('opens "Whose is this?" and does not put the number on a lock screen', () => {
    const a = unknownTextAlert('t1');
    expect(a.url).toBe('/inbox/number/t1');
    expect(`${a.title} ${a.body}`).not.toMatch(/\d/);
    // One alert per number: ten texts are not ten alerts.
    expect(a.tag).toBe('text-t1');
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

describe('a call that is due', () => {
  const deal = { id: 'd1', sellerName: 'Margaret Smith', postcode: 'SE9 1AB' };
  it('says what, when and who, and no more', () => {
    const soon = { what: 'Call', clock: '2pm', when: 'soon' } as const;
    expect(dueAlert(deal, soon)).toMatchObject({
      title: 'Call at 2pm',
      body: 'Margaret, SE9',
      url: '/deals/d1',
    });
    expect(dueAlert(deal, { ...soon, unconfirmed: true }).body).toBe(
      'Margaret, SE9 · not confirmed yet'
    );
    expect(dueAlert(deal, { ...soon, when: 'after' }).title).toBe(
      'Did you ring at 2pm?'
    );
  });
});
