'use client';

import {
  addChangelogComment,
  removeChangelogComment,
  switchOnChangelogComments,
} from '@/app/actions/changelog/comments';
import { MAX_COMMENT_LENGTH } from '@/lib/changelog/comments-setup';
import { useState } from 'react';
import { useConfirm } from '../../components/confirm';
import { AreaField } from '../../components/form';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import {
  QUIET_BUTTON,
  buttonStyle,
} from '../../components/seller/button-style';

export type Comment = {
  id: string;
  who: string;
  body: string;
  /** "yesterday", worked out on the server in UK time. */
  when: string;
  mine: boolean;
};

export function Comments({
  entryId,
  comments,
}: { entryId: string; comments: Comment[] }) {
  const [body, setBody] = useState('');
  const { busy, save } = useSave();
  const confirm = useConfirm();

  const remove = async (id: string) => {
    if (await confirm({ title: 'Remove your comment?', yes: 'Remove it' })) {
      save(() => removeChangelogComment(id), { say: 'Removed.' });
    }
  };

  return (
    <>
      {comments.length > 0 && (
        <Panel flush>
          <ul>
            {comments.map((c) => (
              <li key={c.id} className="border-t px-5 py-3.5 first:border-t-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-semibold">{c.who}</span>
                  <span className="text-muted-foreground text-sm">
                    {c.when}
                  </span>
                  {c.mine && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => remove(c.id)}
                      className={`${QUIET_BUTTON} -my-2 -mr-2 ml-auto`}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {c.body}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save(() => addChangelogComment(entryId, body), {
              say: null,
              after: () => setBody(''),
            });
          }}
        >
          <AreaField
            label="Add a comment"
            hint="What works, what does not, and what you would change."
            maxLength={MAX_COMMENT_LENGTH}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <button
            type="submit"
            disabled={busy || !body.trim()}
            className={`${buttonStyle(true)} px-6 sm:self-start`}
          >
            {busy ? 'Adding…' : 'Add it'}
          </button>
        </form>
      </Panel>
    </>
  );
}

/** In place of the comments until there is somewhere to keep them. */
export function SwitchOnComments() {
  const { busy, save } = useSave();
  return (
    <Panel className="flex flex-col items-start gap-3">
      <p>
        Comments are not switched on yet. This adds one empty table to the
        database, and changes nothing else.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          save(() => switchOnChangelogComments(), { say: 'Comments are on.' })
        }
        className={`${buttonStyle(true)} px-5`}
      >
        {busy ? 'Switching on…' : 'Switch on comments'}
      </button>
    </Panel>
  );
}
