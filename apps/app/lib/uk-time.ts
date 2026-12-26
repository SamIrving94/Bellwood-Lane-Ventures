/**
 * UK clock time, whatever zone the code runs in. Vercel runs in UTC, so a
 * plain `setHours(10)` books 11am in summer. Pure: safe in the browser, and
 * tested (__tests__/uk-time.test.ts).
 */

const TZ = 'Europe/London';
const DAY = 24 * 60 * 60 * 1000;

/** The UK calendar day, as 2026-12-24. Sorts and compares as text. */
export const ukDay = (d: Date): string =>
  d.toLocaleDateString('en-CA', { timeZone: TZ });

export const ukHour = (d: Date): number =>
  Number(
    d.toLocaleString('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false })
  ) % 24;

/**
 * A date-time with no zone (2026-12-22T10:00) read as UK time, GMT or BST.
 * One that names its zone keeps it. Null when it is not a date.
 */
export function readUkTime(local: string): Date | null {
  if (/[zZ]|[+-]\d\d:?\d\d$/.test(local)) {
    const d = new Date(local);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const asUtc = new Date(`${local}Z`);
  if (Number.isNaN(asUtc.getTime())) {
    return null;
  }
  // London's offset at that moment, in minutes (0 or 60).
  const london = new Date(asUtc.toLocaleString('en-US', { timeZone: TZ }));
  const utc = new Date(asUtc.toLocaleString('en-US', { timeZone: 'UTC' }));
  const offset = london.getTime() - utc.getTime();
  return new Date(asUtc.getTime() - offset);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** A UK clock time, `days` after today: `ukAt(now, 1, 10)` is tomorrow 10am. */
export function ukAt(now: Date, days: number, hour: number): Date {
  const [y, m, d] = ukDay(now).split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
  return readUkTime(`${day}T${pad(hour)}:00:00`) as Date;
}

/** The same day some months on, or that month's last day if it is shorter. */
export function ukMonthsAt(now: Date, months: number, hour: number): Date {
  const [y, m, d] = ukDay(now).split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  const target = Date.UTC(y, m - 1 + months, Math.min(d, lastDay));
  return ukAt(now, Math.round((target - Date.UTC(y, m - 1, d)) / DAY), hour);
}

/** The value a `datetime-local` box needs, in UK time. */
export const ukInputValue = (d: Date): string =>
  `${ukDay(d)}T${d.toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })}`;

/** "2pm", "2:15pm": as people say it. */
export const ukClock = (d: Date): string =>
  d
    .toLocaleTimeString('en-GB', {
      timeZone: TZ,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .replace(/:00|\s/g, '')
    .toLowerCase();

const daysApart = (a: Date, b: Date) =>
  Math.round(
    (new Date(ukDay(a)).getTime() - new Date(ukDay(b)).getTime()) / DAY
  );

export const ukWeekday = (d: Date): string =>
  d.toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'long' });

/**
 * The year is said only when the date is most of a year away. "Mon 4 Jan"
 * read at Christmas can only be the next one.
 */
const YEAR_MATTERS_DAYS = 300;

const yearIfNeeded = (d: Date, now: Date) =>
  Math.abs(daysApart(d, now)) > YEAR_MATTERS_DAYS
    ? ({ year: 'numeric' } as const)
    : {};

/** "4 Jan". */
export const shortDay = (d: Date, now: Date = new Date()): string =>
  d.toLocaleDateString('en-GB', {
    timeZone: TZ,
    day: 'numeric',
    month: 'short',
    ...yearIfNeeded(d, now),
  });

/** When something happened, as short as it can be: "9:12am", "Yesterday". */
export function ukPast(d: Date, now: Date = new Date()): string {
  const days = daysApart(now, d);
  if (days <= 0) {
    return ukClock(d);
  }
  if (days === 1) {
    return 'Yesterday';
  }
  return days < 7 ? ukWeekday(d) : shortDay(d, now);
}

/**
 * The same, for the middle of a sentence: "today at 10am", "yesterday", "on
 * Monday", "on 4 Jan".
 */
export function ukOn(d: Date, now: Date = new Date()): string {
  const days = daysApart(now, d);
  if (days <= 0) {
    return `today at ${ukClock(d)}`;
  }
  return days === 1 ? 'yesterday' : `on ${ukPast(d, now)}`;
}

/** The date and the time, for beside the name of the day: "4 Jan, 10am". */
export const ukDateTime = (d: Date, now: Date = new Date()): string =>
  `${shortDay(d, now)}, ${ukClock(d)}`;

/** The day, whenever it is read: "Thu 31 Dec". */
export const ukDate = (d: Date, now: Date = new Date()): string =>
  `${ukWeekday(d).slice(0, 3)} ${shortDay(d, now)}`;

/** The same with the time: "Thu 31 Dec, 10am". */
export const ukWhen = (d: Date, now: Date = new Date()): string =>
  `${ukDate(d, now)}, ${ukClock(d)}`;

/** When something is due: "tomorrow, 10am", "Thu 31 Dec, 10am". */
export function ukFuture(d: Date, now: Date = new Date()): string {
  const days = daysApart(d, now);
  if (days === 0) {
    return `today, ${ukClock(d)}`;
  }
  if (days === 1) {
    return `tomorrow, ${ukClock(d)}`;
  }
  return ukWhen(d, now);
}

/** The same with no clock, for a thing to do some time that day. */
export function ukFutureDay(d: Date, now: Date = new Date()): string {
  const days = daysApart(d, now);
  if (days === 0) {
    return 'today';
  }
  return days === 1 ? 'tomorrow' : ukDate(d, now);
}

/** The heading over everything from today, here and in a conversation. */
export const TODAY = 'Today';

/** The line between two days of a conversation. */
export function ukDayTitle(d: Date, now: Date = new Date()): string {
  const days = daysApart(now, d);
  if (days === 0) {
    return TODAY;
  }
  if (days === 1) {
    return 'Yesterday';
  }
  return d.toLocaleDateString('en-GB', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...yearIfNeeded(d, now),
  });
}

/** "December", or "December 2025" once it is a different year. */
export const ukMonth = (d: Date, now: Date = new Date()): string =>
  d.toLocaleDateString('en-GB', {
    timeZone: TZ,
    month: 'long',
    ...(ukDay(d).slice(0, 4) === ukDay(now).slice(0, 4)
      ? {}
      : ({ year: 'numeric' } as const)),
  });

/** "3 days", for how long someone has waited or how late something is. */
export function howLong(from: Date, now: Date = new Date()): string {
  const mins = Math.max(
    0,
    Math.round((now.getTime() - from.getTime()) / 60_000)
  );
  if (mins < 60) {
    return `${mins} min`;
  }
  const hours = Math.round(mins / 60);
  if (hours < 24) {
    return `${hours} hour${hours === 1 ? '' : 's'}`;
  }
  return howManyDays(from, now);
}

/** The same in whole days, whatever the clock: "1 day" since yesterday. */
export function howManyDays(from: Date, now: Date = new Date()): string {
  const days = Math.max(1, daysApart(now, from));
  return `${days} day${days === 1 ? '' : 's'}`;
}

/** "3 days ago", and "just now" for the last minute. */
export const longAgo = (from: Date, now: Date = new Date()): string =>
  now.getTime() - from.getTime() < 60_000
    ? 'just now'
    : `${howLong(from, now)} ago`;

/** Good morning, by the UK clock. */
export function ukGreeting(now: Date = new Date()): string {
  const hour = ukHour(now);
  if (hour < 5) {
    return 'Working late';
  }
  if (hour < 12) {
    return 'Good morning';
  }
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}
