'use client';

import {
  LAUNCH_TASKS,
  type LaunchOwner,
  type LaunchTask,
  boardFor,
} from '@/lib/launch-checklist';
import { useMemo } from 'react';
import { CopyButton } from '../components/copy-button';
import { decider, useMoved } from '../components/decide';
import { FoldRow } from '../components/fold-row';
import { Nothing } from '../components/nothing';
import { OutsideLink } from '../components/outside-link';
import { Panel, Section } from '../components/page-frame';
import { QUIET_BUTTON, buttonStyle } from '../components/seller/button-style';
import { Steps } from '../components/steps';
import { tickLaunchTask } from './actions';

type Stand = 'to do' | 'done';

const decide = decider<Stand>((id, to) => tickLaunchTask(id, to === 'done'), {
  done: 'Done.',
  'to do': 'Back on the list.',
});

export function LaunchBoard({
  owner,
  ticked,
}: {
  owner: LaunchOwner;
  /** The jobs that are done, by id. */
  ticked: string[];
}) {
  const items = useMemo(
    () =>
      LAUNCH_TASKS.map((t) => ({
        id: t.id,
        status: (ticked.includes(t.id) ? 'done' : 'to do') as Stand,
      })),
    [ticked]
  );
  const { at, put, onSaved } = useMoved(items);
  const find = (id: string) => items.find((i) => i.id === id);
  const board = boardFor(owner, (id) => {
    const item = find(id);
    return item !== undefined && at(item) === 'done';
  });

  const mark = (id: string, to: Stand) => {
    const item = find(id);
    if (item) {
      decide(
        { id, status: at(item) },
        to,
        (shown) => put(id, shown),
        () => onSaved(id)
      );
    }
  };

  return (
    <>
      {board.now ? (
        <Panel className="p-5 md:p-6">
          <div key={board.now.id} className="animate-appear">
            <h2 className="font-semibold text-xl">{board.now.title}</h2>
            <Job task={board.now} />
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => board.now && mark(board.now.id, 'done')}
              className={`${buttonStyle(true)} px-5 sm:flex-none`}
            >
              Done
            </button>
            <OpenIt task={board.now} />
          </div>
        </Panel>
      ) : (
        <Nothing
          title={board.waiting.length > 0 ? 'Nothing to do yet' : 'All done'}
          hint={
            board.waiting.length > 0
              ? 'What is left is waiting for something else first.'
              : 'Every job on this list is ticked.'
          }
        />
      )}

      {board.next.length > 0 && (
        <Section title="After that">
          <Panel flush>
            {board.next.map((task) => (
              <FoldRow key={task.id} title={task.title}>
                <Job task={task} />
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => mark(task.id, 'done')}
                    className={`${buttonStyle(false)} px-5 sm:flex-none`}
                  >
                    Done
                  </button>
                  <OpenIt task={task} />
                </div>
              </FoldRow>
            ))}
          </Panel>
        </Section>
      )}

      {board.waiting.length > 0 && (
        <Section title="Waiting for something else">
          <Panel flush>
            {board.waiting.map(({ task, until }) => (
              <FoldRow
                key={task.id}
                title={task.title}
                status={`After “${until.join('” and “')}”`}
              >
                <Job task={task} />
              </FoldRow>
            ))}
          </Panel>
        </Section>
      )}

      {board.done.length > 0 && (
        <Panel flush>
          <FoldRow title="Done" status={`${board.done.length} ticked`}>
            <ul className="-mt-1">
              {board.done.map((task) => (
                <li
                  key={task.id}
                  className="flex min-h-12 items-center justify-between gap-4 border-t first:border-t-0"
                >
                  <span className="text-muted-foreground">{task.title}</span>
                  <button
                    type="button"
                    aria-label={`Put back: ${task.title}`}
                    onClick={() => mark(task.id, 'to do')}
                    className={`${QUIET_BUTTON} -mr-2`}
                  >
                    Put back
                  </button>
                </li>
              ))}
            </ul>
          </FoldRow>
        </Panel>
      )}
    </>
  );
}

/** Why it matters, what to do one step at a time, and a line to copy. */
function Job({ task }: { task: LaunchTask }) {
  return (
    <div className="flex flex-col gap-5">
      <p className="mt-1 text-muted-foreground">{task.why}</p>
      <Steps steps={task.steps.map((text) => ({ text }))} />
      {task.command && (
        <div className="flex flex-wrap items-center gap-x-3 rounded-xl bg-muted px-4 py-2">
          <code className="min-w-[min(100%,14rem)] flex-1 text-sm [overflow-wrap:anywhere]">
            {task.command}
          </code>
          <CopyButton label="Copy" text={task.command} />
        </div>
      )}
    </div>
  );
}

function OpenIt({ task }: { task: LaunchTask }) {
  return (
    task.href && (
      <OutsideLink
        href={task.href}
        className={`${buttonStyle(false)} px-5 sm:flex-none`}
      >
        {task.hrefLabel ?? 'Open the link'}
      </OutsideLink>
    )
  );
}
