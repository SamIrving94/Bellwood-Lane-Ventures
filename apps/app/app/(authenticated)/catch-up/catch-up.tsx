'use client';

import type { SellerCardData } from '@/lib/seller-people';
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  type LucideIcon,
  XIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DidNotLoad } from '../components/did-not-load';
import { buttonStyle } from '../components/seller/button-style';
import {
  CallButton,
  MessageLink,
  WhatsAppButton,
} from '../components/seller/seller-buttons';
import { useSellerSheet } from '../components/seller/seller-sheet';
import { useSellerTap } from '../components/seller/use-seller-tap';
import { BackButton } from '../components/thread/back-button';

/**
 * Sellers who went quiet, one at a time: ring them, give them a date, or let
 * them go. Every answer takes them off the list, so the next one is simply
 * whoever is first now, and Undo brings the last one back.
 */

export type QuietSeller = SellerCardData & {
  /** "Talking". */
  stage: string;
  /** Who they are, in a line. */
  about: string | null;
};

const WHEN = { title: 'When do you talk next?', note: 'Call' };

function Choice({
  icon: Icon,
  title,
  hint,
  onClick,
  disabled,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-16 w-full items-center gap-4 rounded-2xl border bg-card px-4 py-2.5 text-left transition active:scale-[0.99] active:bg-accent disabled:opacity-50 md:hover:bg-accent"
    >
      <Icon aria-hidden className="h-6 w-6 shrink-0 text-primary" />
      <span className="min-w-0">
        <span className="block font-semibold text-base">{title}</span>
        <span className="block text-muted-foreground text-sm">{hint}</span>
      </span>
    </button>
  );
}

function OneSeller({
  seller,
  onSkip,
}: { seller: QuietSeller; onSkip: () => void }) {
  const ask = useSellerSheet();
  const { isPending, tap } = useSellerTap(seller.dealId);
  const gaveUp = seller.kind === 'letgo';
  return (
    <div className="flex flex-col gap-5 motion-safe:animate-[fadeUp_.25s_ease-out]">
      <article className="rounded-2xl border bg-card p-5">
        <p className="flex items-baseline gap-2">
          <span className="font-semibold text-2xl leading-tight">
            {seller.name}
          </span>
          {seller.place && (
            <span className="shrink-0 text-base text-muted-foreground">
              {seller.place}
            </span>
          )}
        </p>
        <p className="mt-1 text-[15px] text-muted-foreground">
          {seller.stage}
          {seller.when && ` · ${seller.when}`}
        </p>
        {seller.about && (
          <p className="mt-3 text-base leading-snug">{seller.about}</p>
        )}
        <p className="mt-3 rounded-xl bg-secondary px-4 py-3 text-base leading-snug">
          {seller.line}
          {seller.small && (
            <span className="mt-1 block text-muted-foreground text-sm">
              {seller.small}
            </span>
          )}
        </p>
        <div className="mt-4 flex gap-2">
          <CallButton seller={seller} main />
          <MessageLink seller={seller} label="Open" />
          <WhatsAppButton seller={seller} />
        </div>
      </article>

      <div className="grid gap-2">
        <h2 className="font-semibold text-base text-muted-foreground">
          What happens next?
        </h2>
        <Choice
          icon={CalendarIcon}
          title="Book a date"
          hint="Off your list until then"
          disabled={isPending}
          onClick={() => ask({ seller, step: 'when', book: WHEN })}
        />
        <Choice
          icon={ClockIcon}
          title="Not now"
          hint="We ask them again in a few months"
          disabled={isPending}
          onClick={() => ask({ seller, step: 'later' })}
        />
        <Choice
          icon={XIcon}
          title="Close"
          hint={
            gaveUp ? 'Three tries, no reply' : 'Say why. Nothing is deleted'
          }
          disabled={isPending}
          onClick={() =>
            gaveUp
              ? tap({ kind: 'close', reason: 'No reply' })
              : ask({ seller, step: 'why' })
          }
        />
        <button
          type="button"
          disabled={isPending}
          onClick={onSkip}
          className="mx-auto min-h-12 px-6 font-medium text-base text-muted-foreground"
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}

function Finished({
  dealtWith,
  skipped,
  again,
}: { dealtWith: number; skipped: number; again: () => void }) {
  const none = dealtWith + skipped === 0;
  return (
    <section className="flex flex-col items-center gap-2 py-10 text-center">
      <span className="mb-2 flex h-20 w-20 items-center justify-center rounded-full bg-accent text-primary">
        <CheckIcon aria-hidden className="h-10 w-10" />
      </span>
      <h2 className="font-semibold text-xl">
        {none ? 'Nobody has gone quiet.' : 'That is everyone.'}
      </h2>
      {!none && (
        <p className="text-base text-muted-foreground">
          {dealtWith} sorted{skipped > 0 && `, ${skipped} skipped`}.
        </p>
      )}
      <div className="mt-5 flex w-full max-w-xs flex-col gap-2">
        {skipped > 0 && (
          <button type="button" onClick={again} className={buttonStyle(false)}>
            Go through the {skipped} again
          </button>
        )}
        <Link href="/" className={buttonStyle(true)}>
          Back to Home
        </Link>
      </div>
    </section>
  );
}

export function CatchUp({
  sellers,
  complete,
}: {
  sellers: QuietSeller[];
  /** False when the list did not all load, so "everyone" would be a lie. */
  complete: boolean;
}) {
  const [skipped, setSkipped] = useState<string[]>([]);
  const [atStart] = useState(sellers.length);
  const left = sellers.filter((s) => !skipped.includes(s.dealId));
  // Someone else may go quiet while this is open.
  const total = Math.max(atStart, sellers.length);
  const done = total - left.length;
  const seller = left[0];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-8">
      <div className="-ml-2 flex items-center gap-1">
        <BackButton />
        <h1 className="flex-1 font-bold text-xl">Catch up</h1>
        {seller && (
          <p className="text-base text-muted-foreground tabular-nums">
            {done + 1} of {total}
          </p>
        )}
      </div>
      {total > 0 && (
        // The words above say the same thing, so a screen reader skips this.
        <div
          aria-hidden="true"
          className="-mt-3 h-1.5 overflow-hidden rounded-full bg-secondary"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      )}
      {!complete && <DidNotLoad />}
      {seller && (
        <OneSeller
          key={seller.dealId}
          seller={seller}
          onSkip={() => {
            setSkipped((ids) => [...ids, seller.dealId]);
            window.scrollTo(0, 0);
          }}
        />
      )}
      {!seller && complete && (
        <Finished
          dealtWith={total - sellers.length}
          skipped={sellers.length}
          again={() => setSkipped([])}
        />
      )}
    </div>
  );
}
