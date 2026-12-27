import { bookCall, cancelCall, dealOfToken } from '@repo/calendly/calls';
import { database } from '@repo/database';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { DID_NOT_SAVE, NOT_FOUND, refuse } from '../limit';

/**
 * POST /api/call/[token]: a seller holds, moves or cancels their call.
 *
 * No sign-in: the secret link is the key, as on /track. It only leaves a
 * record. Telling us, and telling them what we said, is /cron/calls in
 * apps/api, which has the keys for texts and the calendar.
 */

const Input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('book'), at: z.string().datetime() }),
  z.object({ action: z.literal('cancel') }),
]);

const PROBLEMS = {
  taken: 'Sorry, that time has just gone. Please pick another one.',
  closed: 'We cannot book a call from this page. Please email us.',
};

export const POST = async (
  request: Request,
  { params }: { params: Promise<{ token: string }> }
): Promise<Response> => {
  const { token } = await params;
  const no = await refuse(request, token);
  if (no) {
    return no;
  }
  const input = Input.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json({ error: 'Pick a time first.' }, { status: 400 });
  }
  try {
    const dealId = await dealOfToken(database, token);
    if (!dealId) {
      return NOT_FOUND();
    }
    if (input.data.action === 'cancel') {
      await cancelCall(database, dealId);
      return NextResponse.json({ ok: true });
    }
    const result = await bookCall(database, dealId, new Date(input.data.at));
    return result === 'ok'
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: PROBLEMS[result] }, { status: 409 });
  } catch (err) {
    console.error('[call] could not save', String(err));
    return DID_NOT_SAVE();
  }
};
