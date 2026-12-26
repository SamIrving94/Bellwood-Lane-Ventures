'use client';

import { type Diary, EMPTY_DIARY } from '@/lib/next-step-choices';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';

/**
 * The number of sellers who need a person, and who is on their way off the
 * list this second. A tap shows at once: the row goes, the number drops, the
 * badge follows. The save happens behind it, and puts them back if it fails.
 *
 * Plain state and not useOptimistic on purpose. That needs a transition, and
 * while one is waiting React holds back every other one, so a tap on a link
 * would do nothing until a slow save had finished.
 */

/** `leaving`: gone from the list. `busy`: saving, and they may stay on it. */
export type Going = 'leaving' | 'busy';

type Needs = {
  /** THE number, already without anyone on their way off the list. */
  count: number;
  /** How many are on their way off it. */
  leaving: number;
  going: ReadonlyMap<string, Going>;
  start: (dealId: string, how: Going) => void;
  /** The server has it. They stay hidden until its new list is here. */
  saved: (dealId: string) => void;
  /** It failed, or was undone: they are on the list again, and open. */
  putBack: (dealId: string) => void;
  /** The last one put back. A new object each time. */
  back: { dealId: string } | null;
  /** What a new date has to fit round. */
  diary: Diary;
};

const NOBODY: ReadonlyMap<string, Going> = new Map();

const NeedsContext = createContext<Needs>({
  count: 0,
  leaving: 0,
  going: NOBODY,
  start: () => undefined,
  saved: () => undefined,
  putBack: () => undefined,
  back: null,
  diary: EMPTY_DIARY,
});

export const useNeeds = () => useContext(NeedsContext);

/** The new list nearly always comes with the answer. This is for when not. */
const GIVE_UP_WAITING_MS = 1500;

const without = (
  map: ReadonlyMap<string, Going>,
  ids: Iterable<string>
): ReadonlyMap<string, Going> => {
  const next = new Map(map);
  for (const id of ids) {
    next.delete(id);
  }
  return next.size === map.size ? map : next;
};

export function NeedsProvider({
  count,
  ids,
  diary,
  children,
}: {
  count: number;
  /** Who is on the list. A new array means the server has read it again. */
  ids: string[];
  diary: Diary;
  children: ReactNode;
}) {
  const [going, setGoing] = useState(NOBODY);
  const [back, setBack] = useState<Needs['back']>(null);
  const done = useRef(new Set<string>());
  const [list, setList] = useState(ids);

  if (list !== ids) {
    setList(ids);
    setGoing((now) => without(now, done.current));
  }

  const drop = useCallback((dealId: string) => {
    done.current.delete(dealId);
    setGoing((now) => without(now, [dealId]));
  }, []);
  const putBack = useCallback(
    (dealId: string) => {
      drop(dealId);
      setBack({ dealId });
    },
    [drop]
  );
  const start = useCallback((dealId: string, how: Going) => {
    done.current.delete(dealId);
    setGoing((now) => new Map(now).set(dealId, how));
  }, []);
  const saved = useCallback(
    (dealId: string) => {
      done.current.add(dealId);
      setTimeout(() => {
        // Not if they were tapped again since: that save is still out.
        if (done.current.has(dealId)) {
          drop(dealId);
        }
      }, GIVE_UP_WAITING_MS);
    },
    [drop]
  );

  const value = useMemo(() => {
    const onList = new Set(ids);
    const leaving = [...going].filter(
      ([id, how]) => how === 'leaving' && onList.has(id)
    ).length;
    return {
      count: Math.max(0, count - leaving),
      leaving,
      going,
      start,
      saved,
      putBack,
      back,
      diary,
    };
  }, [count, ids, going, start, saved, putBack, back, diary]);

  return (
    <NeedsContext.Provider value={value}>{children}</NeedsContext.Provider>
  );
}
