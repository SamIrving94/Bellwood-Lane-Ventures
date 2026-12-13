/**
 * How unsold lots are grouped into homes and put in order. Pure, so no
 * fixtures: the cases are the ones met on the 13 Dec 2026 lists.
 */
import { describe, expect, it } from 'vitest';
import {
  type UnsoldListingRow,
  type UnsoldRankInput,
  WORTH_A_CALL_SCORE,
  groupUnsoldHomes,
  rankUnsoldHome,
  unsoldHomeKey,
  unsoldHomeKind,
} from '../unsold-rank';

const NOW = new Date('2026-12-13T09:00:00Z');
const day = (iso: string) => new Date(`${iso}T12:00:00Z`);

const listing = (over: Partial<UnsoldListingRow>): UnsoldListingRow => ({
  id: 'a',
  sourceHouse: 'auction_house_uk',
  address: '18 Ross Way, Slip End, Luton, Bedfordshire, LU1 4DD',
  auctionDate: day('2026-12-09'),
  firstSeenAt: NOW,
  goneAt: null,
  askPence: 25_000_000,
  ...over,
});

const home = (over: Partial<UnsoldRankInput> = {}): UnsoldRankInput => ({
  propertyType: 'semi_detached',
  summary: '3 Bed Semi-Detached House',
  tenure: 'Freehold',
  signals: [],
  pageGone: false,
  failedSales: 1,
  askHistoryPence: [25_000_000],
  lastAuctionDate: day('2026-12-09'),
  askPence: 25_000_000,
  local: null,
  now: NOW,
  ...over,
});

describe('unsoldHomeKind', () => {
  it('names the kind of home', () => {
    expect(unsoldHomeKind('flat', '2 Bed Flat')).toBe('flat');
    expect(unsoldHomeKind('terraced', '2 Bed Terraced House')).toBe('terraced');
    expect(unsoldHomeKind('semi_detached', null)).toBe('semi');
    expect(unsoldHomeKind('detached', 'Detached bungalow')).toBe('detached');
  });

  it('returns null for what is not a home', () => {
    expect(unsoldHomeKind('land', 'Plot of land')).toBeNull();
    expect(unsoldHomeKind('other', 'Lock-up garage')).toBeNull();
    expect(
      unsoldHomeKind('commercial', 'Retail unit with flat above')
    ).toBeNull();
  });
});

describe('groupUnsoldHomes', () => {
  it('makes one home of a lot that failed at two sales, guide history in order', () => {
    const homes = groupUnsoldHomes([
      listing({ id: 'new', askPence: 25_000_000 }),
      listing({
        id: 'old',
        // The house prints the address a little differently each time.
        address: '18 Ross Way,  Slip End, Luton, Bedfordshire LU1 4DD',
        auctionDate: day('2026-11-25'),
        askPence: 30_000_000,
      }),
    ]);
    expect(homes).toHaveLength(1);
    expect(homes[0].id).toBe('new');
    expect(homes[0].listingIds.sort()).toEqual(['new', 'old']);
    expect(homes[0].failedSales).toBe(2);
    expect(homes[0].askHistoryPence).toEqual([30_000_000, 25_000_000]);
    expect(homes[0].lastAuctionDate?.toISOString()).toBe(
      '2026-12-09T12:00:00.000Z'
    );
  });

  it('does not merge the same address at two auction houses', () => {
    const homes = groupUnsoldHomes([
      listing({ id: 'a' }),
      listing({ id: 'b', sourceHouse: 'clive_emson' }),
    ]);
    expect(homes).toHaveLength(2);
  });

  it('does not merge two flats in one building', () => {
    expect(unsoldHomeKey('Flat 5, 22 High Street, Luton LU1 4DD')).not.toBe(
      unsoldHomeKey('Flat 6, 22 High Street, Luton LU1 4DD')
    );
  });

  it('counts one sale when the same sale day is listed twice', () => {
    const homes = groupUnsoldHomes([
      listing({ id: 'a' }),
      listing({ id: 'b' }),
    ]);
    expect(homes[0].failedSales).toBe(1);
  });
});

describe('rankUnsoldHome', () => {
  it('puts an executor sale of a vacant freehold house needing work on the list', () => {
    const rank = rankUnsoldHome(
      home({
        signals: ['executors', 'vacant', 'needs_work'],
        local: { medianPence: 40_000_000, count: 60 },
      })
    );
    expect(rank.residential).toBe(true);
    expect(rank.reasons).toEqual([
      'Executor sale',
      'Vacant',
      'Needs work',
      'Freehold house',
      'Guide is 63% of local sold prices',
    ]);
    expect(rank.score).toBe(10);
    expect(rank.worthACall).toBe(true);
  });

  it('counts two failed sales and a cut guide', () => {
    const rank = rankUnsoldHome(
      home({ failedSales: 2, askHistoryPence: [30_000_000, 25_000_000] })
    );
    expect(rank.reasons).toEqual(
      expect.arrayContaining(['Failed at 2 sales', 'Guide cut between sales'])
    );
  });

  it('never puts a home with a price-changing caution on the list', () => {
    const rank = rankUnsoldHome(
      home({
        signals: ['executors', 'vacant', 'needs_work', 'knotweed'],
        failedSales: 2,
        askHistoryPence: [30_000_000, 25_000_000],
      })
    );
    expect(rank.cautions).toHaveLength(1);
    expect(rank.worthACall).toBe(false);
  });

  it('lets a cash-only home through, a point down', () => {
    const base = home({
      signals: ['executors', 'vacant', 'needs_work'],
      failedSales: 2,
    });
    const plain = rankUnsoldHome(base);
    const cashOnly = rankUnsoldHome({
      ...base,
      signals: [...base.signals, 'cash_only'],
    });
    expect(cashOnly.score).toBe(plain.score - 1);
    expect(cashOnly.worthACall).toBe(true);
  });

  it('gives no points for a guide far under the area, and says to ask why', () => {
    // A one-bed flat at 26% of its sector's flats: a different home, not a bargain.
    const rank = rankUnsoldHome(
      home({
        askPence: 22_500_000,
        local: { medianPence: 88_000_000, count: 233 },
      })
    );
    expect(rank.reasons.join(' ')).not.toMatch(/local sold prices/);
    expect(rank.cautions.join(' ')).toMatch(
      /26% of local sold prices: find out why/
    );
    // A note, not a bar: it does not rule the home out on its own.
    const strong = rankUnsoldHome(
      home({
        signals: ['executors', 'vacant', 'needs_work'],
        failedSales: 2,
        askPence: 22_500_000,
        local: { medianPence: 88_000_000, count: 233 },
      })
    );
    expect(strong.worthACall).toBe(true);
  });

  it('ignores local prices built on too few sales', () => {
    const rank = rankUnsoldHome(
      home({ local: { medianPence: 60_000_000, count: 3 } })
    );
    expect(rank.reasons.join(' ')).not.toMatch(/local sold prices/);
  });

  it('never puts a taken-down lot on the list', () => {
    const rank = rankUnsoldHome(
      home({
        signals: ['executors', 'vacant', 'needs_work'],
        failedSales: 2,
        pageGone: true,
      })
    );
    expect(rank.worthACall).toBe(false);
    expect(rank.cautions).toContain('The lot page has been taken down');
  });

  it('does not rank what is not a home', () => {
    const rank = rankUnsoldHome(
      home({
        propertyType: 'land',
        summary: 'Plot of land',
        signals: ['executors'],
      })
    );
    expect(rank).toMatchObject({
      residential: false,
      score: 0,
      worthACall: false,
    });
  });

  it('does not call a flat a freehold house', () => {
    const rank = rankUnsoldHome(
      home({
        propertyType: 'flat',
        summary: '2 Bed Flat',
        tenure: 'Share of Freehold',
      })
    );
    expect(rank.reasons).not.toContain('Freehold house');
  });

  it('keeps the bar where the founder saw it', () => {
    expect(WORTH_A_CALL_SCORE).toBe(9);
  });
});
