'use client';

import { type Way, writeDraft } from './drafts';

/** Puts words that never arrived back in the box, to change or send again. */
export function AgainButton({
  path,
  way,
  body,
}: { path: string; way: Way; body: string }) {
  return (
    <button
      type="button"
      onClick={() => writeDraft(path, { way, body })}
      className="-mr-2.5 min-h-11 rounded-xl px-3 font-semibold text-link text-sm hover:bg-accent"
    >
      Write it again
    </button>
  );
}
