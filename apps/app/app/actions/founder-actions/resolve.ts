'use server';

import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

export async function resolveAction(
  actionId: string,
  resolution: 'completed' | 'dismissed',
  notes?: string
) {
  const { userId } = await requireFounder();

  await database.founderAction.update({
    where: { id: actionId },
    data: {
      status: resolution,
      resolvedBy: userId,
      resolvedAt: new Date(),
      description: notes
        ? `${notes}\n\n---\nOriginal: ${(await database.founderAction.findUnique({ where: { id: actionId }, select: { description: true } }))?.description ?? ''}`
        : undefined,
    },
  });

  revalidatePath('/actions');
  revalidatePath('/');
}

/**
 * Closes the items it is given, and only those still open: one that someone
 * else finished meanwhile keeps its own ending. Nothing is deleted, so a
 * clear-out can be traced and reversed (resolvedBy, resolvedAt).
 */
export async function bulkResolveActions(
  actionIds: string[],
  resolution: 'completed' | 'dismissed'
) {
  const { userId } = await requireFounder();

  await database.founderAction.updateMany({
    where: {
      id: { in: actionIds },
      status: { in: ['pending', 'in_progress'] },
    },
    data: {
      status: resolution,
      resolvedBy: userId,
      resolvedAt: new Date(),
    },
  });

  revalidatePath('/actions');
  revalidatePath('/');
}
