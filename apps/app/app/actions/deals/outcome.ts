'use server';

import { plainError } from '@/lib/plain-error';
import {
  type OutcomeInput,
  type UndoToken,
  applyOutcome,
  outcomeSchema,
  undoOutcome,
  undoSchema,
} from '@/lib/seller-outcome';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

export type OutcomeResult =
  | { ok: true; said: string; undo: UndoToken }
  | { ok: false; error: string };

/** Everything that shows the list, the number or the seller. */
function refresh() {
  revalidatePath('/', 'layout');
}

/**
 * One tap after a call or a message: log it, book the next step, and hand
 * back what Undo needs. The rules are in lib/seller-outcome.ts.
 */
export async function recordOutcome(
  dealId: string,
  input: OutcomeInput
): Promise<OutcomeResult> {
  const { userId } = await requireFounder();
  const parsed = outcomeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'That did not look right. Try again.' };
  }
  try {
    const done = await applyOutcome(database, {
      dealId,
      outcome: parsed.data,
      userId,
    });
    refresh();
    return { ok: true, ...done };
  } catch (err) {
    console.error('[outcome] not saved', { dealId, kind: input.kind, err });
    return { ok: false, error: plainError(err) };
  }
}

export async function undoLastOutcome(
  token: UndoToken
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId } = await requireFounder();
  const parsed = undoSchema.safeParse(token);
  if (!parsed.success) {
    return { ok: false, error: 'Could not undo that.' };
  }
  try {
    await undoOutcome(database, parsed.data, userId);
    refresh();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: plainError(err) };
  }
}
