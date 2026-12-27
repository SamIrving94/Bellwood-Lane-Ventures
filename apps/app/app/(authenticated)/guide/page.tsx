import { loadNeedsYou } from '@/lib/needs-you-queries';
import { threadPath } from '@/lib/seller-people';
import { signedInOnly } from '@/lib/signed-in';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Page, Panel, Section } from '../components/page-frame';
import { TourRows } from './tour-rows';
import { TOURS, type TourId } from './tours';

export const metadata: Metadata = {
  title: 'Guide — Kept',
  description: 'A short tour of each part of the app.',
};

export const dynamic = 'force-dynamic';

/** Somebody real to show a seller's page with: first on the list, or newest. */
async function anySeller(): Promise<string | null> {
  const { items } = await loadNeedsYou();
  const first = items[0]?.card.id;
  if (first) {
    return first;
  }
  const newest = await database.deal
    .findFirst({ orderBy: { createdAt: 'desc' }, select: { id: true } })
    .catch(() => null);
  return newest?.id ?? null;
}

const Keys = ({ children }: { children: ReactNode }) => (
  <kbd className="whitespace-nowrap rounded-md border bg-secondary/60 px-2 py-0.5 font-medium font-sans text-sm">
    {children}
  </kbd>
);

const KEYS: { keys: string[]; does: string }[] = [
  { keys: ['Ctrl K', '/'], does: 'Find a seller, a page or a setting' },
  { keys: ['Ctrl Enter'], does: 'Send the message you are writing' },
  { keys: ['Esc'], does: 'Close what is open' },
];

export default async function GuidePage() {
  await signedInOnly();
  const seller = await anySeller();
  const row = (id: TourId, url?: string) => ({
    id,
    title: TOURS[id].title,
    line: TOURS[id].line,
    url,
  });

  return (
    <Page
      title="Guide"
      width="text"
      intro="Short tours of the real app. Each one opens the page and points at what is on it. Nothing gets changed."
    >
      <Panel flush>
        <TourRows rows={[row('menu')]} />
      </Panel>
      <Section title="Every day">
        <Panel flush>
          <TourRows
            rows={[
              row('home'),
              // Nobody to show yet: that one waits for the first seller.
              ...(seller ? [row('seller', threadPath(seller))] : []),
              row('pipeline'),
              row('scout'),
            ]}
          />
        </Panel>
      </Section>
      <Section title="Now and then">
        <Panel flush>
          <TourRows rows={[row('appraisals'), row('marketing')]} />
        </Panel>
      </Section>
      <Section
        title="On a keyboard"
        className="mouse:flex hidden"
        intro="On a Mac, use ⌘ in place of Ctrl."
      >
        <Panel flush>
          <dl className="divide-y">
            {KEYS.map(({ keys, does }) => (
              <div
                key={does}
                className="flex min-h-14 items-center justify-between gap-4 px-5 py-2"
              >
                <dt>{does}</dt>
                <dd className="flex shrink-0 items-center gap-2 text-muted-foreground text-sm">
                  {keys.map((k, i) => (
                    <span key={k} className="flex items-center gap-2">
                      {i > 0 && 'or'}
                      <Keys>{k}</Keys>
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      </Section>
    </Page>
  );
}
