import { CHANGELOG, type ChangelogEntry, getChange } from '@/lib/changelog';
import { loadEntryComments } from '@/lib/changelog/comments-db';
import { signedInOnly } from '@/lib/signed-in';
import { shortDay, ukPast } from '@/lib/uk-time';
import { getFounderSession } from '@repo/auth/server';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OutsideLink } from '../../components/outside-link';
import { Page, Section } from '../../components/page-frame';
import { buttonStyle } from '../../components/seller/button-style';
import { Note } from '../../components/tone';
import { Comments, SwitchOnComments } from '../components/comments';
import { GuidePlayer } from '../components/guide-player';
import { Rich, plain } from '../components/rich-text';

export const dynamic = 'force-dynamic';

const PULLS = 'https://github.com/SamIrving94/Bellwood-Lane-Ventures/pull';

/** Every page got its new look on this day, and some buttons a new name. */
const NEW_LOOK = '2026-12-26';

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await signedInOnly();
  const entry = getChange((await params).id);
  return { title: entry ? `${plain(entry.title)} — Kept` : 'Changelog — Kept' };
}

export default async function ChangePage({ params }: Params) {
  // Checked here as well as in the layout, which does not run on every tap.
  const session = await getFounderSession();
  const entry = getChange((await params).id);
  if (!(session && entry)) {
    notFound();
  }
  const at = CHANGELOG.indexOf(entry);
  const comments = await loadEntryComments(entry.id);
  const looksOld =
    entry.date < NEW_LOOK && entry.steps.some((s) => s.surface === 'dashboard');

  return (
    <Page
      title={plain(entry.title)}
      width="text"
      back={{ title: 'Changelog', url: '/changelog' }}
      intro={
        <>
          <p>
            <Rich text={entry.intro} />
          </p>
          <p className="mt-2 text-sm">
            {shortDay(new Date(`${entry.date}T12:00:00Z`))} · {entry.area} ·
            For: {entry.who}
          </p>
        </>
      }
    >
      <Note tone="good" title="Why it matters">
        <p className="text-base">
          <Rich text={entry.value} />
        </p>
      </Note>

      {entry.steps.length > 0 && (
        <Section
          title="How to use it"
          intro={
            looksOld &&
            'The app has had a new look since. A button or two may have a new name.'
          }
        >
          <GuidePlayer steps={entry.steps} />
        </Section>
      )}

      <Section title="What changed">
        <ul className="flex flex-col gap-3.5">
          {entry.bullets.map((b) => (
            <li key={b.text} className="flex gap-3">
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-xl border bg-card text-lg"
              >
                {b.emoji}
              </span>
              <span className="min-w-0 pt-1 [overflow-wrap:anywhere]">
                <Rich text={b.text} />
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {entry.cta && (
            <Link
              href={entry.cta.href}
              className={`${buttonStyle(true)} px-5 sm:flex-none`}
            >
              {entry.cta.label}
            </Link>
          )}
          {entry.prs?.map((n) => (
            <OutsideLink key={n} href={`${PULLS}/${n}`}>
              The code, number {n}
            </OutsideLink>
          ))}
        </div>
      </Section>

      <Section id="comments" title="Comments">
        {comments.on ? (
          <Comments
            entryId={entry.id}
            comments={comments.comments.map((c) => ({
              id: c.id,
              who: c.authorName,
              body: c.body,
              when: ukPast(c.createdAt),
              mine: c.authorId === session.userId,
            }))}
          />
        ) : (
          <SwitchOnComments />
        )}
      </Section>

      <nav
        aria-label="Other changes"
        className="grid gap-2 border-t pt-4 sm:grid-cols-2"
      >
        <Other entry={CHANGELOG[at + 1]} way="older" />
        <Other entry={CHANGELOG[at - 1]} way="newer" />
      </nav>
    </Page>
  );
}

function Other({
  entry,
  way,
}: { entry?: ChangelogEntry; way: 'older' | 'newer' }) {
  if (!entry) {
    return null;
  }
  const older = way === 'older';
  const Arrow = older ? ArrowLeftIcon : ArrowRightIcon;
  return (
    <Link
      href={`/changelog/${entry.id}`}
      className={`flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-accent ${older ? '' : 'flex-row-reverse text-right sm:col-start-2'}`}
    >
      <Arrow aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <span className="min-w-0">
        <span className="block text-muted-foreground text-sm">
          {older ? 'Before this' : 'After this'}
        </span>
        <span className="block font-medium leading-snug [overflow-wrap:anywhere]">
          {plain(entry.title)}
        </span>
      </span>
    </Link>
  );
}
