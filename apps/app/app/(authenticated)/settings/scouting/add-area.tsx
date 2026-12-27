'use client';

import { cn } from '@repo/design-system/lib/utils';
import { type KeyboardEvent, useEffect, useId, useState } from 'react';
import { buttonStyle } from '../../components/seller/button-style';
import type { Place } from './area-search';

const TYPING_MS = 200;

/** Places like what has been typed. Null while we are still asking. */
function usePlaces(typed: string): Place[] | null {
  const [found, setFound] = useState<{ q: string; places: Place[] }>();
  const q = typed.trim();
  useEffect(() => {
    if (q.length < 2) {
      return;
    }
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      const places = await fetch(`/api/areas?q=${encodeURIComponent(q)}`, {
        signal: stop.signal,
      })
        .then(async (r) => (r.ok ? (await r.json()).places : []))
        .catch(() => []);
      if (!stop.signal.aborted) {
        setFound({ q, places });
      }
    }, TYPING_MS);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [q]);
  return found?.q === q ? found.places : null;
}

/**
 * Where else should the scout look? Type a town or a postcode, and pick from
 * the places we know. A postcode we do not list can be added as it is.
 */
export function AddArea({
  busy,
  onAdd,
}: {
  /** A place is being added now. */
  busy: boolean;
  onAdd: (place: Place | string) => void;
}) {
  const id = useId();
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const places = usePlaces(typed);
  const shown = open && typed.trim().length >= 2 && !!places?.length;

  const add = (place: Place | string) => {
    if (typeof place === 'string' && !place.trim()) {
      return;
    }
    setTyped('');
    setOpen(false);
    setAt(-1);
    onAdd(place);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!shown || !places) {
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const by = e.key === 'ArrowDown' ? 1 : -1;
      setAt((was) => Math.min(places.length - 1, Math.max(-1, was + by)));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <form
      className="relative flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        add((shown && places?.[at]) || typed);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <div className="min-w-[min(100%,14rem)] flex-1">
        <label htmlFor={id} className="mb-1.5 block font-medium text-sm">
          Add a town or a postcode
        </label>
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          autoCapitalize="words"
          aria-autocomplete="list"
          aria-expanded={shown}
          aria-controls={`${id}-list`}
          aria-activedescendant={shown && at >= 0 ? `${id}-${at}` : undefined}
          placeholder="Canterbury, or CT1"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setOpen(true);
            setAt(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="field"
        />
        {shown && (
          <ul
            id={`${id}-list`}
            // biome-ignore lint/a11y/useSemanticElements: a <select> cannot be typed in
            role="listbox"
            aria-label="Places"
            className="absolute inset-x-0 top-full z-20 mt-2 animate-appear overflow-hidden rounded-2xl border bg-popover py-1.5 text-popover-foreground shadow-lg"
          >
            {places.map((place, i) => (
              <li
                key={place.district}
                id={`${id}-${i}`}
                // biome-ignore lint/a11y/useSemanticElements: see the list
                role="option"
                aria-selected={i === at}
                // On press, not on click: the box would lose the keyboard
                // first, and the list would be gone before the tap landed.
                onPointerDown={(e) => {
                  e.preventDefault();
                  add(place);
                }}
                onPointerMove={() => setAt(i)}
                className={cn(
                  'flex min-h-12 cursor-pointer items-center justify-between gap-3 px-5 py-2.5',
                  i === at && 'bg-accent'
                )}
              >
                <span className="max-w-[72%] flex-none truncate font-medium">
                  {place.label}
                </span>
                {place.label !== place.district && (
                  <span className="min-w-0 truncate text-muted-foreground text-sm">
                    {place.county
                      ? `${place.county}, ${place.district}`
                      : place.district}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="submit"
        disabled={busy || !typed.trim()}
        className={cn(buttonStyle(true), 'flex-none self-end px-5')}
      >
        {busy ? 'Checking…' : 'Add it'}
      </button>
    </form>
  );
}
