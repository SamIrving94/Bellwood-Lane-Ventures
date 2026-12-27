import { describe, expect, it } from 'vitest';
import { backOnFrom } from '../away';
import {
  type BookingHours,
  DEFAULT_HOURS,
  callTimeWords,
  freeTimes,
  hoursProblem,
  parseBookingHours,
  timesToOffer,
} from '../slots';

const hours = (over: Partial<BookingHours> = {}): BookingHours => ({
  ...DEFAULT_HOURS,
  on: true,
  ...over,
});
const free = (
  now: string,
  over: {
    hours?: BookingHours;
    busy?: [string, string][];
    backOn?: string;
  } = {}
) =>
  freeTimes(
    {
      hours: over.hours ?? hours(),
      busy: (over.busy ?? []).map(([from, to]) => ({
        from: new Date(from),
        to: new Date(to),
      })),
      backOn: over.backOn ?? null,
    },
    new Date(now)
  );
const words = (times: Date[]) => times.map(callTimeWords);

describe('the times a seller can pick', () => {
  it('is nothing until a person switches it on', () => {
    expect(free('2027-01-05T08:00:00Z', { hours: DEFAULT_HOURS })).toEqual([]);
  });

  it('starts an hour from now and ends half an hour before we stop', () => {
    const today = words(free('2027-01-05T14:10:00Z')).filter((w) =>
      w.startsWith('Tue 5 Jan')
    );
    expect(today).toEqual([
      'Tue 5 Jan, 3:30pm',
      'Tue 5 Jan, 4pm',
      'Tue 5 Jan, 4:30pm',
    ]);
  });

  it('leaves out weekends, bank holidays and days we are away', () => {
    // Christmas 2026: we are back on Mon 4 Jan 2027.
    const away = words(free('2026-12-27T08:00:00Z', { backOn: '2027-01-04' }));
    expect(away[0]).toBe('Mon 4 Jan, 10am');
    const easter = words(free('2027-03-24T18:00:00Z'));
    expect(easter.some((w) => /Fri 26 Mar|Mon 29 Mar|Sat|Sun/.test(w))).toBe(
      false
    );
    expect(easter[0]).toBe('Thu 25 Mar, 10am');
  });

  it('is never for a time that is taken, or half taken', () => {
    const day = words(
      free('2027-01-05T00:00:00Z', {
        busy: [['2027-01-05T10:45:00Z', '2027-01-05T11:15:00Z']],
      })
    ).slice(0, 3);
    expect(day).toEqual([
      'Tue 5 Jan, 10am',
      'Tue 5 Jan, 11:30am',
      'Tue 5 Jan, 12pm',
    ]);
  });

  it('is the same clock time either side of the clocks changing', () => {
    const all = free('2027-03-25T18:00:00Z', {
      hours: hours({ days: DEFAULT_HOURS.days }),
    });
    // Clocks go forward on Sun 28 March 2027: 10am is 09:00 UTC after it.
    const tue = all.find((t) => callTimeWords(t) === 'Tue 30 Mar, 10am');
    expect(tue?.toISOString()).toBe('2027-03-30T09:00:00.000Z');
  });
});

describe('the three in a text', () => {
  it('are spread out, soonest first', () => {
    expect(words(timesToOffer(free('2027-01-05T07:00:00Z')))).toEqual([
      'Tue 5 Jan, 10am',
      'Tue 5 Jan, 12pm',
      'Wed 6 Jan, 10am',
    ]);
  });
  it('are fewer when there are fewer', () => {
    expect(timesToOffer([])).toEqual([]);
  });
});

describe('the hours as they are stored', () => {
  it('reads nothing, or nonsense, as switched off', () => {
    expect(parseBookingHours(null).on).toBe(false);
    expect(parseBookingHours({ on: true }).on).toBe(false);
  });
  it('drops a day that does not read right', () => {
    const h = parseBookingHours({
      on: true,
      hostName: ' Ant ',
      days: [
        { from: '17:00', to: '10:00' },
        { from: '09:00', to: '12:00' },
      ],
    });
    expect(h.days[0]).toBeNull();
    expect(h.days[1]).toEqual({ from: '09:00', to: '12:00' });
    expect(h.hostName).toBe('Ant');
  });
  it('says what is wrong in words', () => {
    const days = [...DEFAULT_HOURS.days];
    days[2] = { from: '15:00', to: '15:00' };
    expect(hoursProblem(hours({ days }))).toBe(
      'Wednesday has to end after it starts.'
    );
    expect(hoursProblem(hours({ days: days.map(() => null) }))).toBe(
      'Pick at least one day.'
    );
    expect(hoursProblem(hours())).toBeNull();
  });
});

describe('the day we are back', () => {
  it('follows the switch in Messages, which starts on', () => {
    expect(backOnFrom(null)).toBe('2027-01-04');
    expect(backOnFrom({ holidayOn: false })).toBeNull();
    expect(backOnFrom({ holidayBackOn: '2027-08-02' })).toBe('2027-08-02');
  });
});
