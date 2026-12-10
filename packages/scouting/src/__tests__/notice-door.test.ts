import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runScoutingPipeline } from '../index';
import { targetDistrictsFromSeeds } from '../track';
import liveList from './fixtures/gazette-list-live-2026-07-30.json';

/**
 * The notice door (Dec 2026).
 *
 * At the 3 Dec 2026 reading every one of the 262 stored scout leads was a
 * listing, and Gazette probate notices had stored none. The cause was not
 * the feed: a notice has no asking price, reductions or days on market, so
 * it scores 25 provisionally where a reduced listing scores 34 to 42, and
 * it then sits under the sourcing gate (45 against a threshold of 50).
 *
 * These tests run the real pipeline against the REAL Gazette feed sample
 * (30 Jul 2026, dates moved to yesterday), with every other source failing
 * fast, and pin both halves:
 * an in-area notice reaches the founder, and with the door shut it does not.
 */

const isGazetteList = (url: string) =>
  url.includes('thegazette.co.uk') &&
  url.includes('/wills-and-probate/notice/data.json?');

/**
 * The real sample, with ONE thing changed: each entry's dates are moved to
 * yesterday. The pipeline keeps 30 days of notices and the sample is from
 * July, so without this every notice is stale.
 *
 * The clock is deliberately NOT frozen instead. The first version of this
 * test froze `Date` at the sample day. That passed with no API keys and
 * timed out wherever keys are set (every Vercel build): the PropertyData
 * rate limiter waits for the clock to move, and a frozen clock never does.
 */
function recentLiveList() {
  const yesterday = new Date(Date.now() - 86_400_000).toISOString();
  return {
    ...liveList,
    // One terminal page: drop the rel="next" link.
    link: liveList.link.filter(
      (l: Record<string, string>) => l['@rel'] !== 'next'
    ),
    entry: liveList.entry.map((e) => ({
      ...e,
      published: yesterday,
      updated: yesterday,
    })),
  };
}

function gazetteOnlyFetch() {
  return vi.fn(async (input: unknown) => {
    const url = String(input);
    if (isGazetteList(url)) {
      const body = recentLiveList();
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => body,
      } as unknown as Response;
    }
    throw new Error('network disabled in test');
  });
}

describe('runScoutingPipeline — the notice door', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', gazetteOnlyFetch());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it(
    'an in-area probate notice reaches the founder',
    { timeout: 90_000 },
    async () => {
      const result = await runScoutingPipeline({
        limit: 5,
        scanSeeds: [{ postcode: 'M22 8UG', radiusMiles: 1 }],
        skipSlowSources: true,
        // Already passed: skips the paid enrichment phases, keeps the run.
        deadlineMs: Date.now() - 1,
      });

      expect(result.sources.gazette).toBe(1);
      expect(result.noticesReserved).toBe(1);
      const lead = result.leads.find((l) => l.source === 'gazette');
      expect(lead?.address).toBe(
        '12 Brownley Court Road, Wythenshawe, Manchester'
      );
      expect(lead?.postcode).toBe('M22 8UG');
      // The contact is never the person who died.
      expect(lead?.contactName).toBeNull();
      const notice = (lead?.rawPayload as { gazette?: Record<string, unknown> })
        ?.gazette;
      expect(notice?.deceasedName).toBe('David Courcoux');
      expect(notice?.claimDeadline).toBe('2026-10-05');
      expect(notice?.addressSource).toBe('feed_field');
    }
  );

  it(
    'with the door shut, the same notice is fetched and then lost',
    { timeout: 90_000 },
    async () => {
      const result = await runScoutingPipeline({
        limit: 5,
        scanSeeds: [{ postcode: 'M22 8UG', radiusMiles: 1 }],
        skipSlowSources: true,
        deadlineMs: Date.now() - 1,
        noticeReserve: 0,
      });

      // This is what every run did before: found it, dropped it.
      expect(result.sources.gazette).toBe(1);
      expect(result.noticesReserved).toBe(0);
      expect(result.leads.filter((l) => l.source === 'gazette')).toEqual([]);
    }
  );

  it(
    'a notice outside the scan districts is not fetched at all',
    { timeout: 90_000 },
    async () => {
      const result = await runScoutingPipeline({
        limit: 5,
        scanSeeds: [{ postcode: 'SK4 4AP', radiusMiles: 1 }],
        skipSlowSources: true,
        deadlineMs: Date.now() - 1,
      });

      expect(result.sources.gazette).toBe(0);
      expect(result.noticesReserved).toBe(0);
    }
  );
});

describe('targetDistrictsFromSeeds', () => {
  it('reads a single-digit district correctly', () => {
    // The inline pattern this replaced read "M1 1AA" as district M11.
    expect(targetDistrictsFromSeeds(['M1 1AA'])).toEqual(['M1']);
    expect(targetDistrictsFromSeeds(['m11aa'])).toEqual(['M1']);
  });

  it('de-duplicates and keeps two-digit and London districts', () => {
    expect(
      targetDistrictsFromSeeds(['M22 8UG', 'M22 9AB', 'SW1A 1AA', 'SK4'])
    ).toEqual(['M22', 'SW1A', 'SK4']);
  });

  it('leaves out a seed it cannot read rather than guessing', () => {
    expect(targetDistrictsFromSeeds(['not a postcode', ''])).toEqual([]);
  });
});
