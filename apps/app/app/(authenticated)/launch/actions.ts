'use server';

import {
  LAUNCH_CHECKLIST_SETTING_KEY,
  LAUNCH_TASKS,
} from '@/lib/launch-checklist';
import { loadTicked } from '@/lib/launch-ticked';
import { getFounderSession } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

type Answer = { ok: true } | { ok: false; error: string };

/** Tick one job, or put it back. Two people share it, so the last tap wins. */
export async function tickLaunchTask(
  taskId: string,
  done: boolean
): Promise<Answer> {
  const session = await getFounderSession();
  if (!session) {
    return { ok: false, error: 'Please sign in again.' };
  }
  if (!LAUNCH_TASKS.some((t) => t.id === taskId)) {
    return { ok: false, error: 'That job is not on the list any more.' };
  }

  const ticked = await loadTicked();
  if (done) {
    ticked[taskId] = { doneAt: new Date().toISOString(), by: session.userId };
  } else {
    delete ticked[taskId];
  }
  const row = { value: ticked, updatedBy: session.userId };
  await database.setting.upsert({
    where: { key: LAUNCH_CHECKLIST_SETTING_KEY },
    create: { key: LAUNCH_CHECKLIST_SETTING_KEY, ...row },
    update: row,
  });
  revalidatePath('/launch');
  return { ok: true };
}
