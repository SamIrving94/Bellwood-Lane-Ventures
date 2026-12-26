import {
  ukAt,
  ukClock,
  ukDateTime,
  ukFuture,
  ukHour,
  ukWeekday,
} from './uk-time';

/**
 * The buttons under "When do you talk next?". Real dates, worked out from
 * now, so one tap books it and nobody has to read a calendar.
 */

export type StepChoice = { label: string; when: string; at: Date };

const DAY_NAMES = new Set([
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
]);

const isWeekday = (d: Date) => DAY_NAMES.has(ukWeekday(d));

/** So many days on, or the Monday after when that is a weekend. */
function weekdayIn(now: Date, from: number): Date {
  let days = from;
  while (!isWeekday(ukAt(now, days, 10))) {
    days += 1;
  }
  return ukAt(now, days, 10);
}

export function nextStepChoices(now: Date = new Date()): StepChoice[] {
  const choice = (label: string, at: Date, when: string): StepChoice => ({
    label,
    when,
    at,
  });
  const dated = (label: string, at: Date) =>
    choice(label, at, ukFuture(at, now));
  const out: StepChoice[] = [];
  // Four o'clock is only "later" while there is time to do something first.
  if (ukHour(now) < 15) {
    const later = ukAt(now, 0, 16);
    out.push(choice('Later today', later, ukClock(later)));
  }
  const tomorrow = ukAt(now, 1, 10);
  out.push(choice('Tomorrow', tomorrow, ukClock(tomorrow)));
  // The next weekday after tomorrow, by its name.
  for (let days = 2; days < 7; days++) {
    const at = ukAt(now, days, 10);
    if (isWeekday(at)) {
      out.push(choice(ukWeekday(at), at, ukDateTime(at, now)));
      break;
    }
  }
  out.push(dated('In a week', weekdayIn(now, 7)));
  out.push(dated('In a month', weekdayIn(now, 30)));
  return out;
}
