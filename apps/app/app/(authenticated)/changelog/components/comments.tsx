'use client';

import {
  addChangelogComment,
  removeChangelogComment,
  switchOnChangelogComments,
} from '@/app/actions/changelog/comments';
import { MAX_COMMENT_LENGTH } from '@/lib/changelog/comments-setup';
import { Button } from '@repo/design-system/components/ui/button';
import { Textarea } from '@repo/design-system/components/ui/textarea';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

export type CommentItem = {
  id: string;
  authorName: string;
  body: string;
  /** Pre-formatted on the server, in UK time. */
  when: string;
  mine: boolean;
};

/**
 * The comment thread under a change. Founders only (the actions check).
 * Plain text: line breaks are kept, nothing is rendered as HTML.
 */
export function Comments({
  entryId,
  comments,
}: {
  entryId: string;
  comments: CommentItem[];
}) {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [pending, startTransition] = useTransition();

  const submit = () =>
    startTransition(async () => {
      const result = await addChangelogComment(entryId, body);
      if (result.ok) {
        setBody('');
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });

  const remove = (id: string) =>
    startTransition(async () => {
      const result = await removeChangelogComment(id);
      if (result.ok) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });

  return (
    <div className="space-y-4">
      {comments.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No comments yet. Is it useful? Is something confusing? Say so here.
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="rounded-lg border p-3">
              <div className="mb-1 flex items-center gap-2 text-sm">
                <span className="font-semibold">{c.authorName}</span>
                <span className="text-muted-foreground text-xs">{c.when}</span>
                {c.mine ? (
                  <button
                    type="button"
                    className="ml-auto text-muted-foreground text-xs underline-offset-2 hover:underline"
                    disabled={pending}
                    onClick={() => remove(c.id)}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              <p className="whitespace-pre-wrap text-sm">{c.body}</p>
            </li>
          ))}
        </ul>
      )}

      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="changelog-comment" className="font-medium text-sm">
          Add a comment
        </label>
        <Textarea
          id="changelog-comment"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={MAX_COMMENT_LENGTH}
          rows={3}
          placeholder="What works, what doesn't, what you'd change"
        />
        <Button type="submit" disabled={pending || !body.trim()}>
          {pending ? 'Saving…' : 'Post comment'}
        </Button>
      </form>
    </div>
  );
}

/**
 * Shown instead of the thread while the comments table does not exist.
 * One click creates it (`switchOnChangelogComments`), no terminal needed.
 */
export function SwitchOnComments() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-2 text-sm">
      <p>
        <strong>Comments are not switched on yet.</strong> They need one new
        table in the database.
      </p>
      <Button
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await switchOnChangelogComments();
            if (result.ok) {
              toast.success(result.message);
              router.refresh();
            } else {
              toast.error(result.message);
            }
          })
        }
      >
        {pending ? 'Switching on…' : 'Switch on comments'}
      </Button>
      <p className="text-muted-foreground text-xs">
        Adds one empty table. Nothing else in the database changes.
      </p>
    </div>
  );
}
