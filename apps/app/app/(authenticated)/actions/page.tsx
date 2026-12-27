import { loadTodos } from '@/lib/home-queries';
import { linkWords, todoLink } from '@/lib/todo-links';
import { todoText, todoTitle } from '@/lib/todo-words';
import { ukPast } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DidNotLoad } from '../components/did-not-load';
import { OpenLinkedRow } from '../components/open-linked-row';
import { Page } from '../components/page-frame';
import { Prose } from '../components/prose';
import { buttonStyle } from '../components/seller/button-style';
import { type Todo, TodoGroups } from './components/todo-groups';

export const metadata: Metadata = {
  title: 'To do — Kept',
  description: 'What the app has put aside for you.',
};

export const dynamic = 'force-dynamic';

const HOME = { title: 'Home', url: '/' };

/** The call the morning briefing suggests: what to do, and why. */
function suggestion(metadata: unknown): { call: string; why: string } | null {
  const desk =
    metadata && typeof metadata === 'object'
      ? (metadata as { desk?: unknown }).desk
      : null;
  if (!desk || typeof desk !== 'object') {
    return null;
  }
  const { call, why } = desk as { call?: unknown; why?: unknown };
  return typeof call === 'string' && call
    ? { call, why: typeof why === 'string' ? why : '' }
    : null;
}

/**
 * Everything the app has put aside that is not a seller waiting (those are on
 * Home). What another page deals with is one line that goes there; the rest
 * can be read and ticked off here.
 */
const TodoPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const now = new Date();
  const loaded = await loadTodos().catch((err) => {
    console.error('[to do] could not be read', err);
    return null;
  });
  if (!loaded) {
    return (
      <Page title="To do" back={HOME}>
        <DidNotLoad>Your to-dos did not load.</DidNotLoad>
      </Page>
    );
  }

  const groups = loaded.map((g) => ({
    key: g.key,
    label: g.label,
    elsewhere: g.elsewhere.map((r) => ({
      id: r.id,
      title: r.title,
      href: r.href,
      urgent: r.urgent,
      when: ukPast(r.createdAt, now),
    })),
    here: g.here.map((t): Todo => {
      const link = todoLink(t);
      const about = todoText(t.description);
      const advice = suggestion(t.metadata);
      return {
        id: t.id,
        status: 'open',
        title: todoTitle(t.title),
        urgent: t.priority === 'critical',
        when: ukPast(t.createdAt, now),
        link: link ? { href: link, title: linkWords(link) } : null,
        body: (
          <>
            {advice && (
              <div className="rounded-xl bg-well px-4 py-3">
                <p className="font-semibold">Our suggestion: {advice.call}</p>
                {advice.why && (
                  <p className="mt-0.5 text-muted-foreground">{advice.why}</p>
                )}
              </div>
            )}
            {about && <Prose>{about}</Prose>}
          </>
        ),
      };
    }),
  }));

  return (
    <Page
      title="To do"
      back={HOME}
      width="text"
      intro="Things the app has put aside for you. Sellers waiting to hear from you are on Home."
    >
      <OpenLinkedRow gone="That one is already done." />
      <TodoGroups
        groups={groups}
        empty={
          <Link href="/" className={`${buttonStyle(false)} px-5`}>
            Back to Home
          </Link>
        }
      />
    </Page>
  );
};

export default TodoPage;
