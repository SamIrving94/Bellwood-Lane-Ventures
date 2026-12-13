import { CHANGELOG, getChange } from '@/lib/changelog';
import { loadEntryComments } from '@/lib/changelog/comments-db';
import { getFounderSession } from '@repo/auth/server';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Button } from '@repo/design-system/components/ui/button';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '../../components/header';
import {
  type CommentItem,
  Comments,
  SwitchOnComments,
} from '../components/comments';
import { GuidePlayer } from '../components/guide-player';
import { Rich, plain } from '../components/rich-text';

export const dynamic = 'force-dynamic';

const REPO_PULLS = 'https://github.com/SamIrving94/Bellwood-Lane-Ventures/pull';

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const entry = getChange(id);
  return {
    title: entry
      ? `${plain(entry.title)} — Changelog — Kept`
      : 'Changelog — Kept',
  };
}

const formatDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/London',
  });

const formatWhen = (d: Date) =>
  d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/London',
  });

export default async function ChangePage({ params }: Params) {
  // Checked here as well as in the layout: a layout does not re-run on
  // every navigation.
  const session = await getFounderSession();
  if (!session) {
    notFound();
  }

  const { id } = await params;
  const entry = getChange(id);
  if (!entry) {
    notFound();
  }

  const position = CHANGELOG.findIndex((e) => e.id === entry.id);
  const newer = position > 0 ? CHANGELOG[position - 1] : undefined;
  const older = CHANGELOG[position + 1];

  const state = await loadEntryComments(entry.id);
  const comments: CommentItem[] = state.on
    ? state.comments.map((c) => ({
        id: c.id,
        authorName: c.authorName,
        body: c.body,
        when: formatWhen(c.createdAt),
        mine: c.authorId === session.userId,
      }))
    : [];

  return (
    <>
      <Header
        pages={[{ title: 'Changelog', url: '/changelog' }]}
        page={plain(entry.title)}
      />
      <article className="mx-auto w-full max-w-3xl space-y-8 p-4 pt-0">
        <Link
          href="/changelog"
          className="text-muted-foreground text-sm hover:underline"
        >
          ← All changes
        </Link>

        <header className="space-y-3">
          <p className="text-4xl" aria-hidden="true">
            {entry.emoji}
          </p>
          <h1 className="font-semibold text-2xl">{plain(entry.title)}</h1>
          <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-sm">
            <span>{formatDate(entry.date)}</span>
            <Badge variant="outline">{entry.area}</Badge>
            <span>· For: {entry.who}</span>
          </div>
          <p className="text-lg">
            <Rich text={entry.intro} />
          </p>
        </header>

        <section className="space-y-2 rounded-xl border-wax border-l-4 bg-wax/5 p-4">
          <h2 className="font-semibold">Why it matters</h2>
          <p>
            <Rich text={entry.value} />
          </p>
        </section>

        {entry.steps.length > 0 ? (
          <section className="space-y-3">
            <h2 className="font-semibold text-xl">How to use it</h2>
            <GuidePlayer steps={entry.steps} />
          </section>
        ) : null}

        <section className="space-y-3">
          <h2 className="font-semibold text-xl">What changed</h2>
          <ul className="space-y-2">
            {entry.bullets.map((b) => (
              <li key={b.text} className="flex gap-3">
                <span aria-hidden="true">{b.emoji}</span>
                <span>
                  <Rich text={b.text} />
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            {entry.cta ? (
              <Button asChild>
                <Link href={entry.cta.href}>{entry.cta.label} →</Link>
              </Button>
            ) : null}
            {entry.prs?.length ? (
              <span className="text-muted-foreground text-xs">
                The detail:{' '}
                {entry.prs.map((n, i) => (
                  <span key={n}>
                    {i > 0 ? ', ' : ''}
                    <a
                      href={`${REPO_PULLS}/${n}`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline-offset-2 hover:underline"
                    >
                      #{n}
                    </a>
                  </span>
                ))}
              </span>
            ) : null}
          </div>
        </section>

        <section id="comments" className="scroll-mt-20 space-y-3 border-t pt-6">
          <h2 className="font-semibold text-xl">Comments</h2>
          {state.on ? (
            <Comments entryId={entry.id} comments={comments} />
          ) : (
            <SwitchOnComments />
          )}
        </section>

        <nav className="flex justify-between gap-4 border-t pt-6 text-sm">
          {older ? (
            <Link href={`/changelog/${older.id}`} className="hover:underline">
              ← Older: {plain(older.title)}
            </Link>
          ) : (
            <span />
          )}
          {newer ? (
            <Link
              href={`/changelog/${newer.id}`}
              className="text-right hover:underline"
            >
              Newer: {plain(newer.title)} →
            </Link>
          ) : null}
        </nav>
      </article>
    </>
  );
}
