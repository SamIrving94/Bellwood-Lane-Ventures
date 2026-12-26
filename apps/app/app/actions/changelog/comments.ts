'use server';

import { getChange } from '@/lib/changelog';
import { commentsDb } from '@/lib/changelog/comments-db';
import {
  canRemoveComment,
  cleanCommentBody,
  switchOnComments,
} from '@/lib/changelog/comments-setup';
import { currentUser, getFounderSession } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/**
 * Comments on changelog entries. Founders only, like everything under
 * (authenticated). Every action returns a sentence instead of throwing:
 * Next hides thrown messages in production.
 */

type Answer = { ok: true } | { ok: false; error: string };

const NOT_ALLOWED: Answer = {
  ok: false,
  error: 'Please sign in again.',
};

/** First name if Clerk has one, else the email's local part. */
const authorName = async (): Promise<string> => {
  const user = await currentUser();
  const first = user?.firstName?.trim();
  if (first) {
    return first;
  }
  const email = user?.primaryEmailAddress?.emailAddress ?? '';
  return email.split('@')[0] || 'A founder';
};

export async function addChangelogComment(
  entryId: string,
  rawBody: string
): Promise<Answer> {
  const session = await getFounderSession();
  if (!session) {
    return NOT_ALLOWED;
  }
  if (!getChange(entryId)) {
    return { ok: false, error: 'That change is not in the changelog.' };
  }
  const cleaned = cleanCommentBody(rawBody);
  if (!cleaned.ok) {
    return { ok: false, error: cleaned.error };
  }
  try {
    await database.changelogComment.create({
      data: {
        entryId,
        authorId: session.userId,
        authorName: await authorName(),
        body: cleaned.body,
      },
    });
  } catch (err) {
    console.error('[changelog] comment not saved', err);
    return { ok: false, error: 'Your comment was not saved.' };
  }
  revalidatePath(`/changelog/${entryId}`);
  revalidatePath('/changelog');
  return { ok: true };
}

export async function removeChangelogComment(
  commentId: string
): Promise<Answer> {
  const session = await getFounderSession();
  if (!session) {
    return NOT_ALLOWED;
  }
  try {
    const comment = await database.changelogComment.findUnique({
      where: { id: commentId },
      select: { entryId: true, authorId: true, removedAt: true },
    });
    if (!(comment && canRemoveComment(comment, session.userId))) {
      return { ok: false, error: 'You can only remove your own comments.' };
    }
    await database.changelogComment.update({
      where: { id: commentId },
      data: { removedAt: new Date() },
    });
    revalidatePath(`/changelog/${comment.entryId}`);
    revalidatePath('/changelog');
    return { ok: true };
  } catch (err) {
    console.error('[changelog] comment not removed', err);
    return { ok: false, error: 'That comment was not removed.' };
  }
}

/**
 * "Switch on comments": create the comments table from the dashboard, for
 * when `pnpm migrate` has not been run. Fixed SQL (comments-setup.ts).
 */
export async function switchOnChangelogComments(): Promise<Answer> {
  const session = await getFounderSession();
  if (!session) {
    return NOT_ALLOWED;
  }
  try {
    const outcome = await switchOnComments(commentsDb);
    console.info(
      `[changelog] comments switched on by ${session.userId}: ${outcome}`
    );
    revalidatePath('/changelog', 'layout');
    return { ok: true };
  } catch (err) {
    console.error('[changelog] switch-on failed', err);
    const reason =
      err instanceof Error ? err.message.trim().split('\n').pop() : '';
    return {
      ok: false,
      error: `That did not switch on, and nothing was changed.${reason ? ` The database said: ${reason}` : ''}`,
    };
  }
}
