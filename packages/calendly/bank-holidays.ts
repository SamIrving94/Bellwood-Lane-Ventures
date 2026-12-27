/**
 * The bank holidays in England. Worked out, not looked up, so no list can go
 * out of date. Pure. The dashboard's own days off (apps/app/lib/days-off.ts,
 * where the tests are) and the times a seller can book both read it.
 */

const DAY = 24 * 60 * 60 * 1000;
const MONDAY = 1;

/** Days as text, "2026-12-28", so no time zone can move one. */
const text = (d: Date): string => d.toISOString().slice(0, 10);
const date = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, day));
const plus = (d: Date, days: number): Date =>
  new Date(d.getTime() + days * DAY);
export const isWeekend = (d: Date): boolean => [0, 6].includes(d.getUTCDay());

const firstMonday = (year: number, month: number): Date => {
  const first = date(year, month, 1);
  return plus(first, (MONDAY - first.getUTCDay() + 7) % 7);
};
const lastMonday = (year: number, month: number): Date => {
  const last = date(year, month + 1, 0);
  return plus(last, -((last.getUTCDay() - MONDAY + 7) % 7));
};

/** Easter Sunday, by the usual sum (Meeus, Jones and Butcher). */
function easter(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const k = Math.floor(c / 4);
  const l = (32 + 2 * (b % 4) + 2 * k - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 19 * l) / 433);
  const month = Math.floor((h + l - 7 * m + 90) / 25);
  return date(year, month, (h + l - 7 * m + 33 * month + 19) % 32);
}

/** The bank holidays of one year in England, with the days given instead. */
function bankHolidays(year: number): Set<string> {
  const off = new Set(
    [
      plus(easter(year), -2),
      plus(easter(year), 1),
      firstMonday(year, 5),
      lastMonday(year, 5),
      lastMonday(year, 8),
    ].map(text)
  );
  // These three fall on any day. At a weekend, the next free weekday is given.
  for (const fixed of [
    date(year, 1, 1),
    date(year, 12, 25),
    date(year, 12, 26),
  ]) {
    let given = fixed;
    while (isWeekend(given) || off.has(text(given))) {
      given = plus(given, 1);
    }
    off.add(text(given));
  }
  return off;
}

const years = new Map<string, Set<string>>();

/** Is this day ("2027-01-01") a bank holiday in England? */
export function isBankHoliday(day: string): boolean {
  const year = day.slice(0, 4);
  let off = years.get(year);
  if (!off) {
    off = bankHolidays(Number(year));
    years.set(year, off);
  }
  return off.has(day);
}
