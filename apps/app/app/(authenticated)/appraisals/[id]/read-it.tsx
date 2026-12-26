'use client';

import { setTodo } from '@/app/actions/founder-actions/set-todos';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { decider } from '../../components/decide';
import { BAR_BUTTON } from '../../components/seller/button-style';

type Status = 'open' | 'completed';

const decide = decider<Status>(setTodo, {
  open: 'Back on the list to read.',
  completed: 'Moved to Read.',
});

/** The button's words change under the finger, so a second tap is an accident. */
const ONE_TAP_MS = 600;

/** Ticks the to-do off, and goes on to what is left. */
export function ReadIt({ id, status }: { id: string; status: Status }) {
  const router = useRouter();
  const [at, setAt] = useState<Status>(status);
  const lastTap = useRef(0);
  const isRead = at === 'completed';
  const onRead = () => {
    const now = Date.now();
    if (now - lastTap.current < ONE_TAP_MS) {
      return;
    }
    lastTap.current = now;
    decide({ id, status: at }, isRead ? 'open' : 'completed', (where) =>
      setAt(where ?? status)
    );
    if (!isRead) {
      router.push('/appraisals');
    }
  };
  return (
    <button type="button" onClick={onRead} className={BAR_BUTTON}>
      {isRead ? 'Put it back' : 'I have read it'}
    </button>
  );
}
