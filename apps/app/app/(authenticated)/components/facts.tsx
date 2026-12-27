import type { Fact } from '@/lib/scout-facts';
import { together } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';

/** Longer than this it is something to read, so it gets the whole line. */
const LONG = 60;

/**
 * What is known, one line each: what it is on the left, the answer beside it.
 * The answers all start at the same place, so an eye can run down them.
 */
export function Facts({
  facts,
  className,
}: { facts: Fact[]; className?: string }) {
  return (
    <dl
      className={cn(
        'grid grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-5',
        className
      )}
    >
      {facts.map((f) => (
        <div
          key={f.label}
          className={cn(
            'col-span-2 border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0',
            f.value.length <= LONG && 'grid grid-cols-subgrid'
          )}
        >
          <dt className="text-muted-foreground">{f.label}</dt>
          <dd
            className={cn(
              'font-medium [overflow-wrap:anywhere]',
              f.warn && 'text-warn-ink'
            )}
          >
            {together(f.value)}
            {f.note && (
              <span
                className={cn(
                  'block font-normal text-sm',
                  !f.warn && 'text-muted-foreground'
                )}
              >
                {together(f.note)}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
