import {
  dueToday,
  loadLatest,
  loadOpenCards,
  loadPendingActions,
  withoutNextStep,
} from '@/lib/ask/context';
import { currentUser } from '@repo/auth/server';
import { formatDistanceToNowStrict } from 'date-fns';
import type { Metadata } from 'next';
import { AskHome, type HomeData } from './ask-home';

export const metadata: Metadata = {
  title: 'Ask Kept',
  description: 'Ask anything. Your latest leads and replies.',
};

export const dynamic = 'force-dynamic';

/**
 * The first screen of the phone app (founders, 20 Dec 2026: "ask it
 * anything should be what I land on first when I open the app, with then
 * the latest notification/action showing as well"). The manifest opens
 * here. Reads only; every change goes through a tap.
 */

function greeting(now: Date): string {
  const hour = Number(
    now.toLocaleString('en-GB', {
      timeZone: 'Europe/London',
      hour: '2-digit',
      hour12: false,
    })
  );
  if (hour < 5) {
    return 'Working late';
  }
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

const ago = (d: Date) => `${formatDistanceToNowStrict(d)} ago`;

const AskPage = async () => {
  const now = new Date();
  const [user, cards, actions] = await Promise.all([
    currentUser().catch(() => null),
    loadOpenCards(),
    loadPendingActions(3),
  ]);
  const latest = await loadLatest(cards, now, 8);
  const due = dueToday(cards, now);
  const noStep = withoutNextStep(cards);
  const newThisWeek = latest.filter((l) => l.kind === 'new_lead').length;

  const summary: string[] = [];
  if (newThisWeek > 0) {
    summary.push(
      `${newThisWeek} new lead${newThisWeek === 1 ? '' : 's'} this week`
    );
  }
  if (due.length > 0) {
    summary.push(`${due.length} to do today`);
  }
  if (summary.length === 0) {
    summary.push(
      cards.length > 0
        ? `${cards.length} seller${cards.length === 1 ? '' : 's'} on the board`
        : 'A quiet board'
    );
  }

  const newest = latest.find((l) => l.kind === 'new_lead');
  const suggestions = [
    'Who should I call today?',
    'Leads by week',
    'Where do leads drop out?',
    newest
      ? `Tell me about ${newest.name.split(',')[0]}`
      : 'Why are we losing deals?',
    noStep.length > 0 ? 'Which cards have no next step?' : 'Calls this month',
  ];

  const data: HomeData = {
    hello: `${greeting(now)}${user?.firstName ? `, ${user.firstName}` : ''}.`,
    summary: summary.join(' · '),
    suggestions,
    due: due.slice(0, 5).map((d) => ({
      dealId: d.dealId,
      name: d.name,
      note: d.note,
      when: d.at.toLocaleTimeString('en-GB', {
        timeZone: 'Europe/London',
        hour: '2-digit',
        minute: '2-digit',
      }),
      overdue: d.overdue,
    })),
    dueMore: Math.max(0, due.length - 5),
    latest: latest.map((l) => ({
      id: l.id,
      kind: l.kind,
      title: l.title,
      dealId: l.dealId,
      name: l.name,
      ago: ago(l.at),
    })),
    actions: {
      count: actions.count,
      top: actions.top.map((a) => ({
        id: a.id,
        title: a.title,
        priority: a.priority,
      })),
    },
  };

  return <AskHome data={data} />;
};

export default AskPage;
