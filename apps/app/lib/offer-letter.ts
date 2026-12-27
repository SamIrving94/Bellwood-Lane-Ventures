import 'server-only';

import { database } from '@repo/database';

/**
 * The signed offer letters the app writes for agents (the `quote-ops` job).
 * Each one waits on a to-do until one of us has read it and sent it.
 */
export type Letter = {
  todoId: string;
  quoteId: string;
  /** The address of the letter itself. */
  url: string;
};

/** The newest letter that is waiting for any of these enquiries. */
export async function waitingLetter(
  quoteIds: string[]
): Promise<Letter | null> {
  if (quoteIds.length === 0) {
    return null;
  }
  const todo = await database.founderAction.findFirst({
    where: {
      type: 'approve_offer',
      status: 'pending',
      OR: quoteIds.map((id) => ({
        metadata: { path: ['quoteRequestId'], equals: id },
      })),
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, metadata: true },
  });
  const { quoteRequestId: quoteId, signedOfferUrl: url } = (todo?.metadata ??
    {}) as { quoteRequestId?: unknown; signedOfferUrl?: unknown };
  return todo && typeof quoteId === 'string' && typeof url === 'string'
    ? { todoId: todo.id, quoteId, url }
    : null;
}
