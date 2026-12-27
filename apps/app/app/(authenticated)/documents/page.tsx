import { isUnread, paperTitle } from '@/lib/grant-words';
import { cardName } from '@/lib/seller-people';
import { signedInOnly } from '@/lib/signed-in';
import { ukPast } from '@/lib/uk-time';
import { calmAddress } from '@/lib/words';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { LinkRow } from '../components/link-row';
import { Page, Panel, Section } from '../components/page-frame';
import { ReadForm } from './read-form';

export const metadata: Metadata = {
  title: 'Documents — Kept',
};

export const dynamic = 'force-dynamic';

const MOST = 50;

/** Grants of probate, read by the app and kept as facts. */
const DocumentsPage = async () => {
  await signedInOnly();
  const now = new Date();
  const [papers, deals] = await Promise.all([
    database.documentExtract.findMany({
      orderBy: { createdAt: 'desc' },
      take: MOST,
      select: {
        id: true,
        createdAt: true,
        filename: true,
        deceasedName: true,
        primaryAddress: true,
        errorReason: true,
      },
    }),
    database.deal.findMany({
      where: { status: { notIn: ['completed', 'rejected', 'withdrawn'] } },
      select: { id: true, sellerName: true, address: true, postcode: true },
    }),
  ]);
  const sellers = deals
    .map((d): [string, string] => [
      d.id,
      [cardName(d), d.postcode].filter(Boolean).join(', '),
    ])
    .sort(([, a], [, b]) => a.localeCompare(b));

  return (
    <Page
      title="Documents"
      intro="Upload a grant of probate, and the app reads out who can sell, the address and the solicitor."
    >
      <ReadForm sellers={sellers} />
      {papers.length > 0 && (
        <Section title="Read so far">
          <Panel flush>
            {papers.map((p) => {
              const unread = isUnread(p);
              const place = p.primaryAddress && calmAddress(p.primaryAddress);
              return (
                <LinkRow
                  key={p.id}
                  href={`/documents/${p.id}`}
                  title={paperTitle(p)}
                  look={unread}
                >
                  {unread ? 'Could not be read' : place || 'No address on it'}
                  {`. ${ukPast(p.createdAt, now)}`}
                </LinkRow>
              );
            })}
          </Panel>
        </Section>
      )}
    </Page>
  );
};

export default DocumentsPage;
