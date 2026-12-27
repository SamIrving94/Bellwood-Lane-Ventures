import { signedInOnly } from '@/lib/signed-in';
import { ukPast } from '@/lib/uk-time';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { LinkRow } from '../components/link-row';
import { Page, Panel, Section } from '../components/page-frame';
import { UploadForm } from './components/upload-form';

export const metadata: Metadata = {
  title: 'Value a list — Kept',
};

export const dynamic = 'force-dynamic';

const MOST = 30;

type List = { totalItems: number; processedItems: number };

const howFar = ({ totalItems: all, processedItems: done }: List) => {
  const homes = `${all} home${all === 1 ? '' : 's'}`;
  if (done >= all) {
    return `${homes}, all looked at.`;
  }
  return done === 0
    ? `${homes}, none valued yet.`
    : `${homes}, ${all - done} still to value.`;
};

/** A partner's spreadsheet of homes, valued one by one and put in order. */
const ListsPage = async () => {
  await signedInOnly();
  const now = new Date();
  const lists = await database.propertyBatch.findMany({
    orderBy: { createdAt: 'desc' },
    take: MOST,
    select: {
      id: true,
      createdAt: true,
      label: true,
      totalItems: true,
      processedItems: true,
    },
  });
  return (
    <Page
      title="Value a list"
      intro="Upload a spreadsheet of homes. The app values each one and puts the biggest discounts first."
    >
      <UploadForm />
      {lists.length > 0 && (
        <Section title="Lists so far">
          <Panel flush>
            {lists.map((list) => (
              <LinkRow
                key={list.id}
                href={`/batch/${list.id}`}
                title={list.label}
                look={list.processedItems < list.totalItems}
              >
                {howFar(list)} {ukPast(list.createdAt, now)}
              </LinkRow>
            ))}
          </Panel>
        </Section>
      )}
    </Page>
  );
};

export default ListsPage;
