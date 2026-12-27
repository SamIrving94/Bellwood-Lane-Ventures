import { ukPast } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import type { ParseStatus } from '@repo/database/generated/client';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FoldRow } from '../components/fold-row';
import { Page, Panel, Section } from '../components/page-frame';
import { buttonStyle } from '../components/seller/button-style';
import { PasteForm } from './paste-form';

export const metadata: Metadata = {
  title: 'Paste a message — Kept',
  description: 'Turn a WhatsApp message about a home into one on Scout.',
};

export const dynamic = 'force-dynamic';

const RECENT = 20;

const CAME_OF_IT: Record<ParseStatus, { say: string; look: boolean }> = {
  parsed: { say: 'On Scout', look: false },
  manual_review: { say: 'Needs a look', look: true },
  failed: { say: 'Could not be read', look: true },
  pending: { say: 'Being read', look: false },
};

/** "3 bed terrace in M14, probate sale…": enough to know which one it was. */
const FIRST_WORDS = 70;

function firstWords(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > FIRST_WORDS
    ? `${line.slice(0, line.lastIndexOf(' ', FIRST_WORDS)).replace(/[.,;:!?]+$/, '')}…`
    : line;
}

/**
 * A home somebody mentioned in a WhatsApp group, pasted in by a person.
 * Nothing reads WhatsApp by itself: the only way to do that broke its rules
 * and risked the number being banned (founder, 23 Nov 2026).
 */
const PasteMessagePage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const now = new Date();
  const messages = await database.whatsAppIntake.findMany({
    orderBy: { receivedAt: 'desc' },
    take: RECENT,
  });
  return (
    <Page
      title="Paste a message"
      width="text"
      intro="Seen a home for sale in a WhatsApp group? Paste the message here, and we will read it and put the home on Scout."
    >
      <PasteForm />
      {messages.length > 0 && (
        <Section title="Pasted before">
          <Panel flush>
            {messages.map((m) => {
              const { say, look } = CAME_OF_IT[m.parseStatus];
              const from = [m.senderName, m.groupName]
                .filter(Boolean)
                .join(', ');
              return (
                <FoldRow
                  key={m.id}
                  title={firstWords(m.rawText)}
                  status={`${say}. ${ukPast(m.receivedAt, now)}`}
                  look={look}
                >
                  <p className="max-w-[38rem] whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">
                    {m.rawText}
                  </p>
                  {from && (
                    <p className="mt-2 text-muted-foreground">From {from}</p>
                  )}
                  {(m.scoutLeadId || m.founderActionId) && (
                    <div className="mt-4 flex">
                      <Link
                        href={
                          m.scoutLeadId
                            ? `/leads/${m.scoutLeadId}`
                            : `/actions#${m.founderActionId}`
                        }
                        className={`${buttonStyle(false)} px-5 sm:flex-none`}
                      >
                        {m.scoutLeadId ? 'Open the home' : 'Sort it out'}
                      </Link>
                    </div>
                  )}
                </FoldRow>
              );
            })}
          </Panel>
        </Section>
      )}
    </Page>
  );
};

export default PasteMessagePage;
