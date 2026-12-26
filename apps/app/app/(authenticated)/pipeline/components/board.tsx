'use client';

import { type BoardCard, type Tone, stageToShow } from '@/lib/board-card';
import { STAGES, STAGE_ASKS, type Stage } from '@/lib/pipeline-stages';
import { dialable } from '@/lib/seller-people';
import { together } from '@/lib/words';
import type { DealStatus } from '@repo/database/generated/client';
import { cn } from '@repo/design-system/lib/utils';
import {
  ArrowRightLeftIcon,
  CalendarIcon,
  ClockIcon,
  PhoneIcon,
  XIcon,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import {
  type CSSProperties,
  type PointerEvent,
  useMemo,
  useRef,
  useState,
} from 'react';
import { glide } from '../../components/glide';
import { MoreButton, type MoreItem } from '../../components/more-button';
import { SellerLink } from '../../components/person/seller-link';
import { MoveSheet } from '../../components/seller/move-sheet';
import { useSellerSheet } from '../../components/seller/seller-sheet';
import { useMoveCard } from '../../components/seller/use-stage-move';
import { type Held, useDrag } from './use-drag';

/**
 * Every open seller, by how far along they are. A phone shows one stage at a
 * time, under six big tiles that say how many are at each. A computer shows
 * them all side by side, and a card can be dragged.
 *
 * It is one set of cards either way: only the styles change (`board:`), so
 * nothing is drawn twice and turning a tablet round loses nothing.
 */

const DOT: Record<Tone, string> = {
  bad: 'bg-bad',
  warn: 'bg-warn',
  good: 'bg-good',
};

function Card({
  card,
  at,
  held,
  onMove,
  onPointerDown,
}: {
  card: BoardCard;
  at: DealStatus;
  held: boolean;
  onMove: (to: DealStatus) => void;
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
}) {
  const { person, line, about } = card;
  const ask = useSellerSheet();
  const [moving, setMoving] = useState(false);
  const number = dialable(person.phone);
  const items: MoreItem[] = [
    ...(number
      ? [
          {
            icon: PhoneIcon,
            title: 'Call',
            href: `tel:${number}`,
            onPick: () => ask({ seller: person, called: true }),
          },
        ]
      : []),
    {
      icon: ArrowRightLeftIcon,
      title: 'Move',
      hint: 'To another stage',
      onPick: () => setMoving(true),
    },
    {
      icon: CalendarIcon,
      title: 'Pick a date',
      hint: 'When you talk next',
      onPick: () =>
        ask({ seller: person, step: 'when', book: STAGE_ASKS.contacted }),
    },
    {
      icon: ClockIcon,
      title: 'Not now',
      hint: 'We ask again later',
      apart: true,
      onPick: () => ask({ seller: person, step: 'later' }),
    },
    {
      icon: XIcon,
      title: 'Close',
      hint: 'Not for us',
      onPick: () => ask({ seller: person, step: 'why' }),
    },
  ];
  return (
    <li
      data-card={card.id}
      data-tour="pipeline-card"
      data-held={held || undefined}
      onPointerDown={onPointerDown}
      className={cn(
        'group/card relative transition-[background-color,box-shadow,opacity]',
        'board:rounded-xl board:border not-first:border-t board:bg-card board:shadow-xs board:hover:shadow-md',
        held && 'opacity-35 board:shadow-none'
      )}
    >
      <SellerLink
        dealId={card.id}
        name={person.name}
        tab="details"
        draggable={false}
        className="block select-none rounded-xl board:px-3 py-3 pr-14 pl-4 outline-offset-[-3px] board:hover:bg-transparent hover:bg-accent/50 active:bg-accent"
      >
        <span className="block board:pr-7 mouse:board:pr-0 font-semibold text-base leading-snug [overflow-wrap:anywhere]">
          {person.name}
        </span>
        <span className="block text-muted-foreground text-sm leading-snug">
          {card.under}
        </span>
        <span
          className={cn(
            'mt-1 flex items-baseline gap-2 text-sm leading-snug',
            line.tone ? 'font-medium' : 'text-muted-foreground'
          )}
        >
          {line.tone && (
            <span
              aria-hidden
              className={cn(
                '-translate-y-px size-2 shrink-0 rounded-full',
                DOT[line.tone]
              )}
            />
          )}
          {together(line.text)}
        </span>
        {about && (
          <span className="mt-1.5 line-clamp-2 text-muted-foreground text-sm leading-snug">
            {about}
          </span>
        )}
      </SellerLink>
      <MoreButton
        label={`More for ${person.name}`}
        title={person.name}
        items={items}
        className="absolute board:top-1 top-1.5 board:right-1 right-1.5 board:size-9 mouse:board:bg-card mouse:board:opacity-0 mouse:board:focus-visible:opacity-100 mouse:board:group-hover/card:opacity-100 mouse:board:aria-expanded:opacity-100"
      />
      <MoveSheet
        seller={person}
        status={at}
        open={moving}
        onClose={() => setMoving(false)}
        onMove={onMove}
      />
    </li>
  );
}

/** How many are at each stage, and the way to look at one. */
function Tiles({
  counts,
  now,
  onPick,
}: {
  counts: ReadonlyMap<DealStatus, number>;
  now: DealStatus;
  onPick: (stage: DealStatus) => void;
}) {
  return (
    <div className="@container board:hidden">
      <div
        data-tour="pipeline-tiles"
        className="grid @min-[17rem]:grid-cols-3 grid-cols-2 gap-2"
      >
        {STAGES.map((s) => {
          const on = s.key === now;
          const count = counts.get(s.key) ?? 0;
          return (
            <button
              key={s.key}
              type="button"
              data-press
              aria-pressed={on}
              onClick={() => onPick(s.key)}
              className={cn(
                'rounded-xl border @min-[20rem]:px-3 px-2 pt-2 pb-2.5 text-left',
                on
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card hover:bg-accent/60 active:bg-accent'
              )}
            >
              <span
                className={cn(
                  'block font-semibold text-xl tabular-nums leading-tight',
                  count === 0 && !on && 'text-muted-foreground/70'
                )}
              >
                {count}
              </span>
              <span
                className={cn(
                  'block truncate @min-[20rem]:text-sm text-xs leading-snug',
                  !on && 'text-muted-foreground'
                )}
              >
                {s.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const cardsAt = (
  cards: BoardCard[],
  stage: Stage,
  at: (card: BoardCard) => DealStatus
) => cards.filter((c) => at(c) === stage.key);

export function Board({ cards }: { cards: BoardCard[] }) {
  const root = useRef<HTMLDivElement>(null);
  const moveCard = useMoveCard();
  // The page's own address wins over what the server was asked for: Back
  // brings an old copy of this page, with the address it was left at.
  const asked = useSearchParams().get('stage');
  const [picked, setPicked] = useState<DealStatus | null>(null);
  const stage = picked ?? stageToShow(asked ?? undefined, cards);
  // Where a card was put, until the database says the same.
  const [going, setGoing] = useState<ReadonlyMap<string, DealStatus>>(
    () => new Map()
  );
  const caughtUp = cards.filter((c) => going.get(c.id) === c.status);
  if (caughtUp.length > 0) {
    const left = new Map(going);
    for (const c of caughtUp) {
      left.delete(c.id);
    }
    setGoing(left);
  }
  const at = (card: BoardCard) => going.get(card.id) ?? card.status;

  const move = (card: BoardCard, to: DealStatus, inHand?: Held) => {
    let held = inHand;
    moveCard(card.person, to, (where) => {
      glide(
        root.current,
        () =>
          setGoing((was) => {
            const next = new Map(was);
            if (where) {
              next.set(card.id, where);
            } else {
              next.delete(card.id);
            }
            return next;
          }),
        held
      );
      held = undefined;
    });
  };
  const drag = useDrag(root, (held, to) => {
    const card = cards.find((c) => c.id === held.id);
    if (card && to && to !== at(card)) {
      move(card, to, held);
    } else {
      glide(root.current, () => undefined, held);
    }
  });

  const show = (key: DealStatus) => {
    setPicked(key);
    // In the address, so a refresh or Back comes to the same one.
    window.history.replaceState(null, '', `/pipeline?stage=${key}`);
  };

  const counts = useMemo(() => {
    const n = new Map<DealStatus, number>();
    for (const c of cards) {
      const key = going.get(c.id) ?? c.status;
      n.set(key, (n.get(key) ?? 0) + 1);
    }
    return n;
  }, [cards, going]);
  // An empty column gives its room to the ones with people in them.
  const columns = STAGES.map((s) =>
    counts.get(s.key) ? 'minmax(9.25rem,1fr)' : 'minmax(7rem,0.62fr)'
  ).join(' ');

  return (
    <div ref={root} className="relative flex min-h-0 flex-1 flex-col gap-5">
      <Tiles counts={counts} now={stage} onPick={show} />
      <div
        data-slider
        style={{ '--columns': columns } as CSSProperties}
        className="board:grid min-h-0 board:flex-1 board:grid-cols-(--columns) board:grid-rows-[minmax(0,1fr)] gap-2 board:overflow-x-auto board:transition-[grid-template-columns] board:duration-[240ms]"
      >
        {STAGES.map((s) => {
          const here = cardsAt(cards, s, at);
          return (
            <section
              key={s.key}
              data-stage={s.key}
              data-tour="pipeline-column"
              aria-label={s.label}
              className={cn(
                'board:flex min-h-0 flex-col board:rounded-2xl board:bg-well board:p-1.5 transition-[background-color,box-shadow]',
                s.key === stage ? 'flex' : 'hidden',
                drag.over === s.key &&
                  drag.held &&
                  'board:bg-accent board:ring-2 board:ring-link/60 board:ring-inset'
              )}
            >
              <h2 className="flex flex-wrap items-baseline gap-x-2 board:px-2 px-1 board:pt-1.5 pb-2.5 font-semibold text-base">
                {s.label}
                {here.length > 0 && (
                  <span className="board:inline hidden font-normal text-muted-foreground tabular-nums">
                    {here.length}
                  </span>
                )}
                <span className="board:w-full font-normal text-muted-foreground text-sm board:leading-snug">
                  {s.hint}
                </span>
              </h2>
              {here.length > 0 ? (
                <ul className="board:-m-1.5 board:flex min-h-0 board:flex-1 flex-col board:gap-1.5 overflow-hidden board:overflow-y-auto board:rounded-none rounded-2xl border board:border-0 bg-card board:bg-transparent board:p-1.5 board:shadow-none shadow-xs">
                  {here.map((card) => (
                    <Card
                      key={card.id}
                      card={card}
                      at={s.key}
                      held={drag.held === card.id}
                      onMove={(to) => move(card, to)}
                      onPointerDown={(e) => drag.onPointerDown(e, card.id)}
                    />
                  ))}
                </ul>
              ) : (
                <p className="rounded-2xl border board:border-0 border-dashed board:px-2 px-4 board:py-1 py-8 board:text-left text-center board:text-sm text-base text-muted-foreground">
                  Nobody here.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
