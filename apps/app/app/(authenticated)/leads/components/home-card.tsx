'use client';

import { convertLeadToDeal } from '@/app/actions/leads/convert';
import type { TriageStatus } from '@/app/actions/leads/triage';
import type { ScoutStatus } from '@/lib/scout-ask';
import type { ScoutCard } from '@/lib/scout-queries';
import type { Tone } from '@/lib/scout-words';
import { together } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import {
  ArrowRightIcon,
  ExternalLinkIcon,
  EyeIcon,
  type LucideIcon,
  RotateCcwIcon,
  StarIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { toast } from 'sonner';
import { MoreButton, type MoreItem } from '../../components/more-button';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { Photo } from './photo';

/** One scouted home: what it is, why to look, and what to do about it. */

const TONES: Record<Tone, string> = {
  good: 'bg-good-tint text-good-ink',
  info: 'bg-info-tint text-info-ink',
  warn: 'bg-warn-tint text-warn-ink',
  quiet: 'bg-muted text-muted-foreground',
};

/** "76 Strong". */
export function Score({
  score,
  verdict,
}: Pick<ScoutCard, 'score' | 'verdict'>) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-baseline gap-1.5 whitespace-nowrap rounded-lg px-2 py-0.5 font-medium text-sm',
        TONES[verdict.tone]
      )}
    >
      <span className="sr-only">Score</span>
      {/* None at all is not a low score: it could not be scored. */}
      {score > 0 && <span className="font-semibold tabular-nums">{score}</span>}
      {verdict.word}
    </span>
  );
}

export type Choice = {
  to: TriageStatus | 'converted';
  title: string;
  icon: LucideIcon;
};

const SHORTLIST: Choice = {
  to: 'shortlisted',
  title: 'Shortlist',
  icon: StarIcon,
};
const WATCH: Choice = { to: 'watching', title: 'Watch', icon: EyeIcon };
const PASS: Choice = { to: 'passed', title: 'Pass', icon: XIcon };
const MOVE_IN: Choice = {
  to: 'converted',
  title: 'Move to Pipeline',
  icon: ArrowRightIcon,
};
const BACK: Choice = { to: 'new', title: 'Bring it back', icon: RotateCcwIcon };

/** What makes sense next, for a home that is there now. The rest is in "…". */
export const NEXT: Record<
  ScoutStatus,
  { buttons: Choice[]; main?: Choice['to']; more: Choice[] }
> = {
  new: { buttons: [SHORTLIST, WATCH, PASS], more: [MOVE_IN] },
  shortlisted: {
    buttons: [MOVE_IN, WATCH, PASS],
    main: 'converted',
    more: [{ ...BACK, title: 'Off the shortlist' }],
  },
  watching: { buttons: [SHORTLIST, PASS], more: [MOVE_IN] },
  passed: { buttons: [BACK, SHORTLIST], more: [] },
  converted: { buttons: [], more: [] },
};

export const TAGS: Partial<Record<ScoutStatus, string>> = {
  shortlisted: 'On your shortlist',
  watching: 'Watching',
  passed: 'Passed',
  converted: 'In the Pipeline',
};

/** "One. Two." */
const sentences = (parts: string[]) => parts.map((p) => `${p}.`).join(' ');

const RISKS_SHOWN = 2;

function risksLine(risks: string[]): string {
  const shown = risks.slice(0, RISKS_SHOWN).join(', ');
  const more = risks.length - RISKS_SHOWN;
  return more > 0 ? `Check: ${shown} and ${more} more` : `Check: ${shown}`;
}

/** What the home is, all of it one link to its own page. */
function About({
  card,
  href,
  tag,
  showDay,
}: {
  card: ScoutCard;
  href: string;
  tag?: string;
  showDay: boolean;
}) {
  const id = useId();
  const small = [tag, showDay && `Found ${card.day.short}`].filter(Boolean);
  return (
    <Link
      href={href}
      aria-labelledby={id}
      className="flex flex-1 flex-col gap-3 rounded-t-2xl px-4 pt-4 pb-3 outline-offset-[-3px]"
    >
      {/* With very large text there is no room beside the picture. */}
      <span className="flex @min-[17rem]:flex-row flex-col gap-3.5">
        <Photo
          src={card.photo}
          alt=""
          className="@min-[17rem]:size-[5.5rem] h-28 w-full shrink-0 rounded-xl"
        />
        <span className="min-w-0 flex-1 pr-9">
          <span id={id} className="block break-words">
            {card.price && (
              <span className="block whitespace-nowrap font-semibold text-lg tabular-nums leading-tight">
                {card.price}
              </span>
            )}
            <span
              className={cn(
                'block leading-snug',
                card.price ? 'mt-0.5 text-base' : 'font-semibold text-lg'
              )}
            >
              {card.address}
            </span>
          </span>
          <span className="block text-muted-foreground text-sm">
            {card.postcode}
          </span>
          {card.facts && (
            <span className="block text-muted-foreground text-sm">
              {together(card.facts)}
            </span>
          )}
        </span>
      </span>
      <span className="flex flex-col gap-2 text-sm">
        <span className="flex @min-[17rem]:flex-row flex-col items-start gap-2.5">
          <Score score={card.score} verdict={card.verdict} />
          <span className="min-w-0 break-words py-0.5">
            {together(sentences(card.why))}
          </span>
        </span>
        {card.worth && (
          <span className={cn(card.worth.good && 'font-medium text-good-ink')}>
            {card.worth.line}
          </span>
        )}
        {card.risks.length > 0 && (
          <span className="flex items-start gap-2 text-muted-foreground">
            <TriangleAlertIcon
              aria-hidden
              className="mt-[0.2rem] size-4 shrink-0 text-warn-ink"
            />
            {risksLine(card.risks)}
          </span>
        )}
        {small.length > 0 && (
          <span className="text-muted-foreground">
            {sentences(small as string[])}
          </span>
        )}
      </span>
    </Link>
  );
}

const toItem = (choice: Choice, onPick: () => void): MoreItem => ({
  icon: choice.icon,
  title: choice.title,
  onPick,
});

export function HomeCard({
  card,
  href,
  at,
  tagged,
  showDay,
  tour,
  onDecide,
  onGone,
}: {
  card: ScoutCard;
  href: string;
  /** Where it is now, which may be ahead of the database. */
  at: ScoutStatus;
  /** Say where it is: on "All", where they are mixed. */
  tagged: boolean;
  showDay: boolean;
  /** The first card is the one the tour points at. */
  tour: boolean;
  onDecide: (to: TriageStatus, byKey: boolean) => void;
  /** It is in the Pipeline now. */
  onGone: () => void;
}) {
  const router = useRouter();
  const { busy, save } = useSave();
  const { buttons, main, more } = NEXT[at];

  const moveIn = () =>
    save(() => convertLeadToDeal(card.id), {
      say: null,
      then: ({ id }) => {
        onGone();
        toast('In the Pipeline.', {
          action: {
            label: 'Open it',
            onClick: () => router.push(`/deals/${id}`),
          },
        });
      },
    });
  const pick = (to: Choice['to'], byKey = false) =>
    to === 'converted' ? moveIn() : onDecide(to, byKey);

  const items = [
    ...more.map((c) => toItem(c, () => pick(c.to))),
    ...(card.link
      ? [
          {
            icon: ExternalLinkIcon,
            title: `Open ${card.link.title}`,
            href: card.link.href,
            onPick: () => undefined,
          },
        ]
      : []),
  ];

  return (
    <li
      data-card={card.id}
      aria-busy={busy || undefined}
      className={cn(
        '@container relative flex flex-col rounded-2xl border bg-card shadow-xs transition-[opacity,box-shadow,background-color] has-[>a:active]:bg-accent/50 mouse:has-[>a:hover]:shadow-md',
        busy && 'opacity-60'
      )}
    >
      <About
        card={card}
        href={href}
        tag={tagged ? TAGS[at] : undefined}
        showDay={showDay}
      />
      {items.length > 0 && (
        <MoreButton
          label={`More for ${card.address}`}
          title={card.address}
          items={items}
          className="absolute top-1.5 right-1.5"
        />
      )}
      <div
        inert={busy}
        data-tour={tour ? 'leads-triage' : undefined}
        className="flex flex-wrap @min-[17rem]:flex-nowrap gap-2 px-4 pb-4"
      >
        {buttons.map((c) => (
          <button
            key={c.to}
            type="button"
            onClick={(e) => pick(c.to, e.detail === 0)}
            className={cn(
              buttonStyle(c.to === main),
              'min-h-11',
              // The three of a new home are equals. A long one needs more.
              !main && '@min-[17rem]:basis-0'
            )}
          >
            <c.icon
              aria-hidden
              className={cn(
                'hidden size-[1.125rem] shrink-0',
                main ? '@min-[25rem]:block' : '@min-[19.5rem]:block'
              )}
            />
            {c.title}
          </button>
        ))}
        {at === 'converted' && card.dealId && (
          <Link
            href={`/deals/${card.dealId}`}
            className={cn(buttonStyle(false), 'min-h-11')}
          >
            Open in Pipeline
          </Link>
        )}
      </div>
    </li>
  );
}
