/**
 * Open the lot pages behind the unsold list, a few at a time.
 *
 * The list is one request; the detail is one request per lot (418 on 13
 * Dec 2026). A lot's page is read once, when the lot is new to us, so
 * after the first two mornings this is a handful of requests a day.
 *
 * Polite on purpose: three at a time with a pause after each, and it stops
 * when its time budget is spent. What is left waits for tomorrow's run and
 * is counted, never dropped. A page that fails to load is "not read yet",
 * not "gone": only a page that loads WITHOUT the lot on it is gone.
 */

import 'server-only';

import {
  type AuctionHouseLotPage,
  parseAuctionHouseLotPage,
} from './sources/auction-house-lot-page';
import {
  type UnsoldFetchDeps,
  defaultSleep,
  fetchUnsoldHtml,
} from './unsold-shared';

const CONCURRENCY = 3;
const PAUSE_MS = 700;

export interface LotPageJob {
  id: string;
  lotUrl: string;
}

export interface LotPagesResult {
  read: Array<{ id: string; page: AuctionHouseLotPage }>;
  /** Pages that did not load. They are tried again next run. */
  failed: number;
  /** Jobs not started before the time budget ran out. */
  waiting: number;
}

export async function readAuctionHouseLotPages(
  jobs: readonly LotPageJob[],
  options: {
    /** Stop starting new pages after this long. */
    budgetMs: number;
    deps?: UnsoldFetchDeps;
    now?: () => number;
  }
): Promise<LotPagesResult> {
  const fetchHtml = options.deps?.fetchHtml ?? fetchUnsoldHtml;
  const sleep = options.deps?.sleep ?? defaultSleep;
  const now = options.now ?? Date.now;
  const deadline = now() + options.budgetMs;

  const result: LotPagesResult = { read: [], failed: 0, waiting: 0 };
  let next = 0;

  const worker = async () => {
    while (next < jobs.length && now() < deadline) {
      const job = jobs[next++];
      // The fetch helper returns null on a failure; a throw from a
      // replacement must not end the whole run either.
      const html = await fetchHtml(job.lotUrl).catch(() => null);
      if (html) {
        result.read.push({ id: job.id, page: parseAuctionHouseLotPage(html) });
      } else {
        result.failed++;
      }
      await sleep(PAUSE_MS);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker)
  );
  result.waiting = jobs.length - next;
  return result;
}
