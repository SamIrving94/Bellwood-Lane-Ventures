/**
 * The lot-page fetcher: a page that would not load is "not read yet", never
 * "gone", and the run stops at its time budget with the rest left waiting.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { readAuctionHouseLotPages } = await import('../unsold-detail');

const LOT = readFileSync(
  new URL(
    './fixtures/auction-house-lot-154971-2026-12-13.html',
    import.meta.url
  ),
  'utf8'
);
const jobs = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `lot-${i}`,
    lotUrl: `https://www.auctionhouse.co.uk/london/auction/lot/${i}`,
  }));

describe('readAuctionHouseLotPages', () => {
  it('reads every page when there is time', async () => {
    const result = await readAuctionHouseLotPages(jobs(5), {
      budgetMs: 60_000,
      deps: { fetchHtml: async () => LOT, sleep: async () => undefined },
    });
    expect(result.read).toHaveLength(5);
    expect(result.failed).toBe(0);
    expect(result.waiting).toBe(0);
    expect(result.read[0].page.tenure).toBe('Freehold');
  });

  it('counts a page that would not load as failed, not as gone', async () => {
    const result = await readAuctionHouseLotPages(jobs(5), {
      budgetMs: 60_000,
      deps: {
        fetchHtml: async (url: string) => {
          if (url.endsWith('/2')) {
            return null;
          }
          if (url.endsWith('/3')) {
            throw new Error('socket hang up');
          }
          return LOT;
        },
        sleep: async () => undefined,
      },
    });
    expect(result.read).toHaveLength(3);
    expect(result.read.some((r) => r.id === 'lot-2')).toBe(false);
    expect(result.read.every((r) => !r.page.gone)).toBe(true);
    expect(result.read.some((r) => r.id === 'lot-3')).toBe(false);
    expect(result.failed).toBe(2);
  });

  it('stops at the budget and leaves the rest waiting', async () => {
    let clock = 0;
    const result = await readAuctionHouseLotPages(jobs(30), {
      budgetMs: 5000,
      now: () => clock,
      deps: {
        fetchHtml: async () => LOT,
        sleep: async () => {
          clock += 1000;
        },
      },
    });
    expect(result.read.length).toBeGreaterThan(0);
    expect(result.read.length).toBeLessThan(30);
    expect(result.read.length + result.waiting + result.failed).toBe(30);
  });
});
