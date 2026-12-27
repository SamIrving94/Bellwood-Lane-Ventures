/**
 * "We are away" (Settings → Messages), read from the seller-text settings.
 * It lives here, below both of them, because the texts (@repo/sms) and the
 * times a seller can book must agree on the day we are back. Pure.
 */

export const SMS_SETTINGS_KEY = 'sms.settings';

export const DEFAULT_HOLIDAY_BACK_ON = '2027-01-04';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day as YYYY-MM-DD (30 February is not one). */
export function isRealDay(day: unknown): day is string {
  if (typeof day !== 'string' || !DAY.test(day)) {
    return false;
  }
  const t = Date.parse(`${day}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(day);
}

/**
 * The first day back, from the stored settings, or null when the switch is
 * off. Nothing stored means the switch is on, as in DEFAULT_SMS_SETTINGS. A
 * day that has passed keeps nobody away, so it needs no check here.
 */
export function backOnFrom(value: unknown): string | null {
  const v = (value ?? {}) as { holidayOn?: unknown; holidayBackOn?: unknown };
  if (v.holidayOn === false) {
    return null;
  }
  return isRealDay(v.holidayBackOn) ? v.holidayBackOn : DEFAULT_HOLIDAY_BACK_ON;
}
