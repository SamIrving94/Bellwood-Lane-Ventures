import { isBankHoliday } from './bank-holidays';

/**
 * The times a seller can book a call, from the hours set in Settings →
 * Booking a call. Pure, and tested (__tests__/slots.test.ts).
 *
 * No calendar is needed (Sam, 27 Dec 2026). A time is free when it is inside
 * the hours, far enough off, on a day we work, and nothing else in the app is
 * booked for it: another call, a call one of us agreed, or a viewing.
 */

export const BOOKING_HOURS_KEY = 'booking.hours';

/** From and to, as "10:00". */
export type Span = { from: string; to: string };

export type BookingHours = {
  /** Off by default: sellers see nothing until a person turns it on. */
  on: boolean;
  /** Who rings, as sellers see it. */
  hostName: string;
  /** Monday first. Null: no calls that day. */
  days: (Span | null)[];
};

export const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

const USUAL: Span = { from: '10:00', to: '17:00' };

export const DEFAULT_HOURS: BookingHours = {
  on: false,
  hostName: 'Ant',
  days: DAY_NAMES.map((_, i) => (i < 5 ? USUAL : null)),
};

/** A call has half an hour to itself, and starts on the hour or half past. */
export const CALL_MINUTES = 30;
/** Nobody can book a call that starts in less time than this. */
const NOTICE_MS = 60 * 60 * 1000;
/** How many days ahead can be booked. */
const DAYS_AHEAD = 14;
/** Nobody wants a call before 7am or after 10pm. */
const EARLIEST = 7 * 60;
const LATEST = 22 * 60;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const CLOCK = /^([01]\d|2[0-3]):(00|30)$/;

const minutes = (clock: string): number => {
  const [h, m] = clock.split(':').map(Number);
  return h * 60 + m;
};

const clockOf = (min: number): string =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Every time the boxes on the settings page can hold. */
export const CLOCKS: string[] = Array.from(
  { length: (LATEST - EARLIEST) / CALL_MINUTES + 1 },
  (_, i) => clockOf(EARLIEST + i * CALL_MINUTES)
);

const isSpan = (v: unknown): v is Span => {
  const { from, to } = (v ?? {}) as Partial<Record<keyof Span, unknown>>;
  return (
    typeof from === 'string' &&
    typeof to === 'string' &&
    CLOCK.test(from) &&
    CLOCK.test(to) &&
    minutes(from) >= EARLIEST &&
    minutes(to) <= LATEST &&
    minutes(from) < minutes(to)
  );
};

/** What is wrong with the hours, in words, or null. */
export function hoursProblem(hours: BookingHours): string | null {
  const bad = hours.days.findIndex((d) => d !== null && !isSpan(d));
  if (hours.days.length !== DAY_NAMES.length || bad >= 0) {
    return `${DAY_NAMES[Math.max(bad, 0)]} has to end after it starts.`;
  }
  if (hours.on && !hours.days.some(Boolean)) {
    return 'Pick at least one day.';
  }
  if (!hours.hostName.trim()) {
    return 'Say who rings them.';
  }
  return null;
}

/** The stored hours. A day that does not read right has no calls on it. */
export function parseBookingHours(value: unknown): BookingHours {
  const v = (value ?? {}) as Partial<Record<keyof BookingHours, unknown>>;
  if (!Array.isArray(v.days)) {
    return DEFAULT_HOURS;
  }
  const { days } = v;
  return {
    on: v.on === true,
    hostName:
      typeof v.hostName === 'string' && v.hostName.trim()
        ? v.hostName.trim().slice(0, 40)
        : DEFAULT_HOURS.hostName,
    days: DAY_NAMES.map((_, i) => (isSpan(days[i]) ? days[i] : null)),
  };
}

/** The UK day, "2027-01-04", and the minutes since midnight there. */
export function ukParts(at: Date): { day: string; minute: number } {
  const text = at.toLocaleString('sv-SE', { timeZone: 'Europe/London' });
  return { day: text.slice(0, 10), minute: minutes(text.slice(11, 16)) };
}

/** A UK clock time on a UK day, whatever the season. */
function ukInstant(day: string, minute: number): Date {
  const guess = Date.parse(`${day}T${clockOf(minute)}:00Z`);
  const there = ukParts(new Date(guess));
  const ahead =
    (Date.parse(`${there.day}T${clockOf(there.minute)}:00Z`) - guess) /
    MINUTE_MS;
  return new Date(guess - ahead * MINUTE_MS);
}

/** Time that is already promised to somebody. */
export type Busy = { from: Date; to: Date };

export type Diary = {
  hours: BookingHours;
  busy: Busy[];
  /** Nobody can book before this day: "2027-01-04", or null. */
  backOn: string | null;
};

const clashes = (start: number, busy: Busy[]): boolean =>
  busy.some(
    (b) =>
      start < b.to.getTime() &&
      start + CALL_MINUTES * MINUTE_MS > b.from.getTime()
  );

/** Every time a seller can book, soonest first. */
export function freeTimes(
  { hours, busy, backOn }: Diary,
  now: Date = new Date()
): Date[] {
  if (!hours.on) {
    return [];
  }
  const today = ukParts(now).day;
  const start = Date.parse(backOn && backOn > today ? backOn : today);
  const out: Date[] = [];
  for (let i = 0; i <= DAYS_AHEAD; i++) {
    const date = new Date(start + i * DAY_MS);
    const day = date.toISOString().slice(0, 10);
    const span = hours.days[(date.getUTCDay() + 6) % 7];
    if (!span || isBankHoliday(day)) {
      continue;
    }
    const last = minutes(span.to) - CALL_MINUTES;
    for (let m = minutes(span.from); m <= last; m += CALL_MINUTES) {
      const at = ukInstant(day, m);
      if (
        at.getTime() >= now.getTime() + NOTICE_MS &&
        !clashes(at.getTime(), busy)
      ) {
        out.push(at);
      }
    }
  }
  return out;
}

const NOON = 12 * 60;
const EVENING = 17 * 60;

const partOfDay = (at: Date): string => {
  const { day, minute } = ukParts(at);
  if (minute < NOON) {
    return `${day} morning`;
  }
  return `${day} ${minute < EVENING ? 'afternoon' : 'evening'}`;
};

const OFFERED = 3;

/** Three to put in a text: the first free one in each part of the day. */
export function timesToOffer(free: Date[]): Date[] {
  const parts = new Set<string>();
  const out: Date[] = [];
  for (const at of free) {
    const part = partOfDay(at);
    if (out.length < OFFERED && !parts.has(part)) {
      parts.add(part);
      out.push(at);
    }
  }
  return out;
}

/** "2pm", "10:30am": as people say it. */
export function clockWords(at: Date): string {
  const { minute } = ukParts(at);
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

/** "Tue 5 Jan". */
export const dayWords = (at: Date): string =>
  at
    .toLocaleDateString('en-GB', {
      timeZone: 'Europe/London',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })
    .replace(',', '');

/** "Tue 5 Jan, 2pm". */
export const callTimeWords = (at: Date): string =>
  `${dayWords(at)}, ${clockWords(at)}`;
