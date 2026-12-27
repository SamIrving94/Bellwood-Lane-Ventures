import { readablePhone } from '@/lib/seller-people';
import { signedInOnly } from '@/lib/signed-in';
import { shortDay } from '@/lib/uk-time';
import { together } from '@/lib/words';
import { brand } from '@repo/brand';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { CopyButton } from '../components/copy-button';
import { Nothing } from '../components/nothing';
import { Page, Panel } from '../components/page-frame';
import { PersonRow } from '../components/person-row';

export const metadata: Metadata = {
  title: 'Partners — Kept',
  description: 'Estate agents who have told us about a home.',
};

export const dynamic = 'force-dynamic';

const MOST = 200;

const sent = (count: number) =>
  count === 1 ? '1 home or visit' : `${count} homes and visits`;

/**
 * An agent gets a line here the first time they send a home through the
 * website. Their count goes up with each home, and each visit through their
 * own link (apps/web: api/quote and partners/[code]).
 */
export default async function PartnersPage() {
  await signedInOnly();
  const agents = await database.agentAccount.findMany({
    orderBy: [{ totalReferrals: 'desc' }, { createdAt: 'desc' }],
    take: MOST,
    select: {
      id: true,
      firmName: true,
      contactName: true,
      email: true,
      phone: true,
      postcode: true,
      referralCode: true,
      totalReferrals: true,
      createdAt: true,
    },
  });
  const now = new Date();

  return (
    <Page
      title="Partners"
      width="text"
      intro="Estate agents who have told us about a home on the website. Each one has a link of their own to send people."
    >
      {agents.length === 0 ? (
        <Nothing
          title="No agents yet."
          hint="When an estate agent fills in the form on our website, they show here."
        />
      ) : (
        <Panel flush>
          <ul>
            {agents.map((a) => (
              <PersonRow
                key={a.id}
                name={a.firmName}
                line={[
                  a.contactName,
                  a.postcode,
                  a.phone && readablePhone(a.phone),
                ]
                  .filter(Boolean)
                  .join(', ')}
                phone={a.phone}
                email={a.email}
              >
                <span className="block text-muted-foreground text-sm leading-snug">
                  {together(
                    `${sent(a.totalReferrals)} since ${shortDay(a.createdAt, now)}`
                  )}
                </span>
                <span className="-mb-2 -ml-2 block">
                  <CopyButton
                    label="Copy their link"
                    text={`${brand.url}/partners/${a.referralCode}`}
                  />
                </span>
              </PersonRow>
            ))}
          </ul>
        </Panel>
      )}
    </Page>
  );
}
