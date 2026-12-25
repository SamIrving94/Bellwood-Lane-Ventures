import { database } from '@repo/database';
import { withinTime } from '@repo/database/within-time';
import { emailFounders } from '@repo/email/founders';
import { log } from '@repo/observability/log';

/**
 * The one fault the watchdog cannot raise a card about: no database.
 *
 * On 24 Dec 2026 the database plan ran out at 18:44 and every query was
 * refused. The watchdog kept running every hour, could not write its card,
 * and said nothing. So this fault goes out by email, which needs no database.
 */

/** `plan`: the provider says the plan is used up. `silent`: anything else. */
export type DatabaseFault = 'plan' | 'silent';

const TRIES = 3;
const ANSWER_WITHIN_MS = 15_000;
const PAUSE_MS = 5000;

/**
 * Ask the database one small question. Null when it answers. One missed try
 * is not an outage (it may be waking from sleep), so it gets three.
 */
export async function findDatabaseFault(): Promise<DatabaseFault | null> {
  let last: unknown;
  for (let go = 1; go <= TRIES; go++) {
    try {
      await withinTime(
        database.setting.findUnique({ where: { key: 'cron:probe' } }),
        ANSWER_WITHIN_MS
      );
      return null;
    } catch (err) {
      last = err;
    }
    if (go < TRIES) {
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
  }
  log.error('Watchdog: the database does not answer', { err: String(last) });
  // 53000 is what Neon answers once the month's allowance is spent.
  return /\b53000\b|exceeded the quota/i.test(String(last)) ? 'plan' : 'silent';
}

const FIX: Record<DatabaseFault, string[]> = {
  plan: [
    'Why: the database plan is used up for this month. Nothing has been deleted.',
    '',
    'To fix it:',
    '1. Open https://console.neon.tech/app/billing#change_plan (it may send you to Vercel, that is fine).',
    '2. Press Change plan, and pick a bigger plan.',
  ],
  silent: [
    'Why: we do not know yet. The database is not answering.',
    '',
    'To fix it:',
    '1. Look at https://neonstatus.com. If Neon has a problem, it should come back by itself.',
    '2. If Neon says all is well, tell Claude "the database is not answering".',
  ],
};

export function databaseDownEmail(fault: DatabaseFault): {
  subject: string;
  text: string;
} {
  return {
    subject: 'The Kept app is down: it cannot reach its database',
    // No time or count in here: Resend only recognises a repeat when the
    // words are the same (see onceKey below).
    text: [
      'The Kept app cannot open or save anything right now.',
      '',
      ...FIX[fault],
      '',
      'Until it is fixed:',
      '- New website enquiries, and texts from sellers, are emailed to you both. Please answer those yourself.',
      '- Facebook leads wait at Facebook, and come in once the app is back.',
      '- Calls to our text number are not put through. The caller is asked to send a text.',
      '- Nothing goes out to sellers by itself.',
      '',
      'We check every hour. This email comes again every six hours until it is fixed.',
    ].join('\n'),
  };
}

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

/**
 * The watchdog looks every hour, and with no database it cannot remember that
 * it has already said so. Resend remembers instead: one email per founder,
 * per fault, per six hours.
 */
export async function sendDatabaseDown(
  fault: DatabaseFault,
  now = Date.now()
): Promise<boolean> {
  return await emailFounders(databaseDownEmail(fault), {
    onceKey: `database-down/${fault}/${Math.floor(now / SIX_HOURS_MS)}`,
  });
}
