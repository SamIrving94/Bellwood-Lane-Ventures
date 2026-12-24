import {
  type ThreadDay,
  type ThreadEvent,
  type ThreadIcon,
  type ThreadMessage,
  messageLabel,
} from '@/lib/seller-thread-items';
import { ukClock } from '@/lib/uk-time';
import {
  CalendarCheckIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  FileTextIcon,
  type LucideIcon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareIcon,
  PhoneIcon,
  PhoneIncomingIcon,
  PhoneMissedIcon,
  StickyNoteIcon,
  Undo2Icon,
  XIcon,
} from 'lucide-react';
import Link from 'next/link';

/**
 * A conversation as people read one: theirs on the left, ours on the right,
 * and a grey line for a call or a form in between. Only the words written
 * that time; anything left out is one tap away. No data loading here, so it
 * can be drawn with made-up rows.
 */

const EVENT_ICONS: Record<ThreadIcon, LucideIcon> = {
  form: FileTextIcon,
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

const VIA_ICONS: Record<ThreadMessage['via'], LucideIcon> = {
  text: MessageSquareIcon,
  email: MailIcon,
  page: FileTextIcon,
};

/** Past this an email is a letter: the start shows, the rest is one tap. */
const LONG = 900;
const START = 600;

function Fold({ label, body }: { label: string; body: string }) {
  return (
    <details className="group">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm opacity-80 [&::-webkit-details-marker]:hidden">
        <ChevronDownIcon
          aria-hidden
          className="h-4 w-4 transition-transform group-open:rotate-180"
        />
        {label}
      </summary>
      <p className="whitespace-pre-wrap break-words border-current/30 border-l-2 pb-1 pl-3 text-sm opacity-90">
        {body}
      </p>
    </details>
  );
}

function Words({ m }: { m: ThreadMessage }) {
  if (!m.text) {
    return (
      <p className="text-base opacity-80">
        We did not keep a copy of the words.
      </p>
    );
  }
  if (m.folded) {
    return <Fold label="Read this email" body={m.text} />;
  }
  const long = m.text.length > LONG;
  const shown = long ? `${m.text.slice(0, START).trimEnd()}…` : m.text;
  const whole = m.full ?? (long ? m.text : null);
  return (
    <>
      <p className="whitespace-pre-wrap break-words text-base leading-relaxed">
        {shown}
      </p>
      {whole && <Fold label="Show the whole email" body={whole} />}
    </>
  );
}

function bubble(m: ThreadMessage): string {
  if (m.aside) {
    return `border-dashed bg-transparent ${m.ours ? 'rounded-br-md' : 'rounded-bl-md'}`;
  }
  return m.ours
    ? 'rounded-br-md border-transparent bg-foreground text-background dark:bg-accent dark:text-accent-foreground'
    : 'rounded-bl-md bg-card';
}

function Message({ m }: { m: ThreadMessage }) {
  const Icon = VIA_ICONS[m.via];
  return (
    <li className={`flex flex-col ${m.ours ? 'items-end' : 'items-start'}`}>
      <p className="mb-1 flex max-w-full items-center gap-1.5 px-1 text-muted-foreground text-sm">
        <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{messageLabel(m)}</span>
      </p>
      <div
        className={`max-w-[86%] rounded-2xl border px-4 py-2.5 ${bubble(m)}`}
      >
        {m.subject && (
          <p className="break-words font-semibold text-sm">{m.subject}</p>
        )}
        <Words m={m} />
        {m.attachments && (
          <p className="mt-1.5 break-words text-sm">📎 {m.attachments}</p>
        )}
      </div>
      {m.gmail && (m.aside || m.attachments) && (
        <a
          href={m.gmail}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center px-1 text-primary text-sm underline underline-offset-4"
        >
          {m.aside ? 'Answer this one in Gmail' : 'Open it in Gmail'}
        </a>
      )}
      {m.problem && (
        <p className="mt-1 max-w-[86%] px-1 font-medium text-destructive text-sm">
          {m.problem}
        </p>
      )}
    </li>
  );
}

function Event({ e }: { e: ThreadEvent }) {
  const Icon = EVENT_ICONS[e.icon];
  const row =
    'flex items-start gap-3 rounded-xl bg-secondary px-4 py-2.5 text-[15px] leading-snug';
  const inside = (
    <>
      <Icon
        aria-hidden
        className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
      />
      <span className="min-w-0 flex-1 break-words">
        {e.text}
        {e.href && (
          <span className="block text-primary text-sm underline underline-offset-4">
            See what they put
          </span>
        )}
      </span>
      <time
        dateTime={e.at.toISOString()}
        className="shrink-0 text-muted-foreground text-sm"
      >
        {ukClock(e.at)}
      </time>
    </>
  );
  return (
    <li>
      {e.href ? (
        <Link href={e.href} className={row}>
          {inside}
        </Link>
      ) : (
        <div className={row}>{inside}</div>
      )}
    </li>
  );
}

export function ThreadView({ days }: { days: ThreadDay[] }) {
  return (
    <div className="flex flex-col gap-6">
      {days.map((day) => (
        <section key={day.items[0]?.id ?? day.title}>
          <h2 className="mb-3 text-center text-muted-foreground text-sm">
            {day.title}
          </h2>
          <ol className="flex flex-col gap-3">
            {day.items.map((item) =>
              item.kind === 'message' ? (
                <Message key={item.id} m={item} />
              ) : (
                <Event key={item.id} e={item} />
              )
            )}
          </ol>
        </section>
      ))}
    </div>
  );
}
