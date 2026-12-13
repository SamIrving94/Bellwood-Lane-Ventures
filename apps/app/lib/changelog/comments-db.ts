import 'server-only';

import { database } from '@repo/database';
import { COMMENTS_TABLE_EXISTS_SQL, type CommentsDb } from './comments-setup';

/**
 * The real database behind `CommentsDb`, and the reads the pages use. The
 * SQL is the fixed text in comments-setup.ts: nothing from a request
 * reaches it.
 */
export const commentsDb: CommentsDb = {
  tableExists: async () => {
    const rows = await database.$queryRawUnsafe<{ exists: boolean }[]>(
      COMMENTS_TABLE_EXISTS_SQL
    );
    return rows[0]?.exists === true;
  },
  runTogether: async (statements) => {
    await database.$transaction(async (tx) => {
      for (const sql of statements) {
        await tx.$executeRawUnsafe(sql);
      }
    });
  },
};

export type ChangelogCommentView = {
  id: string;
  entryId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: Date;
};

/** Comments are off until the table exists; the pages say so instead of failing. */
export type CommentsState =
  | { on: true; comments: ChangelogCommentView[] }
  | { on: false };

const SELECT = {
  id: true,
  entryId: true,
  authorId: true,
  authorName: true,
  body: true,
  createdAt: true,
} as const;

/** Prisma's "table does not exist". */
const isMissingTable = (err: unknown): boolean =>
  typeof err === 'object' &&
  err !== null &&
  'code' in err &&
  (err as { code?: string }).code === 'P2021';

const read = async (
  load: () => Promise<ChangelogCommentView[]>
): Promise<CommentsState> => {
  try {
    return { on: true, comments: await load() };
  } catch (err) {
    if (isMissingTable(err)) {
      return { on: false };
    }
    // Anything else: show the page without comments rather than break it.
    console.error('[changelog] could not read comments', err);
    return { on: false };
  }
};

/** One entry's comments, oldest first, removed ones left out. */
export const loadEntryComments = (entryId: string): Promise<CommentsState> =>
  read(() =>
    database.changelogComment.findMany({
      where: { entryId, removedAt: null },
      orderBy: { createdAt: 'asc' },
      select: SELECT,
      take: 200,
    })
  );

/** The newest comments across every entry, for the changelog's front page. */
export const loadRecentComments = (take = 6): Promise<CommentsState> =>
  read(() =>
    database.changelogComment.findMany({
      where: { removedAt: null },
      orderBy: { createdAt: 'desc' },
      select: SELECT,
      take,
    })
  );

/** How many comments each entry has, for the list. Empty when comments are off. */
export const loadCommentCounts = async (): Promise<Record<string, number>> => {
  try {
    const groups = await database.changelogComment.groupBy({
      by: ['entryId'],
      where: { removedAt: null },
      _count: { _all: true },
    });
    return Object.fromEntries(groups.map((g) => [g.entryId, g._count._all]));
  } catch {
    return {};
  }
};
