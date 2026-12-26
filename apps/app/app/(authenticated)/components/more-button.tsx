'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import { cn } from '@repo/design-system/lib/utils';
import { EllipsisIcon, type LucideIcon } from 'lucide-react';
import {
  type ComponentProps,
  Fragment,
  type ReactNode,
  useState,
  useSyncExternalStore,
} from 'react';
import { Choice, PopUp, isFile } from './pop-up';

/**
 * The three dots: what else can be done with this one. For what is needed now
 * and then, so the page keeps only the buttons that matter every time. A menu
 * beside the button for a mouse, a sheet of big answers for a thumb.
 */

export type MoreItem = {
  icon: LucideIcon;
  title: string;
  /** Only on the sheet, where there is room. */
  hint?: string;
  /** For what the phone does by itself: a call, or a file to download. */
  href?: string;
  onPick: () => void;
  /** Starts a new part of the menu. */
  apart?: boolean;
};

const MOUSE = '(hover: hover) and (pointer: fine)';

const watchMouse = (changed: () => void) => {
  const query = window.matchMedia(MOUSE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

const useMouse = () =>
  useSyncExternalStore(
    watchMouse,
    () => window.matchMedia(MOUSE).matches,
    () => false
  );

function Dots({ className, ...button }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      data-press
      {...button}
      className={cn(
        'flex size-[44px] shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground',
        className
      )}
    >
      <EllipsisIcon aria-hidden className="size-[20px]" />
    </button>
  );
}

type Props = {
  /** Said out loud: "More for Hazel Finch". */
  label: string;
  title: string;
  hint?: ReactNode;
  className?: string;
  items: MoreItem[];
};

function Menu({ label, className, items }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Dots aria-label={label} className={className} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        // The pop-up that an answer opens takes the keyboard, not the dots.
        onCloseAutoFocus={(e) => e.preventDefault()}
        className="min-w-[min(13rem,80vw)] rounded-xl p-1.5 shadow-lg"
      >
        {items.map((item, i) => (
          <Fragment key={item.title}>
            {item.apart && i > 0 && <DropdownMenuSeparator />}
            <DropdownMenuItem
              asChild={item.href !== undefined}
              onSelect={item.onPick}
              className="min-h-10 gap-3 rounded-lg px-3 text-base"
            >
              {item.href ? (
                <a href={item.href} download={isFile(item.href)}>
                  <item.icon aria-hidden className="size-[1.125rem]" />
                  {item.title}
                </a>
              ) : (
                <>
                  <item.icon aria-hidden className="size-[1.125rem]" />
                  {item.title}
                </>
              )}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Sheet({ label, title, hint, className, items }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Dots
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={className}
      />
      <PopUp
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        hint={hint}
      >
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <Choice
              key={item.title}
              icon={item.icon}
              title={item.title}
              hint={item.hint}
              href={item.href}
              onClick={() => {
                setOpen(false);
                item.onPick();
              }}
            />
          ))}
        </div>
      </PopUp>
    </>
  );
}

export function MoreButton(props: Props) {
  return useMouse() ? <Menu {...props} /> : <Sheet {...props} />;
}
