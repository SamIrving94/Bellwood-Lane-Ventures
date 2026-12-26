import { getCronSecret } from '@/lib/cron-secret';
import { getFounderSession } from '@repo/auth/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

/**
 * Writes a guide now, instead of waiting for Saturday. The same job as the
 * weekly one (founder ask, 10 Oct 2026), and like it this only ever makes a
 * draft: a person reads it and publishes it. It takes one to three minutes,
 * so it is a route and not a server action, which would hold up every other
 * tap until it was done.
 */

export const maxDuration = 300;

const WRITER = 'https://bellwood-api.vercel.app/cron/guide-research';
/** Just inside the limit above, so we answer before we are cut off. */
const WAIT_MS = 280_000;

const Written = z.object({
  drafted: z.boolean().catch(false),
  guidePostId: z.string().nullish().catch(null),
  draftError: z.string().nullish().catch(null),
});

const say = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

export async function POST() {
  if (!(await getFounderSession())) {
    return say('Only a founder can ask for a guide.', 401);
  }
  const secret = getCronSecret();
  if (!secret) {
    return say(
      'Writing guides is not set up: CRON_SECRET is missing in Vercel.',
      503
    );
  }
  try {
    const res = await fetch(WRITER, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(WAIT_MS),
    });
    if (!res.ok) {
      console.error(`[guide-draft] the writer answered ${res.status}`);
      return say('The guide was not written. Try again in a few minutes.', 502);
    }
    const { drafted, guidePostId, draftError } = Written.parse(
      await res.json()
    );
    if (!drafted) {
      console.error(`[guide-draft] no draft: ${draftError ?? 'no reason'}`);
      return say(
        `The guide was not written.${draftError ? ` The reason given: ${draftError}` : ''}`,
        502
      );
    }
    return NextResponse.json({ id: guidePostId ?? null });
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') {
      return NextResponse.json({ id: null, slow: true });
    }
    console.error('[guide-draft] no answer from the writer', err);
    return say('The guide was not written. Try again in a few minutes.', 502);
  }
}
