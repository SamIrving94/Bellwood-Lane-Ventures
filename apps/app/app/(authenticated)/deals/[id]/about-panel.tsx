'use client';

import { setTextAssistant } from '@/app/actions/deals/texts';
import type { About } from '@/lib/seller-details';
import type { SellerField } from '@/lib/seller-form';
import {
  type SellerPerson,
  dialable,
  readablePhone,
} from '@/lib/seller-people';
import { together } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import { ArrowUpRightIcon, SparklesIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CopyButton } from '../../components/copy-button';
import { PopUpButton } from '../../components/form-pop-up';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { QUIET_BUTTON } from '../../components/seller/button-style';
import { WriteLink } from '../../components/thread/write-link';
import { EditSeller } from './edit-seller';

/**
 * Everything we know about a seller, in the order you need it on the phone to
 * them: how to reach them, the home, why, and what we wrote down. A gap says
 * "Add", because a missing number is a job to do and not a blank.
 */

function Fact({
  label,
  side,
  long = false,
  children,
}: {
  label: string;
  side?: ReactNode;
  /** Sentences, so never half a line where the facts stand two by two. */
  long?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] content-start items-center gap-x-3 border-t @min-[36rem]/about:nth-2:border-t-0 px-5 py-3 first:border-t-0',
        long && '@min-[36rem]/about:col-span-2'
      )}
    >
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="col-start-1 text-base leading-snug [overflow-wrap:anywhere]">
        {children}
      </dd>
      {/* The words line up with "Edit", not the edge of the button. */}
      {side && (
        <dd className="-my-1 -mr-2 col-start-2 row-span-2 row-start-1">
          {side}
        </dd>
      )}
    </div>
  );
}

const LINK = 'font-medium text-link underline-offset-4 hover:underline';

/** Tall enough for a thumb without pushing the lines apart. */
const TALL = '-my-2.5 inline-block py-2.5';

const mapLink = (place: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

function WhoAnswersTexts({
  dealId,
  texts,
}: { dealId: string; texts: NonNullable<About['texts']> }) {
  const { busy, save } = useSave();
  return (
    <Fact
      label="Their texts"
      side={
        texts.canSwitch && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              save(() => setTextAssistant(dealId, !texts.on), {
                say: texts.on
                  ? 'You are answering now.'
                  : 'Kept is answering again.',
              })
            }
            className={QUIET_BUTTON}
          >
            {texts.on ? 'Take over' : 'Let Kept answer'}
          </button>
        )
      }
    >
      {texts.line}
    </Fact>
  );
}

export function AboutPanel({
  seller,
  about,
}: { seller: SellerPerson; about: About }) {
  const { dealId, first } = seller;
  const { agent, form } = about;
  const ring = dialable(form.phone || null);
  const place = [about.address, about.postcode].filter(Boolean).join(', ');

  const edit = (label: string, start: SellerField | null = null) => (
    <PopUpButton
      label={label}
      className={start ? `${QUIET_BUTTON} -my-2.5 -ml-2` : QUIET_BUTTON}
    >
      {(popUp) => (
        <EditSeller
          {...popUp}
          dealId={dealId}
          first={agent ? null : first}
          saved={form}
          start={start}
        />
      )}
    </PopUpButton>
  );

  return (
    <Panel flush className="@container/about h-fit">
      <div className="flex items-center justify-between gap-3 py-3 pr-3 pl-5">
        <h2 className="min-w-0 truncate font-semibold text-lg">
          {first && !agent ? `About ${first}` : 'About them'}
        </h2>
        {edit('Edit')}
      </div>
      {about.summary && (
        <p className="mx-5 mb-4 rounded-xl bg-secondary/70 px-4 py-3 text-base leading-snug">
          {about.summary}
          <span className="mt-1.5 flex items-center gap-1.5 text-muted-foreground text-sm">
            <SparklesIcon aria-hidden className="size-3.5 text-link" />
            Written by Kept. Only you see it.
          </span>
        </p>
      )}
      <dl className="grid @min-[36rem]/about:grid-cols-2 border-t">
        {agent && (
          <Fact label="An agent sent this">
            {[agent.name, agent.firm].filter(Boolean).join(', ')}
            {[agent.phone, agent.email].filter(Boolean).map((line) => (
              <span key={line} className="block text-muted-foreground">
                {line}
              </span>
            ))}
          </Fact>
        )}
        <Fact label={agent ? 'The seller’s phone' : 'Phone'}>
          {form.phone ? (
            ring ? (
              <a
                href={`tel:${ring}`}
                className={`${LINK} ${TALL} tabular-nums`}
              >
                {readablePhone(form.phone)}
              </a>
            ) : (
              form.phone
            )
          ) : (
            edit('Add', 'phone')
          )}
        </Fact>
        <Fact label={agent ? 'The seller’s email' : 'Email'}>
          {form.email ? (
            <WriteLink
              dealId={dealId}
              way="email"
              className={`${LINK} ${TALL}`}
            >
              {form.email}
            </WriteLink>
          ) : (
            edit('Add', 'email')
          )}
        </Fact>
        <Fact
          label="Address"
          side={
            about.address && (
              <a
                href={mapLink(place)}
                target="_blank"
                rel="noopener noreferrer"
                className={QUIET_BUTTON}
              >
                Map
                <ArrowUpRightIcon aria-hidden className="size-4" />
              </a>
            )
          }
        >
          {about.address ? together(place) : edit('Add', 'address')}
          {!about.address && about.postcode && (
            <span className="block">{about.postcode} is all we have</span>
          )}
        </Fact>
        <Fact label="Home">{about.home ?? edit('Add', 'propertyType')}</Fact>
        {about.condition && <Fact label="Condition">{about.condition}</Fact>}
        {(about.why || about.whyInTheirWords) && (
          <Fact label="Why they are selling">
            {about.why}
            {about.whyInTheirWords && (
              <span className="block text-muted-foreground">
                “{about.whyInTheirWords}”
              </span>
            )}
          </Fact>
        )}
        {about.howSoon && <Fact label="How soon">{about.howSoon}</Fact>}
        {about.hoping && (
          <Fact label="Hoping for">
            <span className="tabular-nums">{about.hoping}</span>
          </Fact>
        )}
        {about.callTime && (
          <Fact label="Good time to call">{about.callTime}</Fact>
        )}
        {about.bookedCall ? (
          <Fact label="They booked a call">{about.bookedCall}</Fact>
        ) : (
          about.bookingLink && (
            <Fact
              label="Booking page"
              side={<CopyButton text={about.bookingLink} />}
            >
              They pick a time to talk
            </Fact>
          )
        )}
        {about.texts && <WhoAnswersTexts dealId={dealId} texts={about.texts} />}
        {about.notes && (
          <Fact label="Our notes" long>
            <span className="block whitespace-pre-wrap py-0.5 leading-normal">
              {about.notes}
            </span>
          </Fact>
        )}
        {about.special && <Fact label="Special">{about.special}</Fact>}
        {(about.enquiries.length > 0 || about.scoutLeadId) && (
          <Fact label="Came from">
            <div className="-my-2.5">
              {about.enquiries.map((e) => (
                <Link
                  key={e.id}
                  href={`/quotes/${e.id}`}
                  className={`${LINK} block w-fit py-2.5`}
                >
                  {e.title}, {e.when}
                </Link>
              ))}
              {about.scoutLeadId && (
                <Link
                  href={`/leads/${about.scoutLeadId}`}
                  className={`${LINK} block w-fit py-2.5`}
                >
                  A home the scout found
                </Link>
              )}
            </div>
          </Fact>
        )}
      </dl>
    </Panel>
  );
}
