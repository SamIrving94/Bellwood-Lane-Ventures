import {
  CHANGELOG,
  CHANGE_AREAS,
  getChange,
  monthLabel,
} from '@/lib/changelog';
import {
  loadCommentCounts,
  loadRecentComments,
} from '@/lib/changelog/comments-db';
import { shortDay } from '@/lib/uk-time';
import { isFounder } from '@repo/auth/server';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LinkRow } from '../components/link-row';
import { Page, Panel, Section } from '../components/page-frame';
import { type Change, Changes } from './components/changes';
import { plain } from './components/rich-text';

export const metadata: Metadata = {
  title: 'Changelog — Kept',
  description: 'Every change, why it matters, and how to use it.',
};

export const dynamic = 'force-dynamic';

const monthOf = (date: string) => monthLabel(date.slice(0, 7));

export default async function ChangelogPage() {
  // The layout turns everybody else away, but it does not run again on every
  // tap, so it is checked here too.
  if (!(await isFounder())) {
    notFound();
  }
  const [counts, recent] = await Promise.all([
    loadCommentCounts(),
    loadRecentComments(3),
  ]);
  const now = new Date();
  const changes: Change[] = CHANGELOG.map((e) => ({
    id: e.id,
    emoji: e.emoji,
    title: plain(e.title),
    intro: plain(e.intro),
    area: e.area,
    month: monthOf(e.date),
    day: shortDay(new Date(`${e.date}T12:00:00Z`), now),
    comments: counts[e.id] ?? 0,
  }));
  const first = CHANGELOG.at(-1);

  return (
    <Page
      title="Changelog"
      width="text"
      intro={`Everything we have changed${first ? ` since ${monthOf(first.date)}` : ''}: why it matters, and how to use it.`}
    >
      {recent.on && recent.comments.length > 0 && (
        <Section title="Latest comments">
          <Panel flush>
            {recent.comments.map((c) => (
              <LinkRow
                key={c.id}
                href={`/changelog/${c.entryId}#comments`}
                title={
                  <span className="line-clamp-2 font-normal">{c.body}</span>
                }
              >
                {c.authorName}, on “{plain(getChange(c.entryId)?.title ?? '')}”
              </LinkRow>
            ))}
          </Panel>
        </Section>
      )}
      <Changes
        changes={changes}
        areas={CHANGE_AREAS.filter((a) => changes.some((c) => c.area === a))}
      />
    </Page>
  );
}
