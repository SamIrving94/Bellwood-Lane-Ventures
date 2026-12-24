import type { InboxRow } from '@/lib/inbox-list';
import {
  ChevronDownIcon,
  FileTextIcon,
  type LucideIcon,
  MailIcon,
  MessageSquareIcon,
  PhoneIncomingIcon,
} from 'lucide-react';
import Link from 'next/link';

const VIA: Record<InboxRow['via'], { icon: LucideIcon; label: string }> = {
  text: { icon: MessageSquareIcon, label: 'Text' },
  email: { icon: MailIcon, label: 'Email' },
  page: { icon: FileTextIcon, label: 'Form' },
  call: { icon: PhoneIncomingIcon, label: 'Call' },
};

/** This many show at first. The rest are one tap away. */
const SHOW = 25;

/** One person: who, when, and what was last said. The whole row opens it. */
function Row({ row }: { row: InboxRow }) {
  const via = VIA[row.via];
  return (
    <Link
      href={row.href}
      className="block px-4 py-3.5 active:bg-accent md:hover:bg-accent"
    >
      <span className="flex items-baseline gap-2">
        {row.waiting && (
          <span className="h-2.5 w-2.5 shrink-0 self-center rounded-full bg-wax">
            <span className="sr-only">Waiting</span>
          </span>
        )}
        <span
          className={`truncate text-foreground text-lg leading-tight ${row.waiting ? 'font-bold' : 'font-medium'}`}
        >
          {row.name}
        </span>
        {row.tag && (
          <span className="shrink-0 text-[15px] text-muted-foreground">
            {row.tag}
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-1.5 pl-2 text-muted-foreground text-sm">
          <via.icon aria-label={via.label} className="h-4 w-4" />
          {row.when}
        </span>
      </span>
      <span
        className={`mt-1 line-clamp-2 block break-words text-base leading-snug ${
          row.failed ? 'text-destructive' : ''
        } ${row.waiting || row.failed ? '' : 'text-muted-foreground'}`}
      >
        {row.line}
      </span>
    </Link>
  );
}

function List({ rows }: { rows: InboxRow[] }) {
  return (
    <ul className="divide-y">
      {rows.map((r) => (
        <li key={r.key}>
          <Row row={r} />
        </li>
      ))}
    </ul>
  );
}

const BOX = 'overflow-hidden rounded-2xl border bg-card';

/** <details>, so it opens before any script loads. */
function More({ label, rows }: { label: string; rows: InboxRow[] }) {
  return (
    <details className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 text-base [&::-webkit-details-marker]:hidden">
        <span className="flex-1 font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {rows.length}
        </span>
        <ChevronDownIcon
          aria-hidden
          className="h-5 w-5 shrink-0 text-muted-foreground transition group-open:rotate-180"
        />
      </summary>
      <div className="border-t">
        <List rows={rows} />
      </div>
    </details>
  );
}

export function InboxGroup({
  title,
  rows,
}: { title: string; rows: InboxRow[] }) {
  if (rows.length === 0) {
    return null;
  }
  const older = rows.slice(SHOW);
  return (
    <section>
      <h2 className="mb-2.5 font-semibold text-base text-muted-foreground">
        {title}
      </h2>
      <div className={BOX}>
        <List rows={rows.slice(0, SHOW)} />
        {older.length > 0 && (
          <div className="border-t">
            <More label="Older" rows={older} />
          </div>
        )}
      </div>
    </section>
  );
}

/** Closed until it is wanted. */
export function InboxFold({
  title,
  rows,
}: { title: string; rows: InboxRow[] }) {
  return rows.length > 0 ? (
    <div className={BOX}>
      <More label={title} rows={rows} />
    </div>
  ) : null;
}
