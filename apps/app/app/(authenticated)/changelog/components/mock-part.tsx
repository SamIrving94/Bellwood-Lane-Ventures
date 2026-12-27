import type { BadgeTone, MockElement } from '@/lib/changelog/types';
import type { Tone } from '@/lib/tone';
import { cn } from '@repo/design-system/lib/utils';
import { CheckIcon } from 'lucide-react';
import { Pill } from '../../components/tone';
import { Rich } from './rich-text';

/** One part of a pretend page, in the app's own looks. Nothing here works. */

const TONES: Record<BadgeTone, Tone> = {
  green: 'good',
  amber: 'warn',
  red: 'bad',
  grey: 'quiet',
  blue: 'info',
};

const BUTTONS = {
  primary: 'border-primary bg-primary text-primary-foreground',
  outline: 'bg-background',
  danger: 'border-bad-line bg-background text-bad-ink',
};

export function MockPart({
  el,
  under = false,
  typed,
}: {
  el: MockElement;
  /** A heading that is not the page's own: the name of a part of it. */
  under?: boolean;
  /** What is in the box so far, while it is being typed. */
  typed?: string;
}) {
  switch (el.kind) {
    case 'heading':
      return (
        <p className={under ? 'font-semibold text-lg' : 'font-serif text-2xl'}>
          {el.text}
        </p>
      );
    case 'text':
      return (
        <p className="text-muted-foreground text-sm">
          <Rich text={el.text} />
        </p>
      );
    case 'button':
      return (
        <span
          className={cn(
            'inline-flex min-h-11 items-center rounded-xl border px-4 font-semibold text-sm leading-tight',
            BUTTONS[el.variant ?? 'primary']
          )}
        >
          {el.label}
        </span>
      );
    case 'input': {
      const words = typed ?? el.value ?? '';
      const typing = typed !== undefined && typed !== el.value;
      return (
        <div>
          <p className="mb-1.5 font-medium text-sm">{el.label}</p>
          <div className="field [overflow-wrap:anywhere]">
            {words || (
              <span className="text-muted-foreground">
                {typing ? '' : el.placeholder}
              </span>
            )}
            {typing && (
              <span className="-mb-0.5 ml-px inline-block h-[1.1em] w-0.5 animate-pulse bg-foreground" />
            )}
            {/* Keeps an empty box as tall as a full one. */}
            &#8203;
          </div>
        </div>
      );
    }
    case 'tabs':
      return (
        <div className="flex flex-wrap gap-x-4 text-sm">
          {el.items.map((item, i) => (
            <span
              key={item}
              className={cn(
                'border-b-[3px] pb-1',
                i === (el.active ?? 0)
                  ? 'border-primary font-semibold'
                  : 'border-transparent text-muted-foreground'
              )}
            >
              {item}
            </span>
          ))}
        </div>
      );
    case 'row': {
      const [first, ...rest] = el.cells;
      return (
        <div className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-snug">{first}</p>
            {rest.length > 0 && (
              <p className="text-muted-foreground leading-snug">
                {rest.join(' · ')}
              </p>
            )}
          </div>
          {el.badge && <Pill tone={TONES[el.tone ?? 'grey']}>{el.badge}</Pill>}
        </div>
      );
    }
    case 'badge':
      return <Pill tone={TONES[el.tone ?? 'grey']}>{el.label}</Pill>;
    case 'card':
      return (
        <div className="rounded-xl border bg-card px-4 py-3 text-sm">
          <p className="font-semibold">{el.title}</p>
          {el.text && (
            <p className="text-muted-foreground">
              <Rich text={el.text} />
            </p>
          )}
        </div>
      );
    case 'checkbox':
      return (
        <div className="flex items-center gap-3 text-sm">
          <span
            className={cn(
              'flex size-5 shrink-0 items-center justify-center rounded-md border',
              el.checked
                ? 'border-primary bg-primary text-primary-foreground'
                : 'bg-card'
            )}
          >
            {el.checked && <CheckIcon className="size-4" />}
          </span>
          {el.label}
        </div>
      );
    case 'stat':
      return (
        <div className="rounded-xl border bg-card px-4 py-3">
          <p className="text-muted-foreground text-sm">{el.label}</p>
          <p className="font-semibold text-xl tabular-nums">{el.value}</p>
        </div>
      );
  }
}
