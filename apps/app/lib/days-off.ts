import { isBankHoliday, isWeekend } from '@repo/calendly/bank-holidays';
import { ukAt, ukDay, ukMonthsAt } from './uk-time';

/**
 * The days nobody is at work: weekends, bank holidays in England, and every
 * day while "We are away" is on (Settings → Messages). A step the app books
 * by itself never lands on one. A person can still pick any day they like.
 * Worked out, not looked up, so no list can go out of date. Pure and tested
 * (__tests__/days-off.test.ts).
 */

/** The day we are back, or were, "2027-01-04". Null: never away. */
export type BackOn = string | null;

export function isDayOff(at: Date, backOn: BackOn = null): boolean {
  const day = ukDay(at);
  return (
    isWeekend(new Date(day)) ||
    isBankHoliday(day) ||
    (backOn !== null && day < backOn)
  );
}

/** So many days on, or the first working day after that. */
export function workdayFrom(
  now: Date,
  days: number,
  hour: number,
  backOn: BackOn = null
): Date {
  let on = days;
  while (isDayOff(ukAt(now, on, 12), backOn)) {
    on += 1;
  }
  return ukAt(now, on, hour);
}

/** So many working days on. */
export function workdaysOn(
  now: Date,
  workdays: number,
  hour: number,
  backOn: BackOn = null
): Date {
  let on = 0;
  for (let left = workdays; left > 0; left--) {
    do {
      on += 1;
    } while (isDayOff(ukAt(now, on, 12), backOn));
  }
  return ukAt(now, on, hour);
}

const TEN = 10;

/** "Not now": the same day some months on, or the next day we are at work. */
export const askAgainOn = (now: Date, months: number): Date =>
  workdayFrom(ukMonthsAt(now, months, TEN), 0, TEN);
