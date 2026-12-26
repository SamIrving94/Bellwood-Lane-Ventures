'use client';

import { useRef, useState } from 'react';
import { thenLookAgain } from './look-again';
import { tell, tryingAgain } from './notice';
import { sayNotSaved, tried } from './saving';

/**
 * Saying what we are doing with something on a list: keep it, watch it, pass.
 * It shows on the tap, is saved behind it, and can be undone.
 */

/** Null: where the database has it. */
export type Show<S> = (at: S | null) => void;

/** What it is, for the words after: "12 Mill Lane". */
type Item<S> = { id: string; status: S; name?: string };

export function decider<S extends string>(
  save: (id: string, to: S) => Promise<unknown>,
  /** "Done.", or words with its name in: a list moves on under the finger. */
  said: Record<S, string | ((name: string) => string)>
) {
  return async function decide(
    item: Item<S>,
    to: S,
    show: Show<S>,
    onSaved?: () => void,
    onUndone?: () => void
  ): Promise<void> {
    const undo = async () => {
      show(item.status);
      const r = await tried(() => save(item.id, item.status));
      if (r.ok) {
        onSaved?.();
        onUndone?.();
        tell('Put back as it was.');
      } else {
        show(to);
        sayNotSaved(r, undo, item.id);
      }
    };
    show(to);
    tryingAgain(item.id);
    const r = await tried(() => save(item.id, to));
    if (!r.ok) {
      show(null);
      const again = () => decide(item, to, show, onSaved, onUndone);
      sayNotSaved(r, again, item.id);
      return;
    }
    onSaved?.();
    const words = said[to];
    tell(typeof words === 'string' ? words : words(item.name ?? 'That one'), {
      action: { label: 'Undo', onClick: thenLookAgain(undo) },
    });
  };
}

/** Where each one was put, until the database says the same. */
export function useMoved<S extends string>(
  items: readonly { id: string; status: S }[]
) {
  const [moved, setMoved] = useState<ReadonlyMap<string, S>>(() => new Map());
  const saved = useRef(new Set<string>());
  const [list, setList] = useState(items);
  if (list !== items) {
    setList(items);
    const left = new Map(moved);
    for (const id of saved.current) {
      left.delete(id);
    }
    saved.current.clear();
    setMoved(left);
  }
  return {
    at: (item: { id: string; status: S }): S =>
      moved.get(item.id) ?? item.status,
    put: (id: string, to: S | null) => {
      saved.current.delete(id);
      setMoved((was) => {
        const next = new Map(was);
        if (to) {
          next.set(id, to);
        } else {
          next.delete(id);
        }
        return next;
      });
    },
    onSaved: (id: string) => {
      saved.current.add(id);
    },
  };
}

/** A keyboard goes on from where the last card was, not back to the top. */
export function focusCard(root: HTMLElement | null, index: number) {
  const cards = root?.querySelectorAll<HTMLElement>(
    'li[data-card] > :is(a, button):first-child, li[data-card] > details > summary'
  );
  cards?.[Math.min(index, cards.length - 1)]?.focus();
}
