import {
  LIMITS,
  checkRateLimits,
  clientIp,
  retryAfterSeconds,
} from '@/lib/rate-limit';
import { NextResponse } from 'next/server';

/** What a link can be made of. Junk is turned away before it is counted. */
const KEY = /^[A-Za-z0-9_.-]{16,100}$/;

export const NOT_FOUND = () =>
  NextResponse.json({ error: 'This link does not work.' }, { status: 404 });

export const DID_NOT_SAVE = () =>
  NextResponse.json(
    {
      error:
        'Sorry, that did not save. Please try again, or reply to our text.',
    },
    { status: 503 }
  );

/** Null when they may go on. */
export async function refuse(
  request: Request,
  key: string
): Promise<Response | null> {
  if (!KEY.test(key)) {
    return NOT_FOUND();
  }
  const limit = await checkRateLimits([
    { rule: LIMITS.callByToken, subject: `token:${key}` },
    {
      rule: LIMITS.callByIp,
      subject: `ip:${clientIp(request) ?? 'anonymous'}`,
    },
  ]);
  return limit.ok
    ? null
    : NextResponse.json(
        { error: 'That is a lot of changes. Please try again in an hour.' },
        {
          status: 429,
          headers: { 'Retry-After': retryAfterSeconds(limit.resetAt) },
        }
      );
}
