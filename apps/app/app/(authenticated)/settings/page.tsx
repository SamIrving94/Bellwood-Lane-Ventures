import { glued } from '@/lib/words';
import { currentUser } from '@repo/auth/server';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { LinkRow } from '../components/link-row';
import { Page, Panel, Section } from '../components/page-frame';
import { ThemeRow } from '../components/shell/theme-button';
import { type SettingsPage as Row, SETTINGS } from './pages';
import { STANDINGS, type Standing, type StandingKey } from './standing';

export const metadata: Metadata = {
  title: 'Settings — Kept',
};

export const dynamic = 'force-dynamic';

const Line = ({
  row,
  look,
  children,
}: { row: Row; look?: boolean; children: ReactNode }) => (
  <LinkRow href={row.url} icon={row.icon} title={row.title} look={look}>
    {children}
  </LinkRow>
);

/** Waits on its own, so one slow answer never holds the page up. */
async function StandingLine({
  row,
  of,
  userId,
}: { row: Row; of: StandingKey; userId: string }) {
  // Not being able to say is not worth a warning. The page itself will tell.
  const now: Standing | null = await STANDINGS[of](userId).catch(() => null);
  return (
    <Line row={row} look={now?.look}>
      <span className="animate-appear">{glued(now?.words ?? row.hint)}</span>
    </Line>
  );
}

const SettingsPage = async () => {
  const user = await currentUser();
  if (!user) {
    redirect('/sign-in');
  }
  const email = user.emailAddresses.at(0)?.emailAddress;
  return (
    <Page
      title="Settings"
      intro={email && `You are signed in as ${email}.`}
      width="text"
      className="gap-7"
    >
      {SETTINGS.map((group) => (
        <Section key={group.title} title={group.title}>
          <Panel flush>
            {group.pages.map((row) =>
              row.standing ? (
                <Suspense
                  key={row.url}
                  fallback={<Line row={row}>&nbsp;</Line>}
                >
                  <StandingLine row={row} of={row.standing} userId={user.id} />
                </Suspense>
              ) : (
                <Line key={row.url} row={row}>
                  {row.hint}
                </Line>
              )
            )}
            {group.look && <ThemeRow />}
          </Panel>
        </Section>
      ))}
    </Page>
  );
};

export default SettingsPage;
