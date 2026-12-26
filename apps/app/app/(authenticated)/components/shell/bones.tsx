import { cn } from '@repo/design-system/lib/utils';
import { Panel } from '../page-frame';

/** The grey shapes that stand in for what is on its way. */
export const Bone = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn('block animate-shimmer rounded-md bg-muted', className)}
  />
);

const WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2', 'w-1/3', 'w-3/5', 'w-2/5'];

export function RowBones({ rows = 6 }: { rows?: number }) {
  return (
    <Panel flush>
      <ul className="divide-y">
        {WIDTHS.concat(WIDTHS)
          .slice(0, rows)
          .map((width, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of shapes
            <li key={i} className="space-y-2.5 px-4 py-4">
              <Bone className={cn('h-4', width)} />
              <Bone className="h-3.5 w-4/5" />
            </li>
          ))}
      </ul>
    </Panel>
  );
}

/** Lines on the page itself, as on Home: a picture, a name, what is new. */
export function LineBones({
  rows = 6,
  pictures = true,
}: { rows?: number; pictures?: boolean }) {
  return (
    <ul className={cn('divide-y', !pictures && 'border-y')}>
      {WIDTHS.concat(WIDTHS)
        .slice(0, rows)
        .map((width, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of shapes
          <li key={i} className="flex items-center gap-3 py-3.5">
            {pictures && <Bone className="size-10 shrink-0 rounded-full" />}
            <span className="flex-1 space-y-2">
              <Bone className={cn('h-4', width)} />
              {pictures && <Bone className="h-3.5 w-4/5" />}
            </span>
          </li>
        ))}
    </ul>
  );
}

/** The same, said out loud. */
export const Loading = () => <output className="sr-only">Loading</output>;
