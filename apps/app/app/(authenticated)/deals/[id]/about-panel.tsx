'use client';

import { setTextAssistant } from '@/app/actions/deals/texts';
import type { About } from '@/lib/seller-details';
import type { SellerField } from '@/lib/seller-form';
import {
  type SellerPerson,
  dialable,
  readablePhone,
  threadPath,
} from '@/lib/seller-people';
import {
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  SparklesIcon,
} from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { PopUpButton, QUIET_BUTTON } from '../../components/form-pop-up';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { EditSeller } from './edit-seller';

/**
 * Everything we know about a seller, in the order you need it on the phone to
 * them: how to reach them, the home, why, and what we wrote down. A gap says
 * "Add", because a missing number is a job to do and not a blank.
 */

function Fact({
  label,
  side,
  children,
}: { label: string; side?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-t px-5 py-2.5 first:border-t-0">
      <div className="min-w-0 flex-1 py-0.5">
        <dt className="text-muted-foreground text-sm">{label}</dt>
        <dd className="text-base leading-snug [overflow-wrap:anywhere]">
          {children}
        </dd>
      </div>
      {/* The words line up with "Edit", not the edge of the button. */}
      {side && <span className="-mr-2 shrink-0">{side}</span>}
    </div>
  );
}

const LINK = 'font-medium text-link underline-offset-4 hover:underline';

/** Tall enough for a thumb without pushing the lines apart. */
const TALL = '-my-2 inline-block py-2';

const mapLink = (place: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

const COPIED_MS = 2000;

/** The link this seller books a call with, to paste wherever you are. */
function CopyBookingLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(link).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), COPIED_MS);
      },
      // No clipboard here, so show the page itself to copy from.
      () => window.open(link, '_blank', 'noopener')
    );
  return (
    <button type="button" onClick={copy} className={QUIET_BUTTON}>
      {copied ? (
        <CheckIcon aria-hidden className="size-4" />
      ) : (
        <CopyIcon aria-hidden className="size-4" />
      )}
      <span aria-live="polite">{copied ? 'Copied' : 'Copy link'}</span>
    </button>
  );
}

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
    <Panel flush className="h-fit">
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
      <dl className="border-t">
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
            <Link
              href={`${threadPath(dealId)}?send=email`}
              replace
              className={`${LINK} ${TALL}`}
            >
              {form.email}
            </Link>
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
          {about.address ? place : edit('Add', 'address')}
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
              side={<CopyBookingLink link={about.bookingLink} />}
            >
              They pick a time to talk
            </Fact>
          )
        )}
        {about.texts && <WhoAnswersTexts dealId={dealId} texts={about.texts} />}
        {about.notes && (
          <Fact label="Our notes">
            <span className="block whitespace-pre-wrap py-0.5 leading-normal">
              {about.notes}
            </span>
          </Fact>
        )}
        {about.special && <Fact label="Special">{about.special}</Fact>}
        {(about.enquiries.length > 0 || about.scoutLeadId) && (
          <Fact label="Came from">
            {about.enquiries.map((e) => (
              <Link
                key={e.id}
                href={`/quotes/${e.id}`}
                className={`${LINK} block w-fit py-1`}
              >
                {e.title}, {e.when}
              </Link>
            ))}
            {about.scoutLeadId && (
              <Link
                href={`/leads/${about.scoutLeadId}`}
                className={`${LINK} block w-fit py-1`}
              >
                A home the scout found
              </Link>
            )}
          </Fact>
        )}
      </dl>
    </Panel>
  );
}
