import {
  type ThreadDay,
  type ThreadEvent,
  type ThreadForm,
  type ThreadIcon,
  type ThreadMessage,
  carriesOn,
  messageLabel,
} from '@/lib/seller-thread-items';
import { ukClock } from '@/lib/uk-time';
import { cn } from '@repo/design-system/lib/utils';
import {
  CalendarCheckIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  ClockIcon,
  type LucideIcon,
  MailIcon,
  MessageCircleIcon,
  PaperclipIcon,
  PhoneIcon,
  PhoneIncomingIcon,
  PhoneMissedIcon,
  StickyNoteIcon,
  Undo2Icon,
  XIcon,
} from 'lucide-react';
import Link from 'next/link';
import { AgainButton } from './again-button';
import { BUBBLE, DayLine, OURS, THEIRS } from './bubble';

/**
 * A conversation as people read one: theirs on the left, ours on the right,
 * and a quiet line in between for a call or a form. Only the words written
 * that time; anything left out is one tap away. No data loading here, so it
 * can be drawn with made-up rows.
 */

const EVENT_ICONS: Record<ThreadIcon, LucideIcon> = {
  call: PhoneIcon,
  missed: PhoneMissedIcon,
  rang: PhoneIncomingIcon,
  whatsapp: MessageCircleIcon,
  email: MailIcon,
  booked: CalendarCheckIcon,
  note: StickyNoteIcon,
  done: CheckIcon,
  later: ClockIcon,
  closed: XIcon,
  back: Undo2Icon,
};

/** Past this an email is a letter: the start shows, the rest is one tap. */
const LONG = 900;
const START = 600;

/** Words that wrap wherever they must: a long link never pushes the page. */
const WORDS = 'whitespace-pre-wrap [overflow-wrap:anywhere]';

function More({ label, body }: { label: string; body: string }) {
  return (
    <details data-fold className="group/more">
      <summary className="-my-1 inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-lg font-medium text-link text-sm [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronDownIcon
          aria-hidden
          className="size-4 transition-transform group-open/more:rotate-180"
        />
      </summary>
      <p
        className={cn(
          WORDS,
          'border-current/25 border-l-2 pb-1 pl-3 text-muted-foreground text-sm'
        )}
      >
        {body}
      </p>
    </details>
  );
}

function Said({ m }: { m: ThreadMessage }) {
  if (!m.text) {
    return (
      <p className="text-muted-foreground">
        We did not keep a copy of the words.
      </p>
    );
  }
  if (m.folded) {
    return <More label="Read this email" body={m.text} />;
  }
  const long = m.text.length > LONG;
  const shown = long ? `${m.text.slice(0, START).trimEnd()}…` : m.text;
  const whole = m.full ?? (long ? m.text : null);
  return (
    <>
      <p className={WORDS}>{shown}</p>
      {whole && <More label="Show the whole email" body={whole} />}
    </>
  );
}

function Message({
  m,
  path,
  joined,
}: { m: ThreadMessage; path: string; joined: boolean }) {
  const side = m.ours ? OURS : THEIRS;
  return (
    <li
      className={cn(
        'flex flex-col',
        m.ours ? 'items-end' : 'items-start',
        joined ? 'mt-1' : 'mt-4 first:mt-0'
      )}
    >
      {!joined && (
        <p className="mb-1 max-w-full truncate px-1 text-muted-foreground text-xs">
          {messageLabel(m)}
        </p>
      )}
      <div className={cn(BUBBLE, m.aside ? side.aside : side.said)}>
        {m.subject && (
          <p className="font-semibold text-sm [overflow-wrap:anywhere]">
            {m.subject}
          </p>
        )}
        <Said m={m} />
        {m.attachments && (
          <p className="mt-1.5 flex items-start gap-1.5 text-muted-foreground text-sm">
            <PaperclipIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span className="[overflow-wrap:anywhere]">{m.attachments}</span>
          </p>
        )}
      </div>
      {m.gmail && (m.aside || m.attachments) && (
        <a
          href={m.gmail}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center rounded-lg px-1 font-medium text-link text-sm"
        >
          {m.aside ? 'Answer this one in Gmail' : 'Open it in Gmail'}
        </a>
      )}
      {m.problem && (
        <div className="mt-1 flex max-w-[86%] flex-wrap items-center justify-end gap-x-1">
          <p className="flex items-start gap-1.5 px-1 font-medium text-bad-ink text-sm">
            <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            {m.problem}
          </p>
          {m.text && m.via !== 'page' && (
            <AgainButton path={path} way={m.via} body={m.text} />
          )}
        </div>
      )}
    </li>
  );
}

/** Their form, as the first thing they said: each answer under its question. */
function Form({ f }: { f: ThreadForm }) {
  return (
    <li className="mt-4 flex flex-col items-start first:mt-0">
      <p className="mb-1 max-w-full truncate px-1 text-muted-foreground text-xs">
        {messageLabel(f)}
      </p>
      <div className={cn(BUBBLE, THEIRS.said, 'min-w-[min(14rem,100%)]')}>
        {f.answers.length > 0 && (
          <dl className="space-y-2">
            {f.answers.map((a) => (
              <div key={a.label}>
                <dt className="text-muted-foreground text-sm leading-snug">
                  {a.label}
                </dt>
                <dd className="[overflow-wrap:anywhere]">{a.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {f.words && (
          <p
            className={cn(WORDS, f.answers.length > 0 && 'mt-3 border-t pt-3')}
          >
            {f.words}
          </p>
        )}
        <Link
          href={f.href}
          className="-mb-1.5 mt-1 inline-flex min-h-11 items-center gap-0.5 rounded-lg font-medium text-link text-sm"
        >
          See the whole form
          <ChevronRightIcon aria-hidden className="size-4" />
        </Link>
      </div>
    </li>
  );
}

/** Only for the two of us, so it looks like neither side of the talk. */
function Note({ e }: { e: ThreadEvent }) {
  return (
    <li className="mt-4 flex flex-col items-end first:mt-0">
      <p className="mb-1 flex max-w-full items-center gap-1.5 px-1 text-muted-foreground text-xs">
        <StickyNoteIcon aria-hidden className="size-3.5 shrink-0" />
        <span className="truncate">
          {[e.who, 'Note', ukClock(e.at)].filter(Boolean).join(' · ')}
        </span>
      </p>
      <p className={cn(BUBBLE, OURS.note, WORDS)}>{e.text}</p>
    </li>
  );
}

function Event({ e, joined }: { e: ThreadEvent; joined: boolean }) {
  const Icon = EVENT_ICONS[e.icon];
  return (
    <li
      className={cn(
        'mx-auto flex max-w-[92%] items-start justify-center gap-2 text-muted-foreground text-sm first:mt-0',
        joined ? 'mt-2' : 'mt-4'
      )}
    >
      <Icon aria-hidden className="mt-[3px] size-4 shrink-0" />
      <p className="min-w-0 [overflow-wrap:anywhere]">
        {e.text}{' '}
        <time dateTime={e.at.toISOString()} className="whitespace-nowrap">
          {ukClock(e.at)}
        </time>
      </p>
    </li>
  );
}

export function ThreadView({
  days,
  path,
}: {
  days: ThreadDay[];
  /** The conversation's own address, for words that go back in the box. */
  path: string;
}) {
  return days.map((day) => (
    <section key={day.items[0]?.id ?? day.title} className="mb-6 last:mb-0">
      <DayLine>{day.title}</DayLine>
      <ol>
        {day.items.map((item, i) => {
          const above = day.items[i - 1];
          if (item.kind === 'message') {
            return (
              <Message
                key={item.id}
                m={item}
                path={path}
                joined={carriesOn(item, above)}
              />
            );
          }
          if (item.kind === 'form') {
            return <Form key={item.id} f={item} />;
          }
          return item.icon === 'note' ? (
            <Note key={item.id} e={item} />
          ) : (
            <Event key={item.id} e={item} joined={above?.kind === 'event'} />
          );
        })}
      </ol>
    </section>
  ));
}
