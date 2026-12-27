import 'server-only';

import { database } from '@repo/database';
import { type Appraisal, readAppraisal } from './appraisal';
import { todoTitle } from './todo-words';

/** Reads the appraisals. Each one is a to-do until somebody has read it. */

const TYPE = 'review_appraisal';
const OPEN = ['pending', 'in_progress'] as const;
const READ = ['completed', 'dismissed'] as const;

const SELECT = {
  id: true,
  title: true,
  status: true,
  createdAt: true,
  metadata: true,
} as const;

/** A long way back. The oldest prices are of no use by then. */
const MOST = 100;

export type AppraisalRow = {
  id: string;
  at: Date;
  read: boolean;
  /** Null when the job left nothing we can show. */
  appraisal: Appraisal | null;
  /** The home, from the to-do's own title: all we have when that is null. */
  home: string;
};

const toRow = (
  todo: {
    id: string;
    title: string;
    status: string;
    createdAt: Date;
    metadata: unknown;
  },
  now: Date
): AppraisalRow => ({
  id: todo.id,
  at: todo.createdAt,
  read: (READ as readonly string[]).includes(todo.status),
  appraisal: readAppraisal(todo.metadata, now),
  home: todoTitle(todo.title).replace(/^Appraisal: /, ''),
});

const LAST = 9;
const rank = (row: AppraisalRow) => row.appraisal?.verdict.rank ?? LAST;

/** Ones to read come best first. Ones already read come newest first. */
export async function loadAppraisals(read: boolean, now: Date) {
  const [rows, waiting] = await Promise.all([
    database.founderAction.findMany({
      where: { type: TYPE, status: { in: [...(read ? READ : OPEN)] } },
      orderBy: { createdAt: 'desc' },
      take: MOST,
      select: SELECT,
    }),
    database.founderAction.count({
      where: { type: TYPE, status: { in: [...OPEN] } },
    }),
  ]);
  const all = rows.map((row) => toRow(row, now));
  return {
    rows: read ? all : all.sort((a, b) => rank(a) - rank(b)),
    waiting,
  };
}

export async function loadAppraisal(
  id: string,
  now: Date
): Promise<AppraisalRow | null> {
  const row = await database.founderAction.findFirst({
    where: { id, type: TYPE },
    select: SELECT,
  });
  return row && toRow(row, now);
}

/** The one about this scouted home, if the job ever wrote one. */
export const appraisalOf = (homeId: string) =>
  database.founderAction.findUnique({
    where: { dedupKey: `appraisal:lead:${homeId}` },
    select: { id: true, createdAt: true },
  });
