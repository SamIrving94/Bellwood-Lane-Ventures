import { describe, expect, it } from 'vitest';
import { isDayOff, workdayFrom, workdaysOn } from '../lib/days-off';
import { ukDay } from '../lib/uk-time';

const at = (day: string) => new Date(`${day}T09:00:00Z`);

/** Bank holidays in England, as they were announced. */
const OFF = [
  // 2025
  '2025-01-01',
  '2025-04-18',
  '2025-04-21',
  '2025-05-05',
  '2025-05-26',
  '2025-08-25',
  '2025-12-25',
  '2025-12-26',
  // 2026: Boxing Day is a Saturday, so Monday is given.
  '2026-01-01',
  '2026-04-03',
  '2026-04-06',
  '2026-05-04',
  '2026-05-25',
  '2026-08-31',
  '2026-12-25',
  '2026-12-28',
  // 2027: Christmas is a Saturday, so Monday and Tuesday are given.
  '2027-01-01',
  '2027-03-26',
  '2027-03-29',
  '2027-05-03',
  '2027-05-31',
  '2027-08-30',
  '2027-12-27',
  '2027-12-28',
  // 2022: a Saturday New Year.
  '2022-01-03',
];

describe('isDayOff', () => {
  it.each(OFF)('%s is a bank holiday', (day) => {
    expect(isDayOff(at(day))).toBe(true);
  });

  it('has weekends off, and not a plain weekday', () => {
    expect(isDayOff(at('2026-12-27'))).toBe(true);
    expect(isDayOff(at('2026-12-24'))).toBe(false);
    expect(isDayOff(at('2026-12-29'))).toBe(false);
    expect(isDayOff(at('2026-04-07'))).toBe(false);
  });

  it('counts eight weekdays off in a year', () => {
    let off = 0;
    for (let d = at('2026-01-01'); ukDay(d) < '2027-01-01'; ) {
      const weekend = [0, 6].includes(d.getUTCDay());
      off += isDayOff(d) && !weekend ? 1 : 0;
      d = new Date(d.getTime() + 24 * 60 * 60 * 1000);
    }
    expect(off).toBe(8);
  });

  it('is every day while we are away, but not the day we are back', () => {
    expect(isDayOff(at('2026-12-30'), '2027-01-04')).toBe(true);
    expect(isDayOff(at('2027-01-04'), '2027-01-04')).toBe(false);
  });
});

describe('workdayFrom', () => {
  it('moves off a weekend and a bank holiday', () => {
    // Saturday 26 December 2026.
    expect(ukDay(workdayFrom(at('2026-12-26'), 1, 10))).toBe('2026-12-29');
    expect(ukDay(workdayFrom(at('2026-12-29'), 1, 10))).toBe('2026-12-30');
  });

  it('waits until we are back', () => {
    const next = workdayFrom(at('2026-12-26'), 1, 10, '2027-01-04');
    expect(next.toISOString()).toBe('2027-01-04T10:00:00.000Z');
  });
});

describe('workdaysOn', () => {
  it('counts only days somebody is at work', () => {
    expect(ukDay(workdaysOn(at('2026-12-23'), 2, 10))).toBe('2026-12-29');
    expect(ukDay(workdaysOn(at('2026-06-01'), 2, 10))).toBe('2026-06-03');
  });
});
