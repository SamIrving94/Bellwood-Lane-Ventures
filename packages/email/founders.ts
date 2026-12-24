import { withinTime } from '@repo/database/within-time';
import { sendEmail } from './index';

/**
 * Emails to the two founders about something that needs a person now: a new
 * lead, a seller's text, an enquiry the app could not save. Never to a
 * seller. Nothing here touches the database, because some of these go out to
 * say that it is down.
 *
 * NEW_LEAD_ALERT_EMAILS (comma-separated) overrides the list.
 */
const DEFAULT_ALERT_TO = ['sam@wearekept.co.uk', 'anthony@wearekept.co.uk'];

export function alertRecipients(): string[] {
  const fromEnv = (process.env.NEW_LEAD_ALERT_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim())
    .filter((e) => e.includes('@'));
  return fromEnv.length > 0 ? fromEnv : DEFAULT_ALERT_TO;
}

/** One send may take this long. A seller can be waiting on the answer. */
const SEND_LIMIT_MS = 8000;
const RETRY_AFTER_MS = 1000;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Outcome = 'accepted' | 'skipped' | 'failed';

async function sendOne(
  to: string,
  message: { subject: string; text: string },
  onceKey?: string
): Promise<Outcome> {
  try {
    const result = await withinTime(
      sendEmail({
        to,
        ...message,
        onceKey: onceKey ? `${onceKey}/${to}` : undefined,
        unlogged: true,
      }),
      SEND_LIMIT_MS
    );
    return result.skipped ? 'skipped' : 'accepted';
  } catch {
    // sendEmail has logged why.
    return 'failed';
  }
}

/**
 * One email to each founder, so one bad address cannot stop the other. A
 * failed send is tried once more.
 *
 * True when the email service took at least one of them. A caller that has
 * nowhere else to put the message (the database is down) needs that answer:
 * false means nobody will see it.
 *
 * `onceKey`: a repeat with the same key and the same words within 24 hours
 * is not sent again. For an alarm that goes off every hour.
 */
export async function emailFounders(
  message: { subject: string; text: string },
  { onceKey }: { onceKey?: string } = {}
): Promise<boolean> {
  const everyone = alertRecipients();
  const first = await Promise.all(
    everyone.map((to) => sendOne(to, message, onceKey))
  );
  const failed = everyone.filter((_, i) => first[i] === 'failed');
  if (failed.length === 0) {
    return first.includes('accepted');
  }
  await pause(RETRY_AFTER_MS);
  const second = await Promise.all(
    failed.map((to) => sendOne(to, message, onceKey))
  );
  return [...first, ...second].includes('accepted');
}
