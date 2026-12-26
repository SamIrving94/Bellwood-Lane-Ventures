'use client';

import { workdayFrom } from '@/lib/days-off';
import type { NeedKind, WroteBy } from '@/lib/needs-you';
import { OWN_STEPS } from '@/lib/pipeline-stages';
import { type SellerPerson, dialable, threadPath } from '@/lib/seller-people';
import {
  CheckIcon,
  type LucideIcon,
  MessageCircleIcon,
  MessageSquareIcon,
  PhoneIcon,
  XIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { SellerLink } from '../person/seller-link';
import { writeTo } from '../thread/write-to';
import { buttonStyle } from './button-style';
import { useNeeds } from './needs-context';
import { useSellerSheet } from './seller-sheet';
import { useSellerTap } from './taps';

/**
 * The buttons on a seller's card. The first one is the thing to do; the last
 * says it is done. Words on every button, never an icon alone.
 */

function Label({
  icon: Icon,
  children,
}: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <>
      {/* On the smallest phones the words need all the room. */}
      {Icon && (
        <Icon
          aria-hidden
          className="size-[1.125rem] shrink-0 max-[359px]:hidden"
        />
      )}
      {children}
    </>
  );
}

/** Rings them, and asks how it went when you come back to the app. */
export function CallButton({
  seller,
  main = false,
  inBar = false,
}: {
  seller: SellerPerson;
  main?: boolean;
  /** At the top of a seller's page: with large text only the phone fits. */
  inBar?: boolean;
}) {
  const ask = useSellerSheet();
  const number = dialable(seller.phone);
  if (!number) {
    return null;
  }
  return (
    <a
      href={`tel:${number}`}
      onClick={() => ask({ seller, called: true })}
      className={buttonStyle(main)}
    >
      {inBar ? (
        <>
          <PhoneIcon aria-hidden className="size-[1.125rem] shrink-0" />
          <span className="@max-[16rem]/bar:sr-only">Call</span>
        </>
      ) : (
        <Label icon={PhoneIcon}>Call</Label>
      )}
    </a>
  );
}

/** Opens WhatsApp with the founders' draft. They press Send there. */
export function WhatsAppButton({ seller }: { seller: SellerPerson }) {
  const { tap } = useSellerTap(seller);
  if (!seller.whatsapp) {
    return null;
  }
  return (
    <a
      href={seller.whatsapp}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => tap({ kind: 'whatsapp' })}
      className={buttonStyle(false)}
    >
      <Label icon={MessageCircleIcon}>WhatsApp</Label>
    </a>
  );
}

/** Everything said so far, and the cursor in the box to answer in. */
export function MessageLink({
  seller,
  main = false,
  label = seller.waiting ? 'Reply' : 'Message',
}: { seller: SellerPerson; main?: boolean; label?: string }) {
  return (
    <SellerLink
      dealId={seller.dealId}
      name={seller.name}
      onClick={(e) => {
        if (writeTo(threadPath(seller.dealId))) {
          e.preventDefault();
        }
      }}
      className={buttonStyle(main)}
    >
      <Label icon={MessageSquareIcon}>{label}</Label>
    </SellerLink>
  );
}

export function DoneButton({
  seller,
  main = false,
}: { seller: SellerPerson; main?: boolean }) {
  const ask = useSellerSheet();
  return (
    <button
      type="button"
      onClick={() => ask({ seller })}
      className={buttonStyle(main)}
    >
      <Label icon={CheckIcon}>
        {seller.job?.kind === 'viewed' ? 'Say how it went' : 'Done'}
      </Label>
    </button>
  );
}

function LetGoButtons({ seller }: { seller: SellerPerson }) {
  const { diary } = useNeeds();
  const { isPending, tap } = useSellerTap(seller);
  return (
    <>
      <button
        type="button"
        disabled={isPending}
        onClick={() => tap({ kind: 'close', reason: 'No reply' })}
        className={buttonStyle(true)}
      >
        <Label icon={XIcon}>Close</Label>
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() =>
          tap({
            kind: 'book',
            at: workdayFrom(new Date(), 1, 10, diary.backOn).toISOString(),
            note: OWN_STEPS.oneMore,
          })
        }
        className={buttonStyle(false)}
      >
        One more try
      </button>
    </>
  );
}

export function SellerButtons({
  seller,
  kind,
  by,
}: { seller: SellerPerson; kind: NeedKind; by: WroteBy | null }) {
  if (kind === 'letgo') {
    return (
      <div className="flex flex-wrap gap-2">
        <LetGoButtons seller={seller} />
      </div>
    );
  }
  if (seller.job && kind !== 'wrote') {
    // The home is seen, or the offer is due: saying so is the thing to do.
    return (
      <div className="flex flex-wrap gap-2">
        <DoneButton seller={seller} main />
        <CallButton seller={seller} />
      </div>
    );
  }
  const canRing = dialable(seller.phone) !== null;
  if (seller.stopped) {
    // A text or a WhatsApp is what they asked us to stop.
    return (
      <div className="flex flex-wrap gap-2">
        <CallButton seller={seller} main />
        {seller.email && (
          <MessageLink seller={seller} main={!canRing} label="Email" />
        )}
        <DoneButton seller={seller} />
      </div>
    );
  }
  // Somebody who rang wants a call back, not a message.
  const write = !canRing || (kind === 'wrote' && by !== 'call');
  const whatsapp = kind === 'new' && seller.whatsapp !== null;
  return (
    <div className="flex flex-wrap gap-2">
      {write && <MessageLink seller={seller} main />}
      <CallButton seller={seller} main={!write} />
      {whatsapp && <WhatsAppButton seller={seller} />}
      {!(write || whatsapp) && <MessageLink seller={seller} label="Message" />}
      <DoneButton seller={seller} />
    </div>
  );
}
