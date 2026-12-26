import { aboutPounds, pounds } from '@/lib/money';
import { shortDay } from '@/lib/uk-time';
import { calmAddress } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import { lean } from './groups';

export type SoldHome = {
  address: string;
  postcode: string;
  appraisedAt: Date;
  pointEstimatePence: number;
  lowPence: number | null;
  highPence: number | null;
  soldPricePence: number | null;
  soldDate: Date | null;
};

/** Further out than this is worth a look. */
const FAR = 0.1;

const inRange = ({ soldPricePence, lowPence, highPence }: SoldHome) =>
  soldPricePence !== null &&
  lowPence !== null &&
  highPence !== null &&
  soldPricePence >= lowPence &&
  soldPricePence <= highPence;

/** What we said, what it sold for, and how far out we were. */
export function Sold({ home, label }: { home: SoldHome; label?: string }) {
  const sold = home.soldPricePence;
  const out = sold ? (home.pointEstimatePence - sold) / sold : null;
  return (
    <li className="border-t py-3.5 first:border-t-0">
      <div className="flex items-baseline justify-between gap-4">
        <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">
          {label && <span className="font-normal">{label}: </span>}
          {[home.address && calmAddress(home.address), home.postcode]
            .filter(Boolean)
            .join(', ')}
        </p>
        {out !== null && (
          <p
            className={cn(
              'shrink-0 text-right font-semibold tabular-nums',
              Math.abs(out) > FAR && 'text-bad-ink'
            )}
          >
            {lean(out)}
          </p>
        )}
      </div>
      <p className="text-muted-foreground text-sm">
        We said {aboutPounds(home.pointEstimatePence)} on{' '}
        {shortDay(home.appraisedAt)}.
        {sold && home.soldDate
          ? ` It sold for ${pounds(sold)} on ${shortDay(home.soldDate)}.`
          : ''}
        {sold && !inRange(home) ? ' That is outside our range.' : ''}
      </p>
    </li>
  );
}
