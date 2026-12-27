'use server';

import { loadBackOn } from '@/lib/away';
import { giveItAFolder } from '@/lib/deal-folder';
import { plainError } from '@/lib/plain-error';
import {
  type OutcomeInput,
  type UndoToken,
  applyOutcome,
  outcomeSchema,
  undoOutcome,
  undoSchema,
} from '@/lib/seller-outcome';
import { loadStaffNames } from '@/lib/staff-names';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

export type OutcomeResult =
  | { ok: true; said: string; undo: UndoToken | null }
  | { ok: false; error: string };

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

/** A tap can wait on the phone for a signal, so it says which one it is. */
const tapSchema = z.object({
  key: z.string().regex(/^[a-z0-9-]{10,60}$/),
  /** How long ago it was made. Not the phone's clock, which can be wrong. */
  agoMs: z.number().min(0).max(MONTH_MS),
  /** It was sent before, and the answer never came. */
  again: z.boolean(),
});

export type Tap = z.infer<typeof tapSchema>;

const nameOf = async (userId: string): Promise<string | null> =>
  (await loadStaffNames([userId])).get(userId) ?? null;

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
  input: OutcomeInput,
  tap?: Tap
): Promise<OutcomeResult> {
  const { userId } = await requireFounder();
  const parsed = outcomeSchema.safeParse(input);
  const made = tapSchema.optional().safeParse(tap);
  if (!(parsed.success && made.success)) {
    return { ok: false, error: 'That did not look right. Try again.' };
  }
  const { key, again, agoMs = 0 } = made.data ?? {};
  try {
    const done = await applyOutcome(database, {
      dealId,
      outcome: parsed.data,
      userId,
      key,
      again,
      now: new Date(Date.now() - agoMs),
      backOn: await loadBackOn(),
      nameOf,
    });
    if (done.undo && done.undo.after.status !== done.undo.before.status) {
      await giveItAFolder(dealId, done.undo.after.status);
    }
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
