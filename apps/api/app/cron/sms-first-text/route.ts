import { env } from '@/env';
import { database } from '@repo/database';
import { sendFirstTexts, sendNudges } from '@repo/sms';
import { NextResponse } from 'next/server';
import { offerCalls } from '../_lib/booked-calls';

/**
 * /cron/sms-first-text — every minute.
 *
 * The first text to every new enquiry with a UK mobile, so a seller hears
 * from Kept within a minute, from every door (website, Meta, agent portal).
 * Founders' decision, 20 Dec 2026: it sends by itself. 8am to 9pm UK time
 * only; an evening enquiry gets its text at 8am. One text per number, ever
 * (the conversation row is claimed before sending). Also sends the one
 * reminder, the next day, to a seller who never replied (sendNudges).
 * Switch both off in Settings → Messages.
 *
 * No heartbeat and no watchdog entry: it skips, by design, until Twilio is
 * set up, outside sending hours, and when switched off.
 */

export const maxDuration = 60;

async function handle(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const result = await sendFirstTexts(
      database,
      undefined,
      undefined,
      offerCalls
    );
    // Then the one reminder, next day, to anyone who never replied.
    const nudges = await sendNudges(database).catch((err) => {
      console.warn('[sms-first-text] nudges failed', err);
      return { sent: 0, failed: 0, skipped: 'error' };
    });
    return NextResponse.json({ ...result, nudges });
  } catch (err) {
    // Most likely the SmsThread table is not migrated yet.
    console.warn('[sms-first-text] failed', err);
    return NextResponse.json({ skipped: true, reason: 'not ready' });
  }
}

export const GET = handle;
export const POST = handle;
