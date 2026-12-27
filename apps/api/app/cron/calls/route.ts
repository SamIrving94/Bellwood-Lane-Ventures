import { env } from '@/env';
import { log } from '@repo/observability/log';
import { NextResponse } from 'next/server';
import { tellAboutCalls } from '../_lib/booked-calls';
import { buzzForCalls } from '../_lib/calls-due';
import { recordCronHeartbeat } from '../_lib/heartbeat';

/**
 * /cron/calls: every minute.
 *
 * 1. Calls sellers booked in the app: text us to confirm, tell them yes or
 *    no, and keep the calendar right (_lib/booked-calls.ts).
 * 2. A buzz on our phones when a call or a viewing is due
 *    (_lib/calls-due.ts).
 *
 * A heartbeat each half hour, and only when both really read the database.
 */

export const maxDuration = 60;

const HEARTBEAT_EVERY = 30;

async function handle(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const now = new Date();
  // Apart, so a fault in one never stops the other.
  const [calls, buzzed] = await Promise.allSettled([
    tellAboutCalls(now),
    buzzForCalls(now),
  ]);
  for (const r of [calls, buzzed]) {
    if (r.status === 'rejected') {
      log.error('calls: failed', { err: String(r.reason) });
    }
  }
  if (calls.status === 'rejected' || buzzed.status === 'rejected') {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
  if (now.getUTCMinutes() % HEARTBEAT_EVERY === 0) {
    await recordCronHeartbeat('calls');
  }
  return NextResponse.json({ calls: calls.value, buzzed: buzzed.value });
}

export const GET = handle;
export const POST = handle;
