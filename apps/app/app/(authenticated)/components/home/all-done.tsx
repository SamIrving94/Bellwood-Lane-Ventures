import type { Booked } from '@/lib/needs-you';
import { stepWhen } from '@/lib/pipeline-stages';
import { cardName } from '@/lib/seller-people';
import { firstName } from '@repo/database/person-name';
import { PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { buttonStyle } from '../seller/button-style';

/** A tick that draws itself. Once: this is the end of the job. */
export const Tick = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 72 72"
    className="mb-2 size-18 fill-none stroke-link"
  >
    <circle cx="36" cy="36" r="34" className="fill-accent stroke-none" />
    <path
      d="M23 37.5 32.5 47 50 27.5"
      pathLength={1}
      strokeWidth={4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="[stroke-dasharray:1] motion-safe:animate-[draw_.45s_.12s_ease-out_backwards]"
    />
  </svg>
);

export function AllDone({ next, now }: { next?: Booked; now: Date }) {
  return (
    <section className="flex animate-rise flex-col items-center gap-1 pt-6 pb-12 text-center">
      <Tick />
      <p className="font-semibold text-lg">Nobody is waiting on you.</p>
      {next && (
        <p className="text-base text-muted-foreground">
          Next is {firstName(next.card.sellerName) ?? cardName(next.card)},{' '}
          {stepWhen(next.at, next.card.nextStepNote, now)}.
        </p>
      )}
    </section>
  );
}

/** Before the first enquiry ever. "All done" would be odd on day one. */
export function FirstDay() {
  return (
    <section className="mb-9 flex flex-col items-start gap-5 rounded-2xl border bg-card p-5 shadow-xs">
      <p className="text-base">
        Enquiries from the website and Facebook land here by themselves, the
        moment someone sends one.
      </p>
      <Link
        href="/pipeline?add=1"
        className={`${buttonStyle(false)} flex-none px-5`}
      >
        <PlusIcon aria-hidden className="size-[1.125rem]" />
        Add a seller by hand
      </Link>
    </section>
  );
}
