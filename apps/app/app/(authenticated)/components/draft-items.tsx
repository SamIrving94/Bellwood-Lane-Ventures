import { type Draft, notBeforeWords, readDraft } from '@/lib/drafts';
import { todoText, todoTitle } from '@/lib/todo-words';
import { ukOn, ukPast } from '@/lib/uk-time';
import type { FounderAction } from '@repo/database/generated/client';
import type { DraftItem } from './draft-row';
import { Prose } from './prose';

/** What was done with it, for the list of finished ones. */
const DID: Record<Draft['kind'], string> = {
  post: 'Posted',
  email: 'Sent',
  idea: 'Used',
  other: 'Done',
};

type Row = Pick<
  FounderAction,
  | 'id'
  | 'type'
  | 'title'
  | 'description'
  | 'metadata'
  | 'priority'
  | 'status'
  | 'createdAt'
  | 'resolvedAt'
>;

/** What to ask the database for. */
export const DRAFT_FIELDS = {
  id: true,
  type: true,
  title: true,
  description: true,
  metadata: true,
  priority: true,
  status: true,
  createdAt: true,
  resolvedAt: true,
} as const;

/** Stored drafts as rows to read, copy and tick off. */
export function toDraftItems(rows: Row[], now: Date): DraftItem[] {
  return rows.map((row) => {
    const draft = readDraft(row.type, row.metadata);
    const done = row.status === 'completed' && row.resolvedAt !== null;
    const about = todoText(row.description);
    return {
      id: row.id,
      title: todoTitle(row.title),
      status: done ? 'completed' : 'open',
      urgent: !done && row.priority === 'critical',
      when:
        done && row.resolvedAt
          ? `${DID[draft.kind]} ${ukOn(row.resolvedAt, now)}`
          : ukPast(row.createdAt, now),
      draft,
      notBefore:
        !done && draft.notBefore && draft.notBefore > now
          ? notBeforeWords(draft.notBefore, now)
          : null,
      about: about && draft.pieces.length === 0 ? <Prose>{about}</Prose> : null,
    };
  });
}
