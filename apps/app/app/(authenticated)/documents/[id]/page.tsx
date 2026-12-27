import { type Line, isUnread, paperTitle, readGrant } from '@/lib/grant-words';
import { cardName, detailsPath } from '@/lib/seller-people';
import { signedInOnly } from '@/lib/signed-in';
import { ukOn } from '@/lib/uk-time';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Nothing } from '../../components/nothing';
import { Page, Panel, Section } from '../../components/page-frame';
import { buttonStyle } from '../../components/seller/button-style';
import { Note } from '../../components/tone';
import { Remove } from './remove';

export const metadata: Metadata = {
  title: 'A document — Kept',
};

export const dynamic = 'force-dynamic';

/** Each answer over the words it came from, which need the whole line. */
const Part = ({ title, lines }: { title: string; lines: Line[] }) =>
  lines.length > 0 && (
    <Section title={title}>
      <Panel flush>
        <ul>
          {lines.map((l) => (
            <li
              key={`${l.label} ${l.value}`}
              className="border-t px-5 py-3.5 text-muted-foreground text-sm [overflow-wrap:anywhere] first:border-t-0"
            >
              {l.label && <p>{l.label}</p>}
              <p className="font-semibold text-base text-foreground">
                {l.value}
              </p>
              {l.more && <p className="text-foreground">{l.more}</p>}
              {l.from && <p className="mt-0.5">{l.from}</p>}
            </li>
          ))}
        </ul>
      </Panel>
    </Section>
  );

/** What one grant says, each thing with the words it was read from. */
const DocumentPage = async ({
  params,
}: { params: Promise<{ id: string }> }) => {
  await signedInOnly();
  const now = new Date();
  const { id } = await params;
  const paper = await database.documentExtract.findUnique({ where: { id } });
  if (!paper) {
    notFound();
  }
  const seller = paper.dealId
    ? await database.deal.findUnique({
        where: { id: paper.dealId },
        select: { id: true, sellerName: true, address: true },
      })
    : null;
  const grant = readGrant(paper.extractJson);
  const unread = isUnread(paper);

  return (
    <Page
      title={paperTitle(paper)}
      intro={
        unread ? null : (
          <>
            {grant.kind ?? 'A document'}, read {ukOn(paper.createdAt, now)}.
            {seller && (
              <>
                {' '}
                For{' '}
                <Link
                  href={detailsPath(seller.id)}
                  className="font-medium text-link underline underline-offset-4"
                >
                  {cardName(seller)}
                </Link>
                .
              </>
            )}{' '}
            Check it against the paper before you rely on it.
          </>
        )
      }
      back={{ title: 'Documents', url: '/documents' }}
      width="text"
      className="gap-8"
    >
      {unread ? (
        <Nothing
          title="This one could not be read."
          hint="Only a grant of probate or letters of administration can be read. If it is one of those, upload it again."
        >
          <Link href="/documents" className={`${buttonStyle(true)} px-5`}>
            Upload it again
          </Link>
        </Nothing>
      ) : (
        <>
          {!grant.sure && (
            <Note tone="warn" title="The app was not sure about this one.">
              Check every line against the paper.
            </Note>
          )}
          <Part title="Who can sell" lines={grant.people} />
          <Part title="The address on it" lines={grant.homes} />
          <Part title="The estate" lines={grant.estate} />
          {grant.missing.length > 0 && (
            <p className="text-muted-foreground text-sm">
              It does not name {joined(grant.missing)}.
            </p>
          )}
        </>
      )}
      <Remove id={id} />
    </Page>
  );
};

/** "a solicitor", or "an address or a solicitor". */
const joined = (what: string[]): string =>
  what.length < 2
    ? what.join('')
    : `${what.slice(0, -1).join(', ')} or ${what.at(-1)}`;

export default DocumentPage;
