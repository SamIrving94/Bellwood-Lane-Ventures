import { POST_TYPES } from '@/lib/todo-links';
import { database } from '@repo/database';
import type { ReactNode } from 'react';
import { Page } from '../components/page-frame';
import { Tabs } from '../components/tabs';

const none = () => 0;

/** The three halves of Marketing share one heading and one row of tabs. */
export async function MarketingPage({
  now,
  actions,
  children,
}: {
  now: 'post' | 'guides' | 'done';
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [posts, guides] = await Promise.all([
    database.founderAction
      .count({
        where: {
          type: { in: POST_TYPES },
          status: { in: ['pending', 'in_progress'] },
        },
      })
      .catch(none),
    database.guidePost.count({ where: { status: 'draft' } }).catch(none),
  ]);
  return (
    <Page
      title="Marketing"
      width="text"
      actions={actions}
      intro="Words the app has written for you. It never posts anything by itself."
    >
      <Tabs
        label="Marketing"
        now={now}
        tabs={[
          { key: 'post', title: 'To post', href: '/marketing', count: posts },
          {
            key: 'guides',
            title: 'Guides',
            href: '/marketing/guides',
            count: guides,
          },
          { key: 'done', title: 'Done', href: '/marketing/done' },
        ]}
        className="-mt-2 border-b md:gap-6"
      />
      {children}
    </Page>
  );
}
