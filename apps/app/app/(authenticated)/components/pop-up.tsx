'use client';

import { glued, together } from '@/lib/words';
import {
  Dialog,
  DialogOverlay,
  DialogPortal,
  DialogPrimitive,
} from '@repo/design-system/components/ui/dialog';
import { cn } from '@repo/design-system/lib/utils';
import { XIcon } from 'lucide-react';
import {
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { onArrow } from './arrows';
import { useLayer } from './layers';
import { NoticeSpot } from './notice-spot';

/**
 * A question or a short form over the page: a sheet from the bottom on a
 * phone, where the thumb is, and a small window in the middle on a computer.
 * On a phone it can be pulled down by its top edge to put it away.
 */
export function PopUp({
  open,
  onClose,
  title,
  hint,
  footer,
  question = false,
  testId,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  hint?: ReactNode;
  /** Buttons that stay in sight while a long pop-up scrolls above them. */
  footer?: ReactNode;
  /** It wants an answer before anything else: "Are you sure?". */
  question?: boolean;
  testId?: string;
  children?: ReactNode;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const pull = usePullDown(sheet, onClose);
  useLayer(open, onClose);
  useAboveKeyboard(sheet, open);

  return (
    <Dialog open={open} onOpenChange={(now) => !now && onClose()}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          ref={sheet}
          data-slot="dialog-content"
          data-testid={testId}
          {...(question ? { role: 'alertdialog' } : {})}
          // Said outright when there is no line under the title to read.
          {...(hint ? {} : { 'aria-describedby': undefined })}
          // It is still sliding away when the second half of a double tap
          // lands, and that must not answer twice.
          onClickCapture={(e) => {
            if (!open) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onKeyDown={onArrow}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (sheet.current) {
              openedBy.set(sheet.current, opener());
              startingPlace(sheet.current).focus();
            }
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            // By now it has left the page, and `sheet` with it.
            const from = openedBy.get(e.target as Element);
            from?.focus({ preventScroll: true });
          }}
          className={cn(
            'group/sheet fixed inset-x-0 bottom-[var(--keyboard,0px)] z-50 flex max-h-[calc(92dvh-var(--keyboard,0px))] flex-col rounded-t-3xl bg-background text-foreground shadow-xl outline-none data-tight:overflow-y-auto',
            'data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fill-mode-forwards data-[state=closed]:duration-200 data-[state=open]:duration-300 data-[state=open]:ease-[cubic-bezier(0.22,1,0.36,1)]',
            'sm:-translate-x-1/2 sm:-translate-y-1/2 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[86dvh] sm:w-[min(28rem,92vw)] sm:rounded-3xl sm:border',
            'sm:data-[state=closed]:fade-out-0 sm:data-[state=open]:fade-in-0 sm:data-[state=closed]:zoom-out-95 sm:data-[state=open]:zoom-in-95 sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=closed]:duration-150 sm:data-[state=open]:duration-200'
          )}
        >
          <MindTheRoom sheet={sheet} />
          <div
            {...pull}
            className="shrink-0 touch-none px-5 pt-2.5 group-data-tight/sheet:touch-auto sm:touch-auto sm:pt-6"
          >
            <span
              aria-hidden
              className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-foreground/15 sm:hidden"
            />
            {/* Clear of Close, which comes last (below). */}
            <DialogPrimitive.Title className="min-h-10 pt-1 pr-[3.25rem] font-serif text-2xl leading-tight tracking-[-0.01em] [overflow-wrap:anywhere]">
              {title}
            </DialogPrimitive.Title>
            {hint && (
              <DialogPrimitive.Description className="mt-1 pr-10 text-base text-muted-foreground">
                {glued(hint)}
              </DialogPrimitive.Description>
            )}
          </div>
          {children && (
            <div
              className={cn(
                'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-5 group-data-tight/sheet:flex-none group-data-tight/sheet:overflow-visible',
                footer ? 'pb-5' : SAFE_BOTTOM
              )}
            >
              <Glide>{children}</Glide>
            </div>
          )}
          {footer && (
            <div
              className={cn(
                'flex shrink-0 flex-wrap gap-2 bg-background px-5 group-data-tight/sheet:sticky group-data-tight/sheet:bottom-0 sm:rounded-b-3xl',
                children ? 'border-t pt-3' : 'pt-5',
                SAFE_BOTTOM
              )}
            >
              {footer}
            </div>
          )}
          {/* In the corner, and after the answers: Tab goes to those first. */}
          <DialogPrimitive.Close
            aria-label="Close"
            data-close
            data-press
            className="absolute top-7 right-5 flex size-10 items-center justify-center rounded-full bg-secondary text-muted-foreground hover:bg-accent hover:text-foreground sm:top-6"
          >
            <XIcon aria-hidden className="size-5" />
          </DialogPrimitive.Close>
          {/* What is said while it is open stands over it, not behind. */}
          {open && (
            <NoticeSpot
              level="pop-up"
              className="fixed inset-x-3 top-[calc(var(--safe-top)+0.5rem)] sm:absolute sm:inset-x-0 sm:top-auto sm:bottom-full sm:mb-3"
            />
          )}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

/**
 * Where the keyboard goes when it opens. On a computer a form starts in its
 * first box, ready to type. Anywhere else it is the pop-up itself: the question
 * is read out, Tab goes to the first answer, and a phone's keyboard does not
 * jump up over what you came to read.
 */
function startingPlace(sheet: HTMLElement): HTMLElement {
  const typing = window.matchMedia('(hover: hover) and (pointer: fine)');
  const box = sheet.querySelector<HTMLElement>(
    'form :is(input:not([type=hidden], [type=file]), textarea, select)'
  );
  return (typing.matches && box) || sheet;
}

/** What had the keyboard when each one opened, to give it back at the end. */
const openedBy = new WeakMap<Element, HTMLElement | null>();

/**
 * The button that is opening a pop-up. When an answer in a menu, or in a
 * pop-up that is closing, opens the next one, it is the button before that.
 */
function opener(): HTMLElement | null {
  const el = document.activeElement as HTMLElement | null;
  const menu = el?.closest('[role="menu"]')?.getAttribute('aria-labelledby');
  if (menu) {
    return document.getElementById(menu);
  }
  const last = el?.closest('[data-slot="dialog-content"][data-state="closed"]');
  return last ? (openedBy.get(last) ?? null) : el;
}

/** Clear of the line at the foot of an iPhone. */
const SAFE_BOTTOM = 'pb-[max(1.25rem,env(safe-area-inset-bottom))]';

/** Glides to its new height when what is inside changes, instead of jumping. */
function Glide({ children }: { children: ReactNode }) {
  const inside = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const el = inside.current;
    if (!el) {
      return;
    }
    const watch = new ResizeObserver(() => setHeight(el.offsetHeight));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    // The margin is room for the ring round whatever has the keyboard.
    <div
      style={{ height }}
      className="-m-1 overflow-hidden transition-[height] duration-[220ms]"
    >
      <div ref={inside} className="flex flex-col gap-5 p-1">
        {children}
      </div>
    </div>
  );
}

/** The most of the screen its heading and buttons may take, before it is tight. */
const FIXED_PART = 0.5;

/**
 * With very large text, or on a tiny screen, the heading and the buttons can
 * fill the sheet and leave nothing in between. Then all of it scrolls, and
 * only the buttons stay put. Inside the sheet, so it starts when that is there.
 */
function MindTheRoom({ sheet }: { sheet: { current: HTMLElement | null } }) {
  useEffect(() => {
    const el = sheet.current;
    if (!el) {
      return;
    }
    const look = () => {
      const [head, ...rest] = el.querySelectorAll<HTMLElement>(
        ':scope > :not([data-notice-spot], [data-close])'
      );
      const buttons = rest.length > 1 ? rest.at(-1) : undefined;
      const fixed = (head?.offsetHeight ?? 0) + (buttons?.offsetHeight ?? 0);
      el.toggleAttribute('data-tight', fixed > window.innerHeight * FIXED_PART);
    };
    const watch = new ResizeObserver(look);
    for (const part of [el, ...el.children]) {
      watch.observe(part);
    }
    return () => watch.disconnect();
  }, [sheet]);
  return null;
}

const LET_GO_PX = 90;
/** A quick flick closes it from anywhere: pixels a millisecond. */
const FLICK = 0.5;

/** Follows the finger down, then closes or springs back. */
function usePullDown(
  sheet: { current: HTMLElement | null },
  onClose: () => void
) {
  const from = useRef<{ y: number; at: number } | null>(null);
  const by = (px: number, spring: boolean) => {
    const el = sheet.current;
    if (el) {
      el.style.transition = spring ? 'translate 200ms ease-out' : 'none';
      el.style.translate = px > 0 ? `0 ${px}px` : '';
    }
  };
  const end = (e: PointerEvent) => {
    if (!from.current) {
      return;
    }
    const px = e.clientY - from.current.y;
    const speed = px / Math.max(1, performance.now() - from.current.at);
    from.current = null;
    if (
      e.type === 'pointerup' &&
      (px > LET_GO_PX || (px > 24 && speed > FLICK))
    ) {
      onClose();
    } else {
      by(0, true);
    }
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      const onButton = (e.target as HTMLElement).closest('button');
      const scrolls = sheet.current?.hasAttribute('data-tight');
      if (e.pointerType === 'mouse' || onButton || scrolls) {
        return;
      }
      from.current = { y: e.clientY, at: performance.now() };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      if (from.current) {
        by(e.clientY - from.current.y, false);
      }
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
}

/** Phones slide the keyboard over the page. This lifts the sheet clear. */
function useAboveKeyboard(
  sheet: { current: HTMLElement | null },
  open: boolean
) {
  useEffect(() => {
    const view = window.visualViewport;
    if (!(open && view)) {
      return;
    }
    const lift = () => {
      const covered = window.innerHeight - view.height - view.offsetTop;
      sheet.current?.style.setProperty(
        '--keyboard',
        `${covered > 80 ? Math.round(covered) : 0}px`
      );
    };
    view.addEventListener('resize', lift);
    view.addEventListener('scroll', lift);
    return () => {
      view.removeEventListener('resize', lift);
      view.removeEventListener('scroll', lift);
    };
  }, [open, sheet]);
}

const CHOICE =
  'flex min-h-16 w-full items-center gap-4 rounded-2xl border bg-card px-4 py-2.5 text-left hover:bg-accent/60 active:bg-accent aria-expanded:border-link aria-expanded:ring-1 aria-expanded:ring-link';

/** An answer with an address of ours is a file. Our pages open in code. */
export const isFile = (href: string) => href.startsWith('/') || undefined;

/** One answer to tap: big, with words, never an icon alone. */
export function Choice({
  icon: Icon,
  title,
  hint,
  href,
  onClick,
  open,
}: {
  icon?: typeof XIcon;
  title: string;
  hint?: string;
  /** For an answer the phone does by itself: ring a number, get a file. */
  href?: string;
  onClick: () => void;
  /** For an answer that opens something under it: is it open now? */
  open?: boolean;
}) {
  const words = (
    <>
      {Icon && <Icon aria-hidden className="size-6 shrink-0 text-link" />}
      <span className="min-w-0">
        <span className="block font-semibold text-base leading-snug">
          {together(title)}
        </span>
        {hint && (
          <span className="block text-muted-foreground text-sm leading-snug">
            {together(hint)}
          </span>
        )}
      </span>
    </>
  );
  return href ? (
    <a
      href={href}
      download={isFile(href)}
      data-press
      data-answer
      onClick={onClick}
      className={CHOICE}
    >
      {words}
    </a>
  ) : (
    <button
      type="button"
      data-press
      data-answer
      aria-expanded={open}
      onClick={onClick}
      className={CHOICE}
    >
      {words}
    </button>
  );
}
