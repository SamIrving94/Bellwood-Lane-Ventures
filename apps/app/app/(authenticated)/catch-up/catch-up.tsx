'use client';

import type { SellerCardData } from '@/lib/seller-people';
import { together } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import { CalendarIcon, ClockIcon, XIcon } from 'lucide-react';
import Link from 'next/link';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { DidNotLoad } from '../components/did-not-load';
import { Tick } from '../components/home/all-done';
import { NoticeSpot } from '../components/notice-spot';
import { PageBar } from '../components/page-bar';
import { MARGINS, WIDTHS } from '../components/page-widths';
import { Choice } from '../components/pop-up';
import { buttonStyle } from '../components/seller/button-style';
import { useNeeds } from '../components/seller/needs-context';
import { useOnScreen } from '../components/seller/on-screen';
import {
  CallButton,
  MessageLink,
  WhatsAppButton,
} from '../components/seller/seller-buttons';
import { useSellerSheet } from '../components/seller/seller-sheet';
import { useSellerTap } from '../components/seller/taps';

/**
 * Sellers who went quiet, one at a time: ring them, give them a date, or let
 * them go. Every answer takes them off the list, so the next one is simply
 * whoever is first now, and Undo brings the last one back.
 */

export type QuietSeller = SellerCardData & {
  /** "Talking". */
  stage: string;
};

/** By then a pop-up has gone, and given the keyboard back. */
const POP_UP_CLOSED_MS = 300;

const WHEN = { title: 'When do you talk next?', note: 'Call' };

function OneSeller({
  seller,
  name,
  onSkip,
}: {
  seller: QuietSeller;
  name: RefObject<HTMLHeadingElement | null>;
  onSkip: () => void;
}) {
  const ask = useSellerSheet();
  const { tap } = useSellerTap(seller);
  const gaveUp = seller.kind === 'letgo';
  return (
    <div className="flex animate-rise flex-col gap-7">
      <article className="rounded-2xl border bg-card p-5 shadow-xs">
        <h2
          ref={name}
          tabIndex={-1}
          className="font-serif text-2xl leading-tight outline-none [overflow-wrap:anywhere]"
        >
          {seller.name}
        </h2>
        <p className="mt-1 text-base text-muted-foreground">
          {seller.where ?? 'No address yet'}
        </p>
        <p className="mt-0.5 text-base text-muted-foreground">
          {seller.stage}
          {seller.when && ` · ${seller.when}`}
        </p>
        <p className="mt-4 rounded-xl bg-muted/70 px-3.5 py-3 text-base [overflow-wrap:anywhere]">
          {together(seller.line)}
          {seller.small && (
            <span className="mt-1 block text-muted-foreground text-sm">
              {together(seller.small)}
            </span>
          )}
        </p>
        {seller.about && (
          <p className="mt-3 text-base text-muted-foreground">
            {together(seller.about)}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <CallButton seller={seller} main />
          <MessageLink seller={seller} label="Message" />
          <WhatsAppButton seller={seller} />
        </div>
      </article>

      <section className="flex flex-col gap-2">
        <h3 className="pb-0.5 font-semibold text-base">What happens next?</h3>
        <Choice
          icon={CalendarIcon}
          title="Book a date"
          hint="Off your list until then"
          onClick={() => ask({ seller, step: 'when', book: WHEN })}
        />
        <Choice
          icon={ClockIcon}
          title="Not now"
          hint="We ask them again in a few months"
          onClick={() => ask({ seller, step: 'later' })}
        />
        <Choice
          icon={XIcon}
          title="Close"
          hint={
            gaveUp ? 'Three tries, no reply' : 'Say why. Nothing is deleted'
          }
          onClick={() =>
            gaveUp
              ? tap({ kind: 'close', reason: 'No reply' })
              : ask({ seller, step: 'why' })
          }
        />
        <button
          type="button"
          onClick={onSkip}
          className="mx-auto min-h-12 rounded-lg px-6 font-medium text-base text-muted-foreground hover:text-foreground"
        >
          Skip for now
        </button>
      </section>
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
    <section className="flex animate-rise flex-col items-center gap-1 py-12 text-center">
      <Tick />
      <h2 className="font-serif text-2xl">
        {none ? 'Nobody has gone quiet' : 'That is everyone'}
      </h2>
      {!none && (
        <p className="text-base text-muted-foreground">
          {dealtWith} sorted{skipped > 0 && `, ${skipped} skipped`}.
        </p>
      )}
      <div className="mt-6 flex w-full max-w-xs flex-col gap-2">
        <Link href="/" className={`${buttonStyle(true)} px-5`}>
          Back to Home
        </Link>
        {skipped > 0 && (
          <button type="button" onClick={again} className={buttonStyle(false)}>
            Go through the {skipped} again
          </button>
        )}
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
  const { going } = useNeeds();
  const [skipped, setSkipped] = useState<string[]>([]);
  const [atStart] = useState(sellers.length);
  // Someone else may go quiet while this is open.
  const total = Math.max(atStart, sellers.length);
  const here = sellers.filter((s) => going.get(s.dealId) !== 'leaving');
  const left = here.filter((s) => !skipped.includes(s.dealId));
  const done = total - left.length;
  const seller = left[0];
  useOnScreen(seller?.dealId ?? null);

  // The buttons are at the bottom, so on a phone they had scrolled down, and
  // the one the keyboard was on has gone with the seller before.
  const name = useRef<HTMLHeadingElement>(null);
  const shown = useRef(seller?.dealId);
  useEffect(() => {
    if (shown.current === seller?.dealId) {
      return;
    }
    shown.current = seller?.dealId;
    window.scrollTo({ top: 0, behavior: 'instant' });
    const wait = setTimeout(() => {
      if (document.activeElement === document.body) {
        name.current?.focus({ preventScroll: true });
      }
    }, POP_UP_CLOSED_MS);
    return () => clearTimeout(wait);
  }, [seller?.dealId]);

  return (
    <>
      <PageBar
        title="Catch up"
        back={{ title: 'Home', url: '/' }}
        pinned
        width="text"
      >
        {seller && (
          <p className="px-2 text-base text-muted-foreground tabular-nums">
            {done + 1} of {total}
          </p>
        )}
      </PageBar>
      {/* The next answer is at the bottom, so what became of the last one is
          said here, in the room over the next name. */}
      <div
        className={cn(
          MARGINS,
          WIDTHS.text,
          'sticky top-[calc(var(--strip)+var(--safe-top)+--spacing(14))] z-20'
        )}
      >
        <NoticeSpot className="absolute inset-x-4 top-0 md:inset-x-10 md:max-w-[26rem]" />
      </div>
      <div
        className={cn(
          MARGINS,
          WIDTHS.text,
          'flex flex-1 flex-col gap-11 pt-1 pb-10'
        )}
      >
        {total > 0 && (
          // The words above say the same thing, so a screen reader skips this.
          <div
            aria-hidden="true"
            className="h-1.5 overflow-hidden rounded-full bg-secondary"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${(done / total) * 100}%` }}
            />
          </div>
        )}
        {!complete && <DidNotLoad />}
        {seller && (
          <OneSeller
            key={seller.dealId}
            seller={seller}
            name={name}
            onSkip={() => {
              setSkipped((ids) => [...ids, seller.dealId]);
              window.scrollTo(0, 0);
            }}
          />
        )}
        {!seller && complete && (
          <Finished
            dealtWith={total - here.length}
            skipped={here.length}
            again={() => setSkipped([])}
          />
        )}
      </div>
    </>
  );
}
