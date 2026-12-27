import { cn } from '@repo/design-system/lib/utils';

/**
 * What a seller's own page (/track) looks like, for "how it works". Marked
 * as an example, and it carries no address, no name, no price and no dates:
 * a made-up date would read as a promise of how long a sale takes.
 */
const ROWS = [
  { t: 'We have your details', state: 'done' },
  { t: 'Visit booked', state: 'done' },
  { t: 'Your offer, in writing', state: 'done' },
  { t: 'The legal work', state: 'now' },
  { t: 'Contracts exchanged', state: 'next' },
  { t: 'You are paid', state: 'next' },
] as const;

export function ExampleTimeline({ className }: { className?: string }) {
  return (
    <figure className={className}>
      <div className="rounded-[4px] border border-hair bg-cream px-6 py-5">
        <p className="border-hair border-b pb-3 font-semibold text-[1rem] text-forest">
          Your sale, step by step
        </p>
        <ol className="pt-4">
          {ROWS.map((r, i) => (
            <li className="relative flex gap-3.5 pb-4 last:pb-1" key={r.t}>
              {i < ROWS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute top-5 bottom-[-0.25rem] left-[0.5625rem] w-0.5',
                    r.state === 'done' ? 'bg-leaf' : 'bg-hair'
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  'relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2',
                  r.state === 'done' && 'border-leaf bg-leaf',
                  r.state === 'now' && 'border-leaf bg-white',
                  r.state === 'next' && 'border-edge bg-white'
                )}
              >
                {r.state === 'done' && (
                  <svg
                    aria-hidden="true"
                    className="h-3 w-3"
                    viewBox="0 0 12 12"
                  >
                    <path
                      d="m2.5 6.3 2.4 2.4 4.6-5"
                      fill="none"
                      stroke="#fff"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                    />
                  </svg>
                )}
                {r.state === 'now' && (
                  <span className="h-2 w-2 rounded-full bg-leaf" />
                )}
              </span>
              <span
                className={cn(
                  'text-[1rem] leading-normal',
                  r.state === 'now' && 'font-semibold text-forest',
                  r.state === 'done' && 'text-forest',
                  r.state === 'next' && 'text-body'
                )}
              >
                {r.t}
                {r.state === 'now' && (
                  <span className="block font-normal text-body">
                    Happening now
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="t-small mt-3 text-balance">
        An example of the page you get. Yours shows your own sale.
      </figcaption>
    </figure>
  );
}
