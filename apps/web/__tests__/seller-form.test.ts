import { HOLIDAY_BACK_ON, replyPromise } from '@/lib/holiday';
import {
  NO_ANSWERS,
  likelyEmail,
  problemsIn,
  readPostcode,
  splitPostcode,
  stepsFor,
  toEnquiry,
} from '@/lib/seller-form';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const contact = (over: Partial<typeof NO_ANSWERS> = {}) =>
  problemsIn('contact', {
    ...NO_ANSWERS,
    name: 'Ann Lee',
    phone: '07700 900123',
    email: 'ann@example.com',
    ...over,
  });

describe('the order of the questions', () => {
  it('asks for contact details first, on every page', () => {
    expect(stepsFor(true, 0)).toEqual([
      'contact',
      'address',
      'property',
      'condition',
      'reason',
    ]);
    expect(stepsFor(false, 3).at(0)).toBe('contact');
    expect(stepsFor(false, 3).at(-1)).toBe('extra');
    expect(stepsFor(false, 0)).not.toContain('reason');
  });
});

describe('contact details', () => {
  it('needs all three', () => {
    expect(Object.keys(problemsIn('contact', NO_ANSWERS))).toEqual([
      'name',
      'phone',
      'email',
    ]);
    expect(contact()).toEqual({});
  });

  it('takes numbers however they are typed', () => {
    for (const phone of [
      '+44 (0)7700 900123',
      '0044 7700900123',
      '01634-900 123',
    ]) {
      expect(contact({ phone }).phone).toBeUndefined();
    }
    expect(contact({ phone: '12345' }).phone).toContain('too short');
    expect(contact({ phone: '1'.repeat(20) }).phone).toContain('too long');
  });

  it('forgives a space round the email', () => {
    expect(contact({ email: ' ann@example.com ' })).toEqual({});
  });

  // The form was looser than the server, so a seller could press Send for
  // ever. Whatever this form lets through, the server's own rule must too.
  it('is never looser about an email than the server', () => {
    const server = z.string().email();
    for (const email of [
      'ann@example.com',
      "o'hara+home@mail.example.co.uk",
      'ann@example..com',
      'ann..lee@example.com',
      'ann@example',
      'ann.@example.com',
      '.ann@example.com',
      'ann@-example.com',
      'ann example@example.com',
      'ann@exa_mple.com',
      'ann@example.c',
      'änn@example.com',
    ]) {
      if (!contact({ email }).email) {
        expect(server.safeParse(email).success, email).toBe(true);
      }
    }
    expect(contact({ email: 'ann@example..com' }).email).toBeTruthy();
  });
});

describe('the address', () => {
  it('reads a postcode however it is typed', () => {
    expect(readPostcode('me72qt')).toEqual({ full: 'ME7 2QT', outward: 'ME7' });
    expect(readPostcode(' SW1A  1aa.')?.full).toBe('SW1A 1AA');
    expect(readPostcode('ME7')).toBeNull();
    expect(readPostcode('')).toBeNull();
  });

  it('moves a postcode typed on the end of the address', () => {
    expect(splitPostcode('14 Orchard Road, me7 2qt', '')).toEqual({
      line1: '14 Orchard Road',
      postcode: 'ME7 2QT',
    });
    expect(splitPostcode('14 Orchard Road, ME7 2QT', 'CT1 2AB')).toEqual({
      line1: '14 Orchard Road, ME7 2QT',
      postcode: 'CT1 2AB',
    });
  });

  it('will not take a postcode with no house', () => {
    const p = problemsIn('address', { ...NO_ANSWERS, line1: 'ME7 2QT' });
    expect(p.line1).toBeTruthy();
    expect(p.postcode).toBeUndefined();
  });

  it('sends the address the way every earlier enquiry has it', () => {
    const e = toEnquiry({
      ...NO_ANSWERS,
      line1: '14 Orchard Road',
      postcode: 'me72qt',
      bedrooms: '3',
      timeline: '0',
    });
    expect(e.address).toBe('14 Orchard Road, ME7 2QT');
    expect(e.postcode).toBe('ME7 2QT');
    expect(e.bedrooms).toBe(3);
    // "No fixed timeline" is no answer, not "in 0 days".
    expect(e.urgencyDays).toBeUndefined();
  });
});

describe('how soon we say we answer', () => {
  it('never promises 24 hours while we are away', () => {
    const back = Date.parse(`${HOLIDAY_BACK_ON}T00:00:00Z`);
    expect(replyPromise(back - 1)).toContain('Monday 4 January');
    expect(replyPromise(back)).toBe('within 24 hours, Monday to Friday');
  });
});

describe('a slip in the email address', () => {
  it('offers what was probably meant', () => {
    expect(likelyEmail('jean@gmial.com')).toBe('jean@gmail.com');
    expect(likelyEmail(' Jean@Hotmail.con ')).toBe('Jean@hotmail.com');
  });
  it('says nothing about an address that is fine', () => {
    for (const ok of ['a@gmail.com', 'a@hotmail.co.uk', 'a@kept.test', 'a']) {
      expect(likelyEmail(ok)).toBeNull();
    }
  });
});
