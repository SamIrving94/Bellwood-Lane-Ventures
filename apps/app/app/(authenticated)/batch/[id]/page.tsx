import { homeWords, whyNot } from '@/lib/batch/words';
import { aboutPounds } from '@/lib/money';
import { ukOn } from '@/lib/uk-time';
import { getFounderSession } from '@repo/auth/server';
import { database } from '@repo/database';
import { DownloadIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';
import { FoldRow } from '../../components/fold-row';
import { Nothing } from '../../components/nothing';
import { Page, Panel, Section } from '../../components/page-frame';
import { BAR_BUTTON } from '../../components/seller/button-style';
import { type Valued, ValuedHomes, whereIs } from './rows';
import { TryAgain, ValueThem } from './value-them';

export const metadata: Metadata = {
  title: 'A list of homes — Kept',
};

export const dynamic = 'force-dynamic';

const homes = (n: number) => `${n} home${n === 1 ? '' : 's'}`;

async function loadList(id: string) {
  const list = await database.propertyBatch.findUnique({
    where: { id },
    select: {
      id: true,
      label: true,
      createdAt: true,
      totalItems: true,
      processedItems: true,
      priorBatchId: true,
      uploadedBy: true,
    },
  });
  if (!list) {
    return null;
  }
  const [items, before] = await Promise.all([
    database.propertyBatchItem.findMany({
      where: { batchId: id },
      orderBy: { rowIndex: 'asc' },
      omit: { resultJson: true, signalsJson: true },
    }),
    list.priorBatchId
      ? database.propertyBatchItem.findMany({
          where: { batchId: list.priorBatchId },
          select: { id: true, dedupeKey: true, address: true, postcode: true },
        })
      : [],
  ]);
  const here = new Set(items.map((i) => i.dedupeKey));
  return {
    list,
    items,
    gone: before.filter((home) => !here.has(home.dedupeKey)),
  };
}

type Item = NonNullable<Awaited<ReturnType<typeof loadList>>>['items'][number];

const isValued = (i: Item): i is Item & Valued =>
  i.discountPercent !== null && i.estimatedMarketValuePence !== null;

/** One uploaded list: what is left to value, then the best discounts. */
const ListPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const [found, session] = await Promise.all([
    loadList((await params).id),
    getFounderSession(),
  ]);
  if (!found) {
    notFound();
  }
  const { list, items, gone } = found;
  const valued = items
    .filter(isValued)
    .sort((a, b) => b.discountPercent - a.discountPercent);
  const noPrice = items.filter((i) => i.status === 'done' && !isValued(i));
  const waiting = items.filter((i) => i.status === 'pending');
  const failed = items.filter((i) => ['error', 'skipped'].includes(i.status));
  const job = {
    id: list.id,
    all: items.length,
    done: items.length - waiting.length,
  };
  const fresh = items.filter((i) => i.changeStatus === 'new').length;
  return (
    <Page
      title={list.label}
      intro={[
        `${homes(items.length)}, uploaded ${ukOn(list.createdAt, new Date())}.`,
        list.priorBatchId && `${fresh} new since the list before.`,
      ]
        .filter(Boolean)
        .join(' ')}
      back={{ title: 'Value a list', url: '/batch' }}
      // The sheet itself can only be fetched by whoever uploaded it.
      actions={
        waiting.length === 0 &&
        list.uploadedBy === session?.userId && (
          <a
            href={`/api/admin/batch-export/${list.id}`}
            download
            className={BAR_BUTTON}
          >
            <DownloadIcon aria-hidden className="size-[1.125rem]" />
            Download
          </a>
        )
      }
    >
      <ValueThem list={job} />
      {items.length === 0 && (
        <Nothing title="There are no homes on this list." />
      )}
      {valued.length > 0 && (
        <Section
          title="Biggest discount first"
          intro="Our figures are on the careful side: each is marked down for the condition the home is in."
        >
          <ValuedHomes homes={valued} hasLast={Boolean(list.priorBatchId)} />
        </Section>
      )}
      <Rest>
        {waiting.length > 0 && (
          <FoldRow
            title="Still to value"
            status={homes(waiting.length)}
            open={job.done === 0}
          >
            <Homes
              homes={waiting}
              say={(home) => homeWords(home)}
              label="What the app read"
            />
          </FoldRow>
        )}
        {noPrice.length > 0 && (
          <FoldRow
            title="No price on the sheet"
            status={`${homes(noPrice.length)}. Add a price and upload the sheet again to see the discount.`}
            open={valued.length === 0}
          >
            <Homes
              homes={noPrice}
              say={(home) =>
                home.estimatedMarketValuePence
                  ? `Worth about ${aboutPounds(home.estimatedMarketValuePence)}`
                  : homeWords(home)
              }
            />
          </FoldRow>
        )}
        {failed.length > 0 && (
          <FoldRow title="Could not be valued" status={homes(failed.length)}>
            <Homes homes={failed} say={(home) => whyNot(home.error).why} />
            <Again job={job} failed={failed} />
          </FoldRow>
        )}
        {gone.length > 0 && (
          <FoldRow
            title="Gone since the list before"
            status={homes(gone.length)}
          >
            <Homes homes={gone} />
          </FoldRow>
        )}
      </Rest>
    </Page>
  );
};

export default ListPage;

/** One card for all of them, or none when there is nothing to say. */
function Rest({ children }: { children: (React.ReactNode | false)[] }) {
  return children.some(Boolean) ? (
    <Panel flush>
      {children.map((row, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: four fixed places
        <Fragment key={i}>{row}</Fragment>
      ))}
    </Panel>
  ) : null;
}

function Homes<
  H extends { id: string; address: string; postcode: string | null },
>({
  homes: list,
  say,
  label,
}: { homes: H[]; say?: (home: H) => string; label?: string }) {
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {list.map((home) => (
        <li key={home.id} className="leading-snug [overflow-wrap:anywhere]">
          <span className="block font-medium">{whereIs(home)}</span>
          {say && (
            <span className="block text-muted-foreground text-sm">
              {say(home)}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Again({
  job,
  failed,
}: { job: { id: string; all: number; done: number }; failed: Item[] }) {
  const count = failed.filter(
    (i) => i.status === 'error' && whyNot(i.error).again
  ).length;
  return count > 0 ? <TryAgain list={job} count={count} /> : null;
}
