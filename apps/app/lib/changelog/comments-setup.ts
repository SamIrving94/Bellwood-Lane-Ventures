/**
 * Changelog comments: the one table they need, and the rules for a comment.
 *
 * Same pattern as the email log's switch (lib/email-log-setup.ts): schema
 * changes normally arrive with `pnpm migrate`, and when that has not been
 * run against the live database a founder can press "Switch on comments"
 * instead. The statements are Prisma's own output for the
 * `ChangelogComment` model (`prisma migrate diff --from-empty`), so a later
 * `pnpm migrate` finds nothing to change. The test beside this file checks
 * them against the schema.
 *
 * Pure: the database is passed in as a port.
 */

export const COMMENTS_TABLE_EXISTS_SQL = `SELECT to_regclass('"ChangelogComment"') IS NOT NULL AS "exists"`;

/** No IF NOT EXISTS: a table of that name with another shape should fail loudly. */
export const COMMENTS_DDL: readonly string[] = [
  `CREATE TABLE "ChangelogComment" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMP(3),

    CONSTRAINT "ChangelogComment_pkey" PRIMARY KEY ("id")
)`,
  `CREATE INDEX "ChangelogComment_entryId_createdAt_idx" ON "ChangelogComment"("entryId", "createdAt")`,
  `CREATE INDEX "ChangelogComment_createdAt_idx" ON "ChangelogComment"("createdAt")`,
];

export type CommentsDb = {
  tableExists(): Promise<boolean>;
  /** Every statement in ONE transaction: all of them, or none. */
  runTogether(statements: readonly string[]): Promise<void>;
};

export type SwitchOnOutcome = 'created' | 'already_on';

/**
 * Create the table if it is not there. Safe to press twice, and for two
 * people to press at once: whoever loses the race finds it done.
 */
export const switchOnComments = async (
  db: CommentsDb
): Promise<SwitchOnOutcome> => {
  if (await db.tableExists()) {
    return 'already_on';
  }
  try {
    await db.runTogether(COMMENTS_DDL);
  } catch (err) {
    if (await db.tableExists()) {
      return 'already_on';
    }
    throw err;
  }
  if (!(await db.tableExists())) {
    throw new Error(
      'The table was created but cannot be seen. Nothing else was changed.'
    );
  }
  return 'created';
};

export const MAX_COMMENT_LENGTH = 2000;

const THREE_OR_MORE_NEWLINES = /\n{3,}/g;
const WINDOWS_NEWLINES = /\r\n?/g;

/**
 * Tidy a comment before it is saved: trim, one blank line at most between
 * paragraphs. Returns an error sentence instead when it cannot be saved.
 */
export const cleanCommentBody = (
  raw: string
): { ok: true; body: string } | { ok: false; error: string } => {
  const body = raw
    .replace(WINDOWS_NEWLINES, '\n')
    .replace(THREE_OR_MORE_NEWLINES, '\n\n')
    .trim();
  if (!body) {
    return { ok: false, error: 'Write something first.' };
  }
  if (body.length > MAX_COMMENT_LENGTH) {
    return {
      ok: false,
      error: `That is ${body.length} characters. The limit is ${MAX_COMMENT_LENGTH}.`,
    };
  }
  return { ok: true, body };
};

/** A founder can remove their own comment, nobody else's. */
export const canRemoveComment = (
  comment: { authorId: string; removedAt: Date | null },
  userId: string
): boolean => comment.authorId === userId && comment.removedAt === null;
