import { glued } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import { ChevronRightIcon, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** One line that opens a page, and says how that thing stands. */
export function LinkRow({
  href,
  icon: Icon,
  title,
  look = false,
  children,
}: {
  href: string;
  icon?: LucideIcon;
  title: ReactNode;
  /** There is something in there for a person to do. */
  look?: boolean;
  /** The line under the title. */
  children?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-[4.25rem] items-center gap-4 border-t px-5 py-3 outline-offset-[-3px] first:border-t-0 hover:bg-accent/50 active:bg-accent"
    >
      {Icon && (
        <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      )}
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <span className="block font-semibold text-base leading-snug">
          {glued(title)}
        </span>
        {children && (
          <span
            className={cn(
              'block text-sm leading-snug',
              look ? 'font-medium text-warn-ink' : 'text-muted-foreground'
            )}
          >
            {glued(children)}
          </span>
        )}
      </span>
      <ChevronRightIcon
        aria-hidden
        className="size-5 shrink-0 text-muted-foreground"
      />
    </Link>
  );
}
