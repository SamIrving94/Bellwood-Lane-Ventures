'use client';

import { timeToValue } from '@/lib/batch/words';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useLookAgain } from '../../components/look-again';
import { Panel } from '../../components/page-frame';
import { buttonStyle } from '../../components/seller/button-style';
import { useValuing, valueList } from './value-job';

type List = { id: string; all: number; done: number };

/** The list fills in as each one comes back. */
function useFreshAsItGoes(now: number | null) {
  const lookAgain = useLookAgain();
  const last = useRef(now);
  useEffect(() => {
    if (last.current !== now) {
      last.current = now;
      lookAgain();
    }
  }, [now, lookAgain]);
}

/** What is left to value, and the button that does it. */
export function ValueThem({ list }: { list: List }) {
  const going = useValuing(list.id);
  const router = useRouter();
  useFreshAsItGoes(going);
  const { all } = list;
  const done = Math.max(going ?? 0, list.done);
  const left = all - done;
  if (left === 0 && going === null) {
    return null;
  }
  return (
    <Panel className="flex flex-col gap-4">
      <div role="status">
        <p className="font-semibold text-lg">
          {going === null
            ? `${left} home${left === 1 ? '' : 's'} to value`
            : `Looked at ${done} of ${all}`}
        </p>
        <p className="text-muted-foreground">
          {going === null
            ? `Each one is a few paid searches, so check the list below first. It takes ${timeToValue(left)}.`
            : `${left === 0 ? 'Nearly done.' : `It needs ${timeToValue(left)} more.`} You can use the rest of the app, but keep Kept open.`}
        </p>
      </div>
      {going === null ? (
        <button
          type="button"
          onClick={() => valueList(list, router.push)}
          className={`${buttonStyle(true)} px-5 sm:self-start`}
        >
          {list.done === 0 ? 'Value them' : 'Carry on'}
        </button>
      ) : (
        <div
          role="progressbar"
          aria-label="Homes looked at"
          aria-valuemin={0}
          aria-valuemax={all}
          aria-valuenow={done}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${Math.max(3, (done / all) * 100)}%` }}
          />
        </div>
      )}
    </Panel>
  );
}

/** For the ones that went wrong in a way that could come right. */
export function TryAgain({ list, count }: { list: List; count: number }) {
  const going = useValuing(list.id) !== null;
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={going}
      onClick={() =>
        valueList({ ...list, done: list.done - count }, router.push, true)
      }
      className={`${buttonStyle(false)} mt-4 px-5`}
    >
      {going
        ? 'Trying…'
        : `Try ${count === 1 ? 'that one' : `those ${count}`} again`}
    </button>
  );
}
