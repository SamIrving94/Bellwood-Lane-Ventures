'use client';

import { enrichLeadById } from '@/app/actions/leads/enrich';
import { useSave } from '../../components/saving';
import {
  QUIET_BUTTON,
  buttonStyle,
} from '../../components/seller/button-style';

/**
 * Has Kept value the home, or value it again. It looks at the homes sold
 * nearby, its size and the photo, which takes about half a minute; the page
 * stays usable meanwhile.
 */
export function WorkItOut({
  id,
  again = false,
}: { id: string; again?: boolean }) {
  const { busy, save } = useSave();
  const start = () =>
    save(() => enrichLeadById(id), {
      say: ({ figure }) =>
        figure ? 'Worked out.' : 'No sold homes to stand on, so no figure.',
    });
  return (
    <div className={again ? 'contents' : 'flex flex-col gap-3'}>
      {busy ? (
        <div role="status" className="w-full max-w-sm py-2 text-sm">
          <p className="font-medium">Looking at homes sold nearby…</p>
          <p className="text-muted-foreground">
            About half a minute. You can carry on reading.
          </p>
          <span
            aria-hidden
            className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-muted motion-reduce:hidden"
          >
            <span className="block h-full origin-left animate-fill rounded-full bg-primary" />
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={start}
          className={
            again
              ? `${QUIET_BUTTON} -mx-2`
              : `${buttonStyle(true)} self-start px-6`
          }
        >
          {again ? 'Work it out again' : 'Work out what it is worth'}
        </button>
      )}
    </div>
  );
}
