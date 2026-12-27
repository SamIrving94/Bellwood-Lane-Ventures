import { changeStamp, somebodyElse } from '@/lib/changes';
import { auth, isFounder } from '@repo/auth/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

/**
 * "Has anything changed?", asked by a page while somebody is using it
 * (components/shell/keep-fresh.tsx). A route and not a server action: actions
 * run one after another, so this would hold up a tap.
 */

const HOUR = 60 * 60 * 1000;

const Ask = z.object({
  /** Whose card is in front of them, to say what the other one of us did. */
  seller: z.string().max(40).nullable(),
  /**
   * How long since they last asked. Not a time of day: a phone's clock can be
   * wrong.
   */
  agoMs: z
    .number()
    .min(0)
    .transform((ms) => Math.min(ms, 12 * HOUR)),
});

export async function POST(request: Request) {
  if (!(await isFounder())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { userId } = await auth();
  const asked = Ask.safeParse(await request.json().catch(() => null));
  if (!(asked.success && userId)) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }
  const { seller, agoMs } = asked.data;
  const since = new Date(Date.now() - agoMs);
  const [stamp, said] = await Promise.all([
    changeStamp(),
    seller
      ? somebodyElse({ dealId: seller, userId, since }).catch(() => null)
      : null,
  ]);
  return stamp
    ? NextResponse.json({ stamp, said })
    : NextResponse.json({ error: 'Not now' }, { status: 503 });
}
