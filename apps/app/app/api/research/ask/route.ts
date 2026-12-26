import { isFounder } from '@repo/auth/server';
import { askGeorge } from '@repo/property-data';
import { NextResponse } from 'next/server';
import { z } from 'zod';

/** A question about an area, answered by PropertyData's own assistant. */

export const maxDuration = 60;

const Input = z.object({
  question: z.string().min(1).max(2000),
  conversation: z
    .array(
      z.object({ role: z.enum(['user', 'assistant']), content: z.string() })
    )
    .max(50)
    .optional(),
});

const ABOUT_US =
  'I am a co-founder of Kept, a UK direct-to-vendor cash property buyer. ' +
  'We buy chain breaks, mortgage failures, survey down-valuations, probate, ' +
  'repossessions and problem properties. We pay introducer fees to estate ' +
  'agents and instruct them on resale. Help me with deal sourcing, market ' +
  'intelligence, and underwriting decisions. Keep responses tight and useful.';

const TRY_AGAIN = 'PropertyData did not answer. Try again in a moment.';

/** By the answer PropertyData gave us instead. */
const REFUSED: Record<number, string> = {
  401: 'PropertyData turned us away. Somebody needs to check our account.',
  402: 'Our PropertyData searches for this month are used up.',
  403: 'PropertyData turned us away. Somebody needs to check our account.',
  429: 'That was too many questions at once. Wait a minute, then ask again.',
};

const say = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (!(await isFounder())) {
    return say('Your sign-in has run out. Sign in again.', 401);
  }
  const body = Input.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return say('That question is too long. Try a shorter one.', 400);
  }
  const { question, conversation } = body.data;
  const result = await askGeorge({ question, conversation, context: ABOUT_US });
  if (result.answer) {
    return NextResponse.json({ answer: result.answer });
  }
  switch (result.error) {
    case 'no_api_key':
      return say('PropertyData is not set up, so nobody can answer.', 503);
    case 'timeout':
      return say('That took too long. Try a simpler question.', 504);
    case 'request_failed':
      return say(REFUSED[result.upstreamStatus] ?? TRY_AGAIN, 503);
    default:
      return say(TRY_AGAIN, 503);
  }
}
