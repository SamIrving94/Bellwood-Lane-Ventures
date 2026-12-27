/**
 * The Christmas break, in one place (Sam, 18 Dec 2026: "Keys under the mat").
 *
 * The banner on every public page and the line in the seller's "we have your
 * details" email both read from here, so they can never disagree. Both switch
 * themselves off when the break ends: nothing to remember to take down.
 *
 * Why it exists: the site promises a reply within 24 hours, Monday to Friday.
 * Over the break that is not true, and the live site is the promise, so we
 * say so plainly rather than miss it quietly.
 *
 * Dates are UK local. `backOn` is the first working day back; the notice
 * shows until midnight UK time at the start of that day.
 *
 * The seller texts have their own date, set by a founder in Settings →
 * Messages → Holiday text. Change both together.
 */

/** First working day back (UK). */
export const HOLIDAY_BACK_ON = '2027-01-04';

/** Shown in copy: "Monday 4 January". */
export const HOLIDAY_BACK_LABEL = 'Monday 4 January';

/** Midnight UK time on the day we are back. GMT in January, so UTC+0. */
const HOLIDAY_ENDS_AT = Date.parse(`${HOLIDAY_BACK_ON}T00:00:00Z`);

/** True until the break is over. Pass a time to test a given moment. */
export const isHolidayNoticeOn = (now: number = Date.now()): boolean =>
  now < HOLIDAY_ENDS_AT;

/** The banner's words. */
export const HOLIDAY_BANNER = {
  heading: 'Keys under the mat',
  body: `We're keeping an eye on the inbox, but our feet are up until ${HOLIDAY_BACK_LABEL}. Leave a note and we'll be the first to knock in the new year.`,
} as const;

/** The public promise, the rest of the year. */
export const usualPromise = 'within 24 hours, Monday to Friday';

/**
 * How soon we answer, as the form and its thank-you say it. The banner said
 * we were away while the form under it still promised 24 hours (27 Dec 2026),
 * so both now ask here. Call it in the browser, where the clock is today's.
 */
export const replyPromise = (now: number = Date.now()): string =>
  isHolidayNoticeOn(now)
    ? `within 24 hours of getting back on ${HOLIDAY_BACK_LABEL}`
    : usualPromise;

/**
 * Replaces the 24-hour line in the seller's acknowledgement email while the
 * notice is on. Keeps the parts of the promise that still hold (a person
 * reads it, no figure before a viewing, a written offer after it) and moves
 * only the reply time. No "two working days" once a seller has enquired:
 * founder, 27 Dec 2026.
 */
export const HOLIDAY_ACK_DETAIL = `Thank you, and merry Christmas. A person reads every request. We're taking a short break over the holidays, so we'll be in touch within 24 hours of getting back on ${HOLIDAY_BACK_LABEL} to talk it through. If it looks right for you and for us, we arrange a time to come and see the property. No figure until we have seen it; once we have, your written offer follows quickly.`;
