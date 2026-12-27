'use client';

import { setTodo } from '@/app/actions/founder-actions/set-todos';
import { cn } from '@repo/design-system/lib/utils';
import Link from 'next/link';
import { type ReactNode, useMemo, useRef } from 'react';
import { decider, focusCard, useMoved } from '../../components/decide';
import { FoldRow } from '../../components/fold-row';
import { glide } from '../../components/glide';
import { LinkRow } from '../../components/link-row';
import { Nothing } from '../../components/nothing';
import { Panel, Section } from '../../components/page-frame';
import { buttonStyle } from '../../components/seller/button-style';

type TodoStatus = 'open' | 'completed' | 'dismissed';

export type Todo = {
  id: string;
  status: TodoStatus;
  title: string;
  urgent: boolean;
  /** "Yesterday". */
  when: string;
  /** Where there is more to see about it. */
  link: { href: string; title: string } | null;
  body: ReactNode;
};

type Elsewhere = {
  id: string;
  title: string;
  href: string;
  urgent: boolean;
  when: string;
};

type Group = {
  key: string;
  label: string;
  elsewhere: Elsewhere[];
  here: Todo[];
};

const decide = decider<TodoStatus>(setTodo, {
  open: 'Back on the list.',
  completed: 'Done.',
  dismissed: 'Taken off the list.',
});

const stands = (t: { urgent: boolean; when: string }) =>
  t.urgent ? `Urgent. ${t.when}` : t.when;

export function TodoGroups({
  groups,
  empty,
}: { groups: Group[]; empty: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const all = useMemo(() => groups.flatMap((g) => g.here), [groups]);
  const { at, put, onSaved } = useMoved<TodoStatus>(all);
  const left = groups
    .map((g) => ({ ...g, here: g.here.filter((t) => at(t) === 'open') }))
    .filter((g) => g.here.length + g.elsewhere.length > 0);
  const order = left.flatMap((g) => g.here);

  const onDecide = (todo: Todo, to: TodoStatus) => {
    const index = order.indexOf(todo);
    let first = true;
    decide(
      todo,
      to,
      (where) => {
        glide(root.current, () => put(todo.id, where));
        if (first) {
          focusCard(root.current, index);
        }
        first = false;
      },
      () => onSaved(todo.id)
    );
  };

  if (left.length === 0) {
    return (
      <Nothing title="All done." hint="The app will put new things here.">
        {empty}
      </Nothing>
    );
  }
  return (
    <div
      ref={root}
      className="relative flex flex-col gap-7 [overflow-anchor:none]"
    >
      {left.map((g) => (
        <Section key={g.key} title={g.label}>
          <Panel flush>
            {g.elsewhere.map((r) => (
              <LinkRow key={r.id} href={r.href} title={r.title} look={r.urgent}>
                {stands(r)}
              </LinkRow>
            ))}
            {g.here.length > 0 && (
              <ul className={cn(g.elsewhere.length > 0 && 'border-t')}>
                {g.here.map((t) => (
                  <li
                    key={t.id}
                    data-card={t.id}
                    className="border-t bg-card first:border-t-0"
                  >
                    <FoldRow
                      id={t.id}
                      title={t.title}
                      status={stands(t)}
                      look={t.urgent}
                    >
                      <div className="flex flex-col gap-4">{t.body}</div>
                      <div className="mt-5 flex flex-wrap gap-2">
                        <TodoButtons
                          todo={t}
                          onDecide={(to) => onDecide(t, to)}
                        />
                      </div>
                    </FoldRow>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </Section>
      ))}
    </div>
  );
}

function TodoButtons({
  todo,
  onDecide,
}: { todo: Todo; onDecide: (to: TodoStatus) => void }) {
  const wide = 'sm:flex-none sm:px-5';
  return (
    <>
      {todo.link && (
        <Link href={todo.link.href} className={cn(buttonStyle(true), wide)}>
          {todo.link.title}
        </Link>
      )}
      <button
        type="button"
        onClick={() => onDecide('completed')}
        className={cn(buttonStyle(!todo.link), wide)}
      >
        Done
      </button>
      <button
        type="button"
        onClick={() => onDecide('dismissed')}
        className={cn(buttonStyle(false), wide)}
      >
        Not needed
      </button>
    </>
  );
}
