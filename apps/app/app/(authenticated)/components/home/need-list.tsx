'use client';

import type { NeedKind, WroteBy } from '@/lib/needs-you';
import {
  type SellerCardData,
  type UnknownCardData,
  dialable,
} from '@/lib/seller-people';
import { glued, together } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import {
  CalendarClockIcon,
  ChevronRightIcon,
  FileTextIcon,
  HourglassIcon,
  Loader2Icon,
  type LucideIcon,
  MailIcon,
  MessageSquareIcon,
  PhoneIcon,
  PhoneIncomingIcon,
  PhoneMissedIcon,
  UserRoundPlusIcon,
} from 'lucide-react';
import Link from 'next/link';
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Fold } from '../fold';
import { SellerLink } from '../person/seller-link';
import { buttonStyle } from '../seller/button-style';
import { type Going, useNeeds } from '../seller/needs-context';
import { useOnScreen } from '../seller/on-screen';
import { SellerButtons } from '../seller/seller-buttons';
import {
  type Gentle,
  type GentleGroup,
  isMoving,
  mergeGroups,
  settledGroups,
  withoutGone,
} from './gentle-rows';
import { type Picked, openRow } from './open-row';

/**
 * Everyone who needs a person now, as one calm list. One seller is open, with
 * what they said and what to do about it. The rest are a line each. Deal with
 * one and their row folds away, and the next one opens.
 *
 * The lines lie on the page itself. Only the open one is a card, lifted off
 * it, so there is never a doubt which seller the buttons are for.
 */

export type ListRow =
  | { type: 'seller'; id: string; seller: SellerCardData }
  | { type: 'number'; id: string; number: UnknownCardData };

export type ListGroup = { key: string; label: string; rows: ListRow[] };

/** Every row's margin, open or not. */
const INSET = 'px-2.5 md:px-4';

/** This many of a group show. The rest are one tap away. */
const SHOW = 8;
/** "Show 1 more" takes as much room as the one it hides. */
const WORTH_HIDING = 3;

/**
 * The seller who was open, and the list then, for coming back from their
 * conversation. In memory only: a reload starts at the top again.
 */
let left: { picked: Picked; order: string[] } = {
  picked: undefined,
  order: [],
};

function useOpenRow(order: string[]) {
  const { back } = useNeeds();
  const [picked, setPicked] = useState<Picked>(() => left.picked);
  const [shownBack, setShownBack] = useState(back);
  const before = useRef(left.order);

  // Undone, or not saved: open them again, once they are on the list.
  if (back && back !== shownBack && order.includes(back.dealId)) {
    setShownBack(back);
    setPicked(back.dealId);
  }
  const open = openRow(picked, before.current, order);

  // Pinned once shown, so a new enquiry landing on top cannot close the one
  // being read.
  useEffect(() => {
    before.current = order;
    if (picked !== null) {
      setPicked(open ?? undefined);
    }
    left = { picked: picked === null ? null : (open ?? undefined), order };
  });

  return {
    open,
    toggle: (id: string) => setPicked(open === id ? null : id),
  };
}

/** The rows to draw, with those that come and go doing so gently. */
function useGentle(groups: ListGroup[]): GentleGroup<ListRow>[] {
  const [was, setWas] = useState(groups);
  const [shown, setShown] = useState(() => settledGroups(groups));
  if (was !== groups) {
    setWas(groups);
    setShown(mergeGroups(shown, groups));
  }
  const moving = isMoving(shown);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another change starts the wait again
  useEffect(() => {
    if (moving) {
      const done = setTimeout(() => setShown(withoutGone), MOVING_MS);
      return () => clearTimeout(done);
    }
  }, [moving, was]);
  return shown;
}

const headOf = (id: string) =>
  document.querySelector<HTMLElement>(`[data-row-head="${CSS.escape(id)}"]`);

/** Longer than a row takes to fold away (fold.tsx). */
const MOVING_MS = 300;
/** Clear of the bar at the top of the page. */
const BAR_PX = 72;
/** A notice on two lines, and the air round it. */
const NOTICE_PX = 92;

/** From the bar at the top to where notices stand at the bottom. */
function roomFor(notice: boolean) {
  const html = document.documentElement;
  const spot = document.querySelector('[data-notice-spot=bottom]');
  const floor = spot?.getBoundingClientRect().bottom ?? window.innerHeight;
  const strip = Number.parseFloat(html.style.getPropertyValue('--strip'));
  return {
    top: BAR_PX + (strip || 0),
    bottom: floor - (notice ? NOTICE_PX : 0),
  };
}

/** How tall it is with everything out, also while it is still opening. */
function openHeight(head: HTMLElement) {
  const inside = document.getElementById(
    head.getAttribute('aria-controls') ?? ''
  );
  return head.offsetHeight + (inside?.firstElementChild?.scrollHeight ?? 0);
}

/** What is above it and on its way out, as tall as it still is. */
function leavingAbove(head: HTMLElement) {
  const list = head.closest('[data-need-list]');
  return [...(list?.querySelectorAll<HTMLElement>('[inert]') ?? [])]
    .filter(
      (el) =>
        el.compareDocumentPosition(head) & Node.DOCUMENT_POSITION_FOLLOWING &&
        !el.parentElement?.closest('[inert]')
    )
    .reduce((px, el) => px + el.offsetHeight, 0);
}

/**
 * Rows above are folding while this one opens. Without this the name that was
 * tapped slides off the top of the screen, and has to be found again.
 *
 * The one that opens by itself only moves if it would end up off the screen.
 * It leaves room under it for "Fiona is booked. Undo", so that never lies over
 * the buttons they need next.
 */
function keepInSight(head: HTMLElement, tapped: boolean) {
  const start = head.getBoundingClientRect().top;
  const from = performance.now();
  let last = from;
  const step = () => {
    const now = performance.now();
    const { top } = head.getBoundingClientRect();
    const room = roomFor(!tapped);
    const lowest = Math.max(room.top, room.bottom - openHeight(head));
    const at = tapped ? top : top - leavingAbove(head);
    const want = tapped
      ? Math.max(room.top, Math.min(start, lowest))
      : Math.max(room.top, Math.min(at, lowest));
    // Under the finger it holds still. By itself it glides, with the rows.
    const part = tapped
      ? 1
      : Math.min(1, (now - last) / Math.max(1, from + MOVING_MS - last));
    last = now;
    if (Math.abs(at - want) > 0.5) {
      window.scrollBy({ top: (at - want) * part, behavior: 'instant' });
    }
    if (now < from + MOVING_MS) {
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}

/**
 * The next row opened by itself: keep it, and the keyboard, on screen. Or they
 * were rung and stay on the list ("The offer is still to send"): there is no
 * next row, and a notice is on its way over their buttons.
 */
function useCarryOn(
  open: string | null,
  stays: boolean,
  tapped: { current: string | null }
) {
  const was = useRef(open);
  useEffect(() => {
    const head = stays && open && headOf(open);
    if (head) {
      keepInSight(head, false);
    }
  }, [open, stays]);
  useEffect(() => {
    if (open === was.current) {
      return;
    }
    was.current = open;
    const head = open && headOf(open);
    if (!head || tapped.current === open) {
      return;
    }
    keepInSight(head, false);
    const wait = setTimeout(() => {
      const on = document.activeElement;
      if (!on || on === document.body || on.closest('[inert]')) {
        head.focus({ preventScroll: true });
      }
    }, MOVING_MS);
    return () => clearTimeout(wait);
  }, [open, tapped]);
}

/** Up and down move between the names. */
function onArrows(e: KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  const on = (e.target as HTMLElement).closest('[data-row-head]');
  if (!(step && on)) {
    return;
  }
  const heads = [
    ...e.currentTarget.querySelectorAll<HTMLElement>(
      '[data-row-head]:not([inert] [data-row-head])'
    ),
  ];
  const to = heads[heads.indexOf(on as HTMLElement) + step];
  if (to) {
    e.preventDefault();
    to.focus();
  }
}

export function NeedList({
  groups,
  empty,
}: {
  groups: ListGroup[];
  /** What to say once the last one is dealt with. */
  empty: ReactNode;
}) {
  const { going } = useNeeds();
  const shown = useGentle(groups);
  const isHere = ({ row, gone }: Gentle<ListRow>) =>
    !gone && going.get(row.id) !== 'leaving';
  const here = shown.flatMap((g) => g.rows.filter(isHere).map((r) => r.row));
  const order = here.map((row) => row.id);
  const { open, toggle } = useOpenRow(order);
  const openRowNow = here.find((row) => row.id === open);
  useOnScreen(openRowNow?.type === 'seller' ? openRowNow.id : null);
  const tapped = useRef<string | null>(null);
  useCarryOn(open, open !== null && going.get(open) === 'busy', tapped);

  const onToggle = (id: string) => {
    tapped.current = id;
    const head = headOf(id);
    if (head && open !== id) {
      keepInSight(head, true);
    }
    toggle(id);
  };

  return (
    <div
      data-need-list
      onKeyDown={onArrows}
      // Wider than the page's column by the card's own margin, so the open
      // one's words stay in line with everybody else's.
      className="md:-mx-4 -mx-2.5 [overflow-anchor:none]"
    >
      {shown.map((g) => (
        <Fold key={g.key} open={g.rows.some(isHere)}>
          <Group
            group={g}
            count={g.rows.filter(isHere).length}
            open={open}
            onToggle={onToggle}
            going={going}
          />
        </Fold>
      ))}
      {order.length === 0 && empty}
    </div>
  );
}

function Group({
  group,
  count,
  open,
  onToggle,
  going,
}: {
  group: GentleGroup<ListRow>;
  /** Without those on their way out. */
  count: number;
  open: string | null;
  onToggle: (id: string) => void;
  going: ReadonlyMap<string, Going>;
}) {
  const [all, setAll] = useState(false);
  // The next to open may be under the fold: then the fold has done its job.
  const showAll =
    all ||
    group.rows.length < SHOW + WORTH_HIDING ||
    group.rows.findIndex((r) => r.row.id === open) >= SHOW;
  const rows = showAll ? group.rows : group.rows.slice(0, SHOW);
  return (
    <section className="pb-7">
      <h2
        className={cn(
          INSET,
          'flex items-baseline gap-2 pb-1.5 font-semibold text-lg'
        )}
      >
        {group.label}
        <span className="font-normal text-muted-foreground tabular-nums">
          {count}
        </span>
      </h2>
      <ul>
        {rows.map(({ row, gone, isNew }) => (
          <Row
            key={row.id}
            row={row}
            open={open === row.id && !gone}
            going={gone ? 'leaving' : going.get(row.id)}
            isNew={isNew}
            onToggle={() => onToggle(row.id)}
          />
        ))}
      </ul>
      {!showAll && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className={cn(
            INSET,
            'flex min-h-12 w-full items-center rounded-2xl font-medium text-base text-link hover:bg-card/70 active:bg-card'
          )}
        >
          Show {group.rows.length - SHOW} more
        </button>
      )}
    </section>
  );
}

const BY: Record<WroteBy, { icon: LucideIcon; label: string }> = {
  text: { icon: MessageSquareIcon, label: 'Text' },
  email: { icon: MailIcon, label: 'Email' },
  form: { icon: FileTextIcon, label: 'Form' },
  call: { icon: PhoneIncomingIcon, label: 'Call' },
};

const KIND: Record<
  Exclude<NeedKind, 'wrote'>,
  { icon: LucideIcon; label: string }
> = {
  new: { icon: UserRoundPlusIcon, label: 'New' },
  today: { icon: CalendarClockIcon, label: 'Booked' },
  late: { icon: HourglassIcon, label: 'Gone quiet' },
  letgo: { icon: PhoneMissedIcon, label: 'No reply' },
};

type Head = {
  icon: LucideIcon;
  iconLabel: string;
  name: string;
  place: string | null;
  when: string;
  late: boolean;
  /** Under the name while closed: the latest, on one line. */
  line: string;
  /** Under the name while open: the latest is written out below. */
  where: string | null;
};

function headFor(row: ListRow): Head {
  if (row.type === 'number') {
    const { number } = row;
    return {
      icon: BY.text.icon,
      iconLabel: BY.text.label,
      name: number.phone,
      place: null,
      when: number.when,
      late: false,
      line: number.line,
      where: 'We do not know this number yet',
    };
  }
  const { seller } = row;
  const how =
    seller.kind === 'wrote' ? BY[seller.by ?? 'text'] : KIND[seller.kind];
  return {
    icon: how.icon,
    iconLabel: how.label,
    name: seller.name,
    place: seller.place,
    when: seller.when,
    late: seller.late,
    line: seller.line,
    where: seller.where ?? 'No address yet',
  };
}

function Row({
  row,
  open,
  going,
  isNew,
  onToggle,
}: {
  row: ListRow;
  open: boolean;
  going: Going | undefined;
  /** It came by itself just now, so it opens into its place. */
  isNew: boolean;
  onToggle: () => void;
}) {
  const id = useId();
  const head = headFor(row);
  const line = useRef<HTMLLIElement>(null);
  const [inPlace, setInPlace] = useState(!isNew);
  useLayoutEffect(() => {
    // It has to have been shut for a moment, or it is there without opening.
    line.current?.getBoundingClientRect();
    setInPlace(true);
  }, []);
  return (
    <li
      ref={line}
      data-seller={row.id}
      data-open={open || undefined}
      data-tour={open ? 'home-first' : undefined}
      aria-busy={going === 'busy' || undefined}
      className="group/row"
    >
      <Fold open={inPlace && going !== 'leaving'}>
        <div
          inert={going === 'busy'}
          className={cn(
            // The line between two names, which neither side of a card needs.
            'before:-top-px before:absolute before:right-2.5 before:left-[3.875rem] before:h-px before:bg-border before:transition-opacity md:before:right-4 md:before:left-17',
            'in-[[data-open]+li]:before:opacity-0 group-first/row:before:hidden',
            'relative rounded-2xl border border-transparent transition-[margin,background-color,border-color,box-shadow,opacity] duration-[220ms]',
            open && 'my-1.5 border-border bg-card shadow-md before:opacity-0',
            going === 'busy' && 'opacity-60'
          )}
        >
          <button
            type="button"
            data-row-head={row.id}
            aria-expanded={open}
            aria-controls={id}
            onClick={onToggle}
            className={cn(
              INSET,
              'flex w-full gap-3 rounded-2xl py-3.5 text-left outline-offset-[-3px]',
              // A long name goes on under itself, and the picture stays put.
              open
                ? 'items-start'
                : 'items-center hover:bg-card/70 active:bg-card'
            )}
          >
            <span
              className={cn(
                // With large text the name needs all of the line.
                '@max-[17rem]:sr-only flex size-10 shrink-0 items-center justify-center rounded-full transition-colors',
                open ? 'bg-accent text-link' : 'bg-muted text-muted-foreground'
              )}
            >
              <head.icon
                role="img"
                aria-label={head.iconLabel}
                className="size-[1.125rem]"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex @max-[17rem]:flex-wrap items-baseline gap-x-2">
                <span
                  className={cn(
                    'font-semibold text-base leading-snug',
                    open ? '[overflow-wrap:anywhere]' : 'truncate'
                  )}
                >
                  {head.name}
                </span>
                {head.place && !open && (
                  <span className="shrink-0 text-muted-foreground text-sm">
                    {head.place}
                  </span>
                )}
                <span
                  className={cn(
                    'ml-auto shrink-0 pl-1 text-sm tabular-nums',
                    head.late
                      ? 'font-medium text-bad-ink'
                      : 'text-muted-foreground'
                  )}
                >
                  {going === 'busy' ? (
                    <Loader2Icon
                      aria-label="Saving"
                      className="size-4 animate-spin"
                    />
                  ) : (
                    head.when
                  )}
                </span>
              </span>
              <span
                className={cn(
                  'block text-muted-foreground text-sm leading-snug',
                  !open && 'truncate'
                )}
              >
                {open ? glued(head.where) : head.line}
              </span>
            </span>
          </button>
          <Fold open={open} id={id}>
            {row.type === 'number' ? (
              <NumberInside number={row.number} />
            ) : (
              <SellerInside seller={row.seller} />
            )}
          </Fold>
        </div>
      </Fold>
    </li>
  );
}

/** What they said, set apart from anything we wrote. */
const Said = ({ children }: { children: ReactNode }) => (
  <span className="line-clamp-[10] block rounded-xl bg-muted/70 px-3.5 py-3 text-base">
    {children}
  </span>
);

function SellerInside({ seller }: { seller: SellerCardData }) {
  const wrote = seller.kind === 'wrote' && seller.by !== 'call';
  return (
    <div className={cn(INSET, 'pb-3 md:pb-4')}>
      <SellerLink
        dealId={seller.dealId}
        name={seller.name}
        className="group/more block rounded-lg"
      >
        {wrote ? (
          <Said>{seller.line}</Said>
        ) : (
          <span className="block text-base">{together(seller.line)}</span>
        )}
        {seller.small && (
          <span className="mt-1.5 block text-muted-foreground text-sm">
            {together(seller.small)}
          </span>
        )}
        {seller.about && (
          <span className="mt-1.5 block text-muted-foreground text-sm">
            {seller.about}
          </span>
        )}
        <span className="flex min-h-10 w-fit items-center gap-0.5 font-medium text-link text-sm group-hover/more:underline">
          See everything
          <ChevronRightIcon aria-hidden className="size-4" />
        </span>
      </SellerLink>
      <div className="mt-1" data-tour="home-do">
        <SellerButtons seller={seller} kind={seller.kind} by={seller.by} />
      </div>
    </div>
  );
}

/**
 * A text from a number that is on no card. It used to show on no page at all,
 * so nobody answered. A person says whose it is: we never guess.
 */
function NumberInside({ number }: { number: UnknownCardData }) {
  const tel = dialable(number.phone);
  return (
    <div className={cn(INSET, 'pb-3 md:pb-4')}>
      <Said>{number.line}</Said>
      <div className="mt-3.5 flex flex-wrap gap-2">
        <Link
          href={`/inbox/number/${number.threadId}`}
          className={buttonStyle(true)}
        >
          Whose is this?
        </Link>
        {tel && (
          <a href={`tel:${tel}`} className={buttonStyle(false)}>
            <PhoneIcon aria-hidden className="size-[1.125rem] shrink-0" />
            Call
          </a>
        )}
      </div>
    </div>
  );
}
