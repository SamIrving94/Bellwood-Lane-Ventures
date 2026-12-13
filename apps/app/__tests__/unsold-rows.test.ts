/**
 * The rows /auctions shows for unsold lots. This is where a home listed at
 * two sales becomes ONE row, and where each row gets its score, its reasons
 * and its local sold prices.
 */
import { describe, expect, test } from 'vitest';
import { buildUnsoldRows } from '../lib/unsold-rows';

type Lot = Parameters<typeof buildUnsoldRows>[0]['lots'][number];
type Detail = Parameters<typeof buildUnsoldRows>[0]['details'][number];

const NOW = new Date('2026-12-13T09:00:00Z');

const lot = (over: Partial<Lot>): Lot => ({
  id: 'ross-dec',
  sourceHouse: 'auction_house_uk',
  branch: 'London',
  lotNumber: '12',
  address: '18 Ross Way, Slip End, Luton, Bedfordshire, LU1 4DD',
  postcode: 'LU1 4DD',
  propertyType: 'semi_detached',
  summary: '3 Bed Semi-Detached House',
  guidePriceMinPence: 25_000_000,
  guidePriceMaxPence: 25_000_000,
  availablePricePence: null,
  auctionDate: new Date('2026-12-09T12:00:00Z'),
  lotUrl: 'https://www.auctionhouse.co.uk/london/auction/lot/1',
  firstSeenAt: NOW,
  goneAt: null,
  status: 'new',
  ...over,
});

const detail = (over: Partial<Detail>): Detail => ({
  lotId: 'ross-dec',
  headline:
    'A Vacant Three Bedroom Semi Detached House in Need of Refurbishment',
  tenure: 'Freehold',
  branchPhone: '020 7625 9007',
  signals: ['vacant', 'needs_work'],
  rentPerYearPence: null,
  pageGone: false,
  localSales: {
    kind: 'semi',
    sector: 'LU1 4',
    count: 40,
    medianPence: 40_000_000,
    lowerQuartilePence: 33_000_000,
    samePostcode: [
      { pricePence: 41_000_000, date: '2026-06-01', type: 'S', address: '4' },
      { pricePence: 39_000_000, date: '2026-02-01', type: 'S', address: '9' },
      { pricePence: 38_000_000, date: '2025-11-01', type: 'S', address: '2' },
      { pricePence: 37_000_000, date: '2025-08-01', type: 'S', address: '7' },
    ],
    dataThrough: '2026-10-30',
  },
  ...over,
});

describe('buildUnsoldRows', () => {
  test('a home that failed at two sales is one row, with the cut shown', () => {
    const rows = buildUnsoldRows({
      lots: [
        lot({}),
        lot({
          id: 'ross-nov',
          auctionDate: new Date('2026-11-25T12:00:00Z'),
          guidePriceMinPence: 30_000_000,
          guidePriceMaxPence: 30_000_000,
        }),
      ],
      details: [detail({})],
      districts: new Set(['LU1']),
      now: NOW,
    });
    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(row.id).toBe('ross-dec');
    expect(row.askHistoryPence).toEqual([30_000_000, 25_000_000]);
    expect(row.reasons).toEqual([
      'Vacant',
      'Needs work',
      'Freehold house',
      'Failed at 2 sales',
      'Guide cut between sales',
      'Guide is 63% of local sold prices',
    ]);
    expect(row.worthACall).toBe(true);
    expect(row.inArea).toBe(true);
    expect(row.branchPhone).toBe('020 7625 9007');
    expect(row.local).toMatchObject({ kind: 'semi', count: 40 });
    // Three same-postcode sales shown, no addresses carried to the browser.
    expect(row.local?.samePostcode).toEqual([
      { pricePence: 41_000_000, date: '2026-06-01' },
      { pricePence: 39_000_000, date: '2026-02-01' },
      { pricePence: 38_000_000, date: '2025-11-01' },
    ]);
  });

  test('a photo read is shown on its row; a failed one is not', () => {
    const read = {
      subjectId: 'ross-dec',
      outcome: 'read',
      condition: 'tired',
      flags: ['no_kitchen'],
      rationale: 'Kitchen stripped out.',
      confidence: 0.8,
      photosRead: 10,
      photosFound: 16,
    };
    const [row] = buildUnsoldRows({
      lots: [lot({})],
      details: [detail({})],
      districts: new Set(),
      now: NOW,
      photoReads: [read],
    });
    expect(row.photoRead).toEqual({
      condition: 'tired',
      flags: ['no_kitchen'],
      rationale: 'Kitchen stripped out.',
      confidence: 0.8,
      photosRead: 10,
      photosFound: 16,
    });
    const [failed] = buildUnsoldRows({
      lots: [lot({})],
      details: [detail({})],
      districts: new Set(),
      now: NOW,
      photoReads: [{ ...read, outcome: 'failed', condition: null }],
    });
    expect(failed.photoRead).toBeNull();
  });

  test('a lot whose page has not been read yet still gets a row, unranked', () => {
    const [row] = buildUnsoldRows({
      lots: [lot({})],
      details: [],
      districts: new Set(),
      now: NOW,
    });
    expect(row).toMatchObject({
      worthACall: false,
      reasons: [],
      cautions: [],
      headline: null,
      tenure: null,
      local: null,
      inArea: false,
    });
  });

  test('a home that has left every list has no row', () => {
    const rows = buildUnsoldRows({
      lots: [lot({ goneAt: new Date('2026-12-12T06:20:00Z') })],
      details: [detail({})],
      districts: new Set(),
      now: NOW,
    });
    expect(rows).toEqual([]);
  });

  test('a signal this code does not know is ignored, not shown', () => {
    const [row] = buildUnsoldRows({
      lots: [lot({})],
      details: [detail({ signals: ['vacant', 'made_up_signal'] })],
      districts: new Set(),
      now: NOW,
    });
    expect(row.reasons).toContain('Vacant');
    expect(JSON.stringify(row)).not.toContain('made_up_signal');
  });

  test('stored sold prices with no sales give no local line', () => {
    const [row] = buildUnsoldRows({
      lots: [lot({})],
      details: [
        detail({
          localSales: {
            kind: 'semi',
            sector: 'LU1 4',
            count: 0,
            medianPence: null,
            samePostcode: [],
          },
        }),
      ],
      districts: new Set(),
      now: NOW,
    });
    expect(row.local).toBeNull();
  });
});
