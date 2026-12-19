import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  COMMENTS_DDL,
  type CommentsDb,
  MAX_COMMENT_LENGTH,
  canRemoveComment,
  cleanCommentBody,
  switchOnComments,
} from './comments-setup';

const here = dirname(fileURLToPath(import.meta.url));
const MODEL_BLOCK = /^model ChangelogComment \{\n([\s\S]*?)\n\}/m;
const COLUMN_NAMES = /^\s+"(\w+)" /gm;
const REMOVES = /\b(DROP|DELETE|TRUNCATE|UPDATE|ALTER|RENAME)\b/i;
const ONLY_CREATES = /^CREATE (TABLE|INDEX) "ChangelogComment/;
const LINE_COMMENT = /\/\/.*$/;
const SPACES = /\s+/;
// A Windows checkout (core.autocrlf) has CRLF in schema.prisma, and
// MODEL_BLOCK expects \n: without this the model reads as empty there.
const CRLF = /\r\n/g;

const fakeDb = (opts: {
  exists: boolean;
  failWith?: Error;
  appearsAnyway?: boolean;
}) => {
  const state = { exists: opts.exists, runs: 0 };
  const db: CommentsDb = {
    tableExists: () => Promise.resolve(state.exists),
    runTogether: () => {
      state.runs++;
      if (opts.failWith) {
        if (opts.appearsAnyway) {
          state.exists = true;
        }
        return Promise.reject(opts.failWith);
      }
      state.exists = true;
      return Promise.resolve();
    },
  };
  return { db, state };
};

describe('switchOnComments', () => {
  it('creates the table when it is missing', async () => {
    const { db, state } = fakeDb({ exists: false });
    expect(await switchOnComments(db)).toBe('created');
    expect(state.runs).toBe(1);
  });

  it('does nothing when it is already there', async () => {
    const { db, state } = fakeDb({ exists: true });
    expect(await switchOnComments(db)).toBe('already_on');
    expect(state.runs).toBe(0);
  });

  it('reports on when someone else created it at the same moment', async () => {
    const { db } = fakeDb({
      exists: false,
      failWith: new Error('exists'),
      appearsAnyway: true,
    });
    expect(await switchOnComments(db)).toBe('already_on');
  });

  it('passes a real failure on', async () => {
    const { db } = fakeDb({
      exists: false,
      failWith: new Error('permission denied'),
    });
    await expect(switchOnComments(db)).rejects.toThrow('permission denied');
  });
});

describe('COMMENTS_DDL', () => {
  it('only creates; never drops, alters or deletes', () => {
    for (const sql of COMMENTS_DDL) {
      expect(sql).toMatch(ONLY_CREATES);
      expect(sql).not.toMatch(REMOVES);
    }
  });

  it('has exactly the columns of the Prisma model', () => {
    const schema = readFileSync(
      resolve(here, '../../../../packages/database/prisma/schema.prisma'),
      'utf8'
    ).replace(CRLF, '\n');
    const block = MODEL_BLOCK.exec(schema)?.[1] ?? '';
    const modelFields = block
      .split('\n')
      .map((l) => l.replace(LINE_COMMENT, '').trim())
      .filter((l) => l && !l.startsWith('@@'))
      .map((l) => l.split(SPACES)[0]);
    const tableColumns = [
      ...(COMMENTS_DDL[0] ?? '').matchAll(COLUMN_NAMES),
    ].map((m) => m[1]);
    expect(tableColumns.sort()).toEqual(modelFields.sort());
    expect(block).toContain('@@index([entryId, createdAt])');
    expect(block).toContain('@@index([createdAt])');
  });
});

describe('cleanCommentBody', () => {
  it('trims and keeps at most one blank line', () => {
    expect(cleanCommentBody('  hi\r\n\r\n\r\n\r\nthere  ')).toEqual({
      ok: true,
      body: 'hi\n\nthere',
    });
  });

  it('refuses an empty comment', () => {
    expect(cleanCommentBody('   \n ').ok).toBe(false);
  });

  it('refuses one over the limit', () => {
    expect(cleanCommentBody('x'.repeat(MAX_COMMENT_LENGTH + 1)).ok).toBe(false);
    expect(cleanCommentBody('x'.repeat(MAX_COMMENT_LENGTH)).ok).toBe(true);
  });
});

describe('canRemoveComment', () => {
  it('lets a founder remove only their own, once', () => {
    expect(canRemoveComment({ authorId: 'u1', removedAt: null }, 'u1')).toBe(
      true
    );
    expect(canRemoveComment({ authorId: 'u1', removedAt: null }, 'u2')).toBe(
      false
    );
    expect(
      canRemoveComment({ authorId: 'u1', removedAt: new Date() }, 'u1')
    ).toBe(false);
  });
});
