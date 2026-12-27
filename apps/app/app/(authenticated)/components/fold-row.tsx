import { glued, together } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import { ChevronDownIcon, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * One line that says how something stands, and opens to show the rest. A
 * `<details>`, so it opens before any script has loaded, a keyboard can use
 * it, and "find on this page" looks inside it. Rows go in a `Panel flush`.
 */
export function FoldRow({
  id,
  icon: Icon,
  title,
  status,
  look = false,
  open = false,
  children,
}: {
  /** For a link straight to it (`/deals/…#legal`). */
  id?: string;
  icon?: LucideIcon;
  title: string;
  /** How it stands, without opening it: "3 of 12 done". */
  status?: ReactNode;
  /** There is something in here for a person to do. */
  look?: boolean;
  /** Starts open. After that it is up to whoever is reading. */
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      id={id}
      data-fold
      open={open}
      className="group/fold scroll-mt-14 border-t first:border-t-0"
    >
      <summary className="flex min-h-[4.25rem] cursor-pointer list-none items-center gap-4 px-5 py-3 outline-offset-[-3px] hover:bg-accent/50 active:bg-accent [&::-webkit-details-marker]:hidden">
        {Icon && (
          <Icon
            aria-hidden
            className="size-5 shrink-0 text-muted-foreground transition-colors group-open/fold:text-link"
          />
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-base leading-snug">
            {together(title)}
          </span>
          {status && (
            <span
              className={cn(
                'block text-sm leading-snug',
                look ? 'font-medium text-warn-ink' : 'text-muted-foreground'
              )}
            >
              {glued(status)}
            </span>
          )}
        </span>
        <ChevronDownIcon
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open/fold:rotate-180"
        />
      </summary>
      <div className="px-5 pt-1 pb-6">{children}</div>
    </details>
  );
}
