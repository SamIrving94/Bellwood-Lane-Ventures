'use server';

import { STRATEGY_SETTING_KEY } from '@/lib/strategy/default-doc';
import { loadPlan } from '@/lib/strategy/live-doc';
import { getFounderSession } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

const LONGEST = 200_000;

type Answer = { ok: true; at: string } | { ok: false; error: string };

/**
 * There is one plan and two people change it, so a save says which one it
 * started from. If that is not the newest any more, it is refused: the other
 * person's words would be gone and nobody would know.
 */
export async function savePlan(
  markdown: string,
  from: string | null
): Promise<Answer> {
  const session = await getFounderSession();
  if (!session) {
    return { ok: false, error: 'Please sign in again.' };
  }
  if (typeof markdown !== 'string' || !markdown.trim()) {
    return { ok: false, error: 'There is nothing to save. Write something.' };
  }
  if (markdown.length > LONGEST) {
    return { ok: false, error: 'That is too long to save.' };
  }
  const now = await loadPlan();
  if ((now.at?.toISOString() ?? null) !== from) {
    return {
      ok: false,
      error:
        'The plan was changed after you opened it. Copy your words, then load the page again.',
    };
  }

  const row = { value: { markdown }, updatedBy: session.userId };
  const saved = await database.setting.upsert({
    where: { key: STRATEGY_SETTING_KEY },
    create: { key: STRATEGY_SETTING_KEY, ...row },
    update: row,
  });
  revalidatePath('/strategy');
  return { ok: true, at: saved.updatedAt.toISOString() };
}
