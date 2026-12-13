/**
 * Reading all of an unsold lot's photos, not just the front of the house
 * (founder, 13 Dec 2026). The photo links come from the real carousel of
 * lot 154721, saved that day.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { readLotPagePhotoUrls } from '../sources/auction-house-lot-page';
import type { VisualAssessment } from '../types';
import {
  PHOTO_READ_MAX_ATTEMPTS,
  photoReadFields,
  planUnsoldPhotoReads,
} from '../unsold-photos';
import type { RankedUnsoldHome } from '../unsold-rank';

const CAROUSEL = readFileSync(
  new URL(
    './fixtures/auction-house-lot-photos-154721-2026-12-13.html',
    import.meta.url
  ),
  'utf8'
);

describe('readLotPagePhotoUrls', () => {
  test('takes every carousel photo once, in order, and skips the floor plan', () => {
    const urls = readLotPagePhotoUrls(CAROUSEL);
    expect(urls).toHaveLength(16);
    expect(urls[0]).toBe(
      'https://www.auctionhouse.co.uk/lot-image/960881?w=670'
    );
    expect(urls.at(-1)).toBe(
      'https://www.auctionhouse.co.uk/lot-image/960896?w=670'
    );
    // The floor plan is a /lot-image/ too, but tells nothing about condition.
    expect(urls.some((u) => u.includes('966009'))).toBe(false);
    expect(new Set(urls).size).toBe(urls.length);
  });

  test('a page with no carousel has no photos', () => {
    expect(
      readLotPagePhotoUrls('<html><body><p>Lot</p></body></html>')
    ).toEqual([]);
  });

  test('attribute order does not matter', () => {
    expect(
      readLotPagePhotoUrls(
        '<img class="img-full-width main" alt="x" src="/lot-image/42?w=670">'
      )
    ).toEqual(['https://www.auctionhouse.co.uk/lot-image/42?w=670']);
  });
});

const ranked = (
  entries: Array<[string, { worthACall: boolean; score: number }]>
): Map<string, RankedUnsoldHome> =>
  new Map(
    entries.map(([id, r]) => [
      id,
      {
        home: {
          id,
          listingIds: [id],
          failedSales: 1,
          askHistoryPence: [],
          lastAuctionDate: null,
        },
        rank: {
          residential: true,
          score: r.score,
          reasons: [],
          cautions: [],
          worthACall: r.worthACall,
        },
        lastAuctionDate: null,
        signals: [],
      },
    ])
  );

const ahLot = (id: string) => ({
  id,
  sourceHouse: 'auction_house_uk',
  lotUrl: `https://www.auctionhouse.co.uk/london/auction/lot/${id}`,
  address: `${id} Sample Road`,
});

describe('planUnsoldPhotoReads', () => {
  test('reads only Worth a call homes, best first, and never one already read', () => {
    const plan = planUnsoldPhotoReads({
      lots: [ahLot('a'), ahLot('b'), ahLot('c'), ahLot('d')],
      ranked: ranked([
        ['a', { worthACall: true, score: 9 }],
        ['b', { worthACall: true, score: 12 }],
        ['c', { worthACall: false, score: 6 }],
        ['d', { worthACall: true, score: 10 }],
      ]),
      reads: [{ subjectId: 'd', outcome: 'read', attempts: 1 }],
      pageGone: new Set(),
    });
    expect(plan.toRead.map((l) => l.id)).toEqual(['b', 'a']);
    expect(plan.waiting).toBe(0);
  });

  test('a failed read is tried again, up to the cap; no photos is final', () => {
    const plan = planUnsoldPhotoReads({
      lots: [ahLot('a'), ahLot('b'), ahLot('c')],
      ranked: ranked([
        ['a', { worthACall: true, score: 9 }],
        ['b', { worthACall: true, score: 9 }],
        ['c', { worthACall: true, score: 9 }],
      ]),
      reads: [
        { subjectId: 'a', outcome: 'failed', attempts: 1 },
        {
          subjectId: 'b',
          outcome: 'failed',
          attempts: PHOTO_READ_MAX_ATTEMPTS,
        },
        { subjectId: 'c', outcome: 'no_photos', attempts: 1 },
      ],
      pageGone: new Set(),
    });
    expect(plan.toRead.map((l) => l.id)).toEqual(['a']);
  });

  test('skips Clive Emson lots and pages that are taken down; caps a run', () => {
    const plan = planUnsoldPhotoReads({
      lots: [
        { ...ahLot('ce'), sourceHouse: 'clive_emson' },
        ahLot('gone'),
        ahLot('a'),
        ahLot('b'),
      ],
      ranked: ranked([
        ['ce', { worthACall: true, score: 14 }],
        ['gone', { worthACall: true, score: 14 }],
        ['a', { worthACall: true, score: 9 }],
        ['b', { worthACall: true, score: 9 }],
      ]),
      reads: [],
      pageGone: new Set(['gone']),
      max: 1,
    });
    expect(plan.toRead.map((l) => l.id)).toEqual(['a']);
    expect(plan.waiting).toBe(1);
  });
});

describe('photoReadFields', () => {
  const assessment: VisualAssessment = {
    conditionScore: 5,
    condition: 'tired',
    flags: ['no_kitchen', 'damp_visible'],
    rationale: 'Kitchen stripped out; damp patch in the back bedroom.',
    photoCount: 10,
    confidence: 0.8,
    modelUsed: 'test-model',
  };

  test('a read stores the answer and how many photos it saw', () => {
    expect(photoReadFields(assessment, 16)).toMatchObject({
      outcome: 'read',
      condition: 'tired',
      flags: ['no_kitchen', 'damp_visible'],
      photosRead: 10,
      photosFound: 16,
    });
  });

  test('no answer is a failure with nothing guessed', () => {
    expect(photoReadFields(null, 16)).toMatchObject({
      outcome: 'failed',
      condition: null,
      flags: [],
      photosRead: 0,
    });
    expect(photoReadFields(null, 0, 'no_photos').outcome).toBe('no_photos');
  });
});
