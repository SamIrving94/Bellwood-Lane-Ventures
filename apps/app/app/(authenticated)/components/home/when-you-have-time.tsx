import { loadBackground, loadToReview } from '@/lib/home-queries';
import { ukPast } from '@/lib/uk-time';
import { ChevronDownIcon, ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ClearActionsButton } from '../clear-actions-button';
import { Bone, RowBones } from '../shell/loading-parts';

/**
 * Everything that is not a seller waiting: drafts, appraisals, the scout's
 * finds, the numbers. All closed. None of it is in the number at the top
 * (founder, 24 Dec 2026: keep the page easy to take in).
 */

/** Kept by "Clear all": a blog draft needs a real read before it goes out. */
const KEEP = 'approve_blog_draft';

const pounds = (pence: number) =>
  `£${Math.round(pence / 100).toLocaleString('en-GB')}`;

const ROW =
  'flex min-h-12 items-center gap-3 px-4 py-2.5 text-base outline-offset-[-3px]';
const TAP = 'hover:bg-accent/50 active:bg-accent';

/** Holds the space while the rest of the page is already up. */
export const WaitingForLater = () => (
  <div className="animate-late">
    <Bone className="mb-3 h-4 w-40" />
    <RowBones rows={3} />
  </div>
);

function Closed({
  label,
  count,
  urgent = 0,
  children,
}: {
  label: string;
  count?: number;
  urgent?: number;
  children: ReactNode;
}) {
  // <details>, so it opens before any script loads.
  return (
    <details className="group">
      <summary
        className={`${ROW} ${TAP} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
      >
        <span className="min-w-0 flex-1 font-medium">{label}</span>
        {urgent > 0 && (
          <span className="shrink-0 rounded-full bg-bad-tint px-2.5 py-0.5 font-medium text-bad-ink text-sm">
            {urgent} urgent
          </span>
        )}
        {count !== undefined && (
          <span className="text-muted-foreground tabular-nums">{count}</span>
        )}
        <ChevronDownIcon
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="border-t bg-background/60">{children}</div>
    </details>
  );
}

function Jump({
  href,
  label,
  count,
}: { href: string; label: string; count: number }) {
  return (
    <Link href={href} className={`${ROW} ${TAP}`}>
      <span className="min-w-0 flex-1 font-medium">{label}</span>
      <span className="text-muted-foreground tabular-nums">{count}</span>
      <ChevronRightIcon
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground"
      />
    </Link>
  );
}

export async function WhenYouHaveTime({
  offerQuoteIds,
  now,
}: { offerQuoteIds: string[]; now: Date }) {
  const [groups, background] = await Promise.all([
    loadToReview(offerQuoteIds).catch((err) => {
      console.error('[home] to-review items could not be read', err);
      return null;
    }),
    loadBackground(now),
  ]);
  // Only what is on this page: never clear something nobody has seen.
  const clearable = (groups ?? [])
    .flatMap((g) => g.items)
    .filter((t) => t.type !== KEEP)
    .map((t) => t.id);

  return (
    <section data-tour="home-later">
      <div className="flex items-baseline justify-between gap-3 pb-2.5">
        <h2 className="font-semibold text-base">When you have time</h2>
        <ClearActionsButton ids={clearable} />
      </div>
      <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-xs">
        {groups === null && (
          <p className={`${ROW} text-muted-foreground`}>
            The things to review did not load.
          </p>
        )}
        {(groups ?? []).map((g) => (
          <Closed
            key={g.key}
            label={g.label}
            count={g.items.length}
            urgent={g.urgent}
          >
            <ul className="divide-y">
              {g.items.map((t) => (
                <li key={t.id}>
                  <Link href={t.href} className={`${ROW} ${TAP}`}>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 block">{t.title}</span>
                      <span className="block text-muted-foreground text-sm">
                        {t.urgent && (
                          <span className="font-medium text-bad-ink">
                            Urgent.{' '}
                          </span>
                        )}
                        {ukPast(t.createdAt, now)}
                      </span>
                    </span>
                    <ChevronRightIcon
                      aria-hidden
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </Closed>
        ))}
        {background.overnight > 0 && (
          <Jump
            href="/leads?filter=STRONG"
            label="Good homes the scout found"
            count={background.overnight}
          />
        )}
        {background.shortlisted > 0 && (
          <Jump
            href="/leads?filter=shortlist"
            label="Your shortlist"
            count={background.shortlisted}
          />
        )}
        <Closed label="The numbers">
          <dl className="grid gap-2 px-4 py-3 text-base">
            <Line label="Open sellers" value={background.openSellers} />
            <Line
              label="Worth, on our figures"
              value={
                background.pipelinePence > 0
                  ? pounds(background.pipelinePence)
                  : 'Not known yet'
              }
            />
            <Line
              label="Enquiries, last 24 hours"
              value={background.enquiries}
            />
            <Line
              label="Homes scouted, last 24 hours"
              value={background.scouted}
            />
            <Line
              label="Outreach replies, last 24 hours"
              value={background.replies}
            />
          </dl>
          <Link
            href="/pipeline?tab=numbers"
            className={`${ROW} ${TAP} border-t font-medium text-link`}
          >
            See all the numbers
          </Link>
        </Closed>
      </div>
    </section>
  );
}

function Line({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
