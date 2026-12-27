import { answerCall, callByKey } from '@repo/calendly/calls';
import { database } from '@repo/database';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { DID_NOT_SAVE, NOT_FOUND, refuse } from '../limit';

/**
 * POST /api/call/confirm: one of US says yes or no to a time a seller
 * picked, from the link in our own text. The link carries its own secret,
 * which no seller is ever sent, and it can do only this.
 */

const Input = z.object({
  key: z.string().max(100),
  at: z.string().datetime(),
  answer: z.enum(['yes', 'no']),
});

export const POST = async (request: Request): Promise<Response> => {
  const input = Input.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return NOT_FOUND();
  }
  const { key, at, answer } = input.data;
  const no = await refuse(request, key);
  if (no) {
    return no;
  }
  try {
    const call = await callByKey(database, key);
    if (!call) {
      return NOT_FOUND();
    }
    return (await answerCall(database, call.dealId, answer, { at }))
      ? NextResponse.json({ ok: true })
      : NextResponse.json(
          { error: 'This call has changed. Look at the time again.' },
          { status: 409 }
        );
  } catch (err) {
    console.error('[call] could not save our answer', String(err));
    return DID_NOT_SAVE();
  }
};
