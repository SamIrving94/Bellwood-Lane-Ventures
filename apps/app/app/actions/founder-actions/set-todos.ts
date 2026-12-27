'use server';

import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/** Where a to-do shows. */
const PAGES = [
  '/',
  '/actions',
  '/marketing',
  '/marketing/done',
  '/outreach',
  '/appraisals',
];

/**
 * Finishes to-dos, or puts them back. Finishing touches only the ones still
 * open: one that somebody else finished meanwhile keeps its own ending.
 * Nothing is deleted, so it can be traced (resolvedBy, resolvedAt).
 */
export async function setTodos(
  ids: string[],
  to: 'open' | 'completed' | 'dismissed'
) {
  const { userId } = await requireFounder();
  if (to === 'open') {
    await database.founderAction.updateMany({
      where: { id: { in: ids } },
      data: { status: 'pending', resolvedBy: null, resolvedAt: null },
    });
  } else {
    await database.founderAction.updateMany({
      where: {
        id: { in: ids },
        status: { in: ['pending', 'in_progress'] },
      },
      data: { status: to, resolvedBy: userId, resolvedAt: new Date() },
    });
  }
  for (const page of PAGES) {
    revalidatePath(page);
  }
}

export async function setTodo(
  id: string,
  to: 'open' | 'completed' | 'dismissed'
) {
  await setTodos([id], to);
}
