import {
  CHANGELOG,
  CHANGE_AREAS,
  type ChangeArea,
  byMonth,
  getChange,
  monthLabel,
} from '@/lib/changelog';
import {
  loadCommentCounts,
  loadRecentComments,
} from '@/lib/changelog/comments-db';
import { isFounder } from '@repo/auth/server';
import { Badge } from '@repo/design-system/components/ui/badge';
import { cn } from '@repo/design-system/lib/utils';
import { MessageSquareIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '../components/header';
import { Rich, plain } from './components/rich-text';

export const metadata: Metadata = {
  title: 'Changelog — Kept',
  description: 'Every change, why it matters, and how to use it',
};

export const dynamic = 'force-dynamic';

const formatDay = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Europe/London',
  });

const formatWhen = (d: Date) =>
  d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/London',
  });

const isArea = (v: string | undefined): v is ChangeArea =>
  (CHANGE_AREAS as readonly string[]).includes(v ?? '');

export default async function ChangelogPage({
  searchParams,
}: {
  searchParams: Promise<{ area?: string }>;
}) {
  // The (authenticated) layout already turns non-founders away; checked
  // here too because a layout does not re-run on every navigation.
  if (!(await isFounder())) {
    notFound();
  }

  const { area: rawArea } = await searchParams;
  const area = isArea(rawArea) ? rawArea : null;
  const entries = area ? CHANGELOG.filter((e) => e.area === area) : CHANGELOG;

  const [counts, recent] = await Promise.all([
    loadCommentCounts(),
    loadRecentComments(5),
  ]);

  return (
    <>
      <Header pages={[]} page="Changelog" />
      <div className="mx-auto w-full max-w-4xl space-y-8 p-4 pt-0">
        <div className="space-y-2">
          <h1 className="font-semibold text-2xl">Changelog</h1>
          <p className="text-muted-foreground">
            Every change from the last six months. Each one says{' '}
            <strong>why it matters</strong> and shows{' '}
            <strong>how to use it</strong>, step by step. Comment on any of
            them.
          </p>
        </div>

        {recent.on && recent.comments.length > 0 ? (
          <section className="space-y-2 rounded-xl border bg-muted/30 p-4">
            <h2 className="flex items-center gap-2 font-semibold text-sm">
              <MessageSquareIcon className="size-4" /> Latest comments
            </h2>
            <ul className="space-y-2">
              {recent.comments.map((c) => (
                <li key={c.id} className="text-sm">
                  <Link
                    href={`/changelog/${c.entryId}#comments`}
                    className="hover:underline"
                  >
                    <span className="font-medium">{c.authorName}</span> on{' '}
                    <span className="font-medium">
                      {plain(getChange(c.entryId)?.title ?? c.entryId)}
                    </span>
                    <span className="text-muted-foreground">
                      {' '}
                      · {formatWhen(c.createdAt)}
                    </span>
                    <span className="block truncate text-muted-foreground">
                      {c.body}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <nav aria-label="Filter by area" className="flex flex-wrap gap-2">
          <Link
            href="/changelog"
            className={cn(
              'rounded-full border px-3 py-1 text-sm',
              area ? 'hover:bg-muted' : 'bg-foreground text-background'
            )}
          >
            Everything ({CHANGELOG.length})
          </Link>
          {CHANGE_AREAS.map((a) => {
            const n = CHANGELOG.filter((e) => e.area === a).length;
            if (n === 0) {
              return null;
            }
            return (
              <Link
                key={a}
                href={`/changelog?area=${encodeURIComponent(a)}`}
                className={cn(
                  'rounded-full border px-3 py-1 text-sm',
                  a === area
                    ? 'bg-foreground text-background'
                    : 'hover:bg-muted'
                )}
              >
                {a} ({n})
              </Link>
            );
          })}
        </nav>

        {byMonth(entries).map((group) => (
          <section key={group.month} className="space-y-3">
            <h2 className="sticky top-0 z-10 bg-background/95 py-2 font-semibold text-lg backdrop-blur">
              {monthLabel(group.month)}
            </h2>
            <ul className="space-y-3">
              {group.entries.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`/changelog/${e.id}`}
                    className="block rounded-xl border p-4 transition-colors hover:border-wax hover:bg-wax/5"
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-2xl" aria-hidden="true">
                        {e.emoji}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">
                            {plain(e.title)}
                          </span>
                          <Badge variant="outline">{e.area}</Badge>
                        </div>
                        <p className="text-muted-foreground text-sm">
                          <Rich text={e.value} />
                        </p>
                        <p className="flex items-center gap-3 text-muted-foreground text-xs">
                          <span>{formatDay(e.date)}</span>
                          {e.steps.length > 0 ? (
                            <span>▶ {e.steps.length}-step guide</span>
                          ) : null}
                          {counts[e.id] ? (
                            <span className="flex items-center gap-1">
                              <MessageSquareIcon className="size-3" />
                              {counts[e.id]}
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
