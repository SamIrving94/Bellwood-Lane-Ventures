import { describe, expect, it } from 'vitest';
import { plainWords, readAppraisal } from '../lib/appraisal';

const NOW = new Date('2026-12-26T10:00:00Z');

/** What the morning job stores, cut down. Everything in it is made up. */
const stored = (over: Record<string, unknown> = {}, meta = {}) => ({
  kind: 'lead',
  entityId: 'home1',
  listingUrl: null,
  uncertainty: { secondCheckRequired: false },
  ...meta,
  appraisal: {
    property: {
      address: '41 POPLAR WALK',
      postcode: 'CR7 8QF',
      propertyTypeDescribed: '3 bed mid-terrace',
      floorAreaSqm: 84,
      epcRating: 'D',
      councilTaxBand: null,
      refurbishmentSignals: ['New boiler'],
    },
    arv: {
      pointEstimatePence: 38_500_000,
      ci80LowPence: 35_000_000,
      ci80HighPence: 41_000_000,
      reasoning: 'Three comps back the ARV.',
    },
    recommendation: { verdict: 'bid', headline: 'Bid.', rationale: 'Cheap.' },
    ...over,
  },
});

describe('an appraisal', () => {
  it('is read into plain words', () => {
    const a = readAppraisal(stored(), NOW);
    expect(a).toMatchObject({
      address: '41 Poplar Walk',
      homeId: 'home1',
      verdict: { word: 'Go for it', tone: 'good' },
      worth: 38_500_000,
      range: { low: 35_000_000, high: 41_000_000 },
      shaky: false,
      how: 'Three sold homes back the value.',
      facts: [
        { label: 'Size', value: '84 square metres' },
        { label: 'Energy rating', value: 'D' },
      ],
      // None of these were written, so none is made up.
      bid: null,
      ours: null,
      sure: null,
      compared: [],
      risks: [],
    });
  });

  it('is nothing when the job left no figure', () => {
    expect(readAppraisal(null)).toBeNull();
    expect(readAppraisal({ kind: 'auction' })).toBeNull();
    expect(readAppraisal(stored({ arv: {} }))).toBeNull();
  });

  it('has no home on Scout when it is an auction lot', () => {
    expect(readAppraisal(stored({}, { kind: 'auction' }))?.homeId).toBeNull();
  });

  it('says so when its highest and lowest are too far apart', () => {
    const meta = { uncertainty: { secondCheckRequired: true } };
    expect(readAppraisal(stored({}, meta))?.shaky).toBe(true);
  });

  it('puts what could stop us first, then the worst risk', () => {
    const risk = (name: string, rating: string, material = false) => ({
      risk: name,
      rating,
      material,
      notes: 'Why.',
    });
    const a = readAppraisal(
      stored({
        environment: [
          risk('radon', 'low'),
          risk('flood', 'high'),
          risk('construction', 'medium', true),
          risk('something_new', 'high'),
        ],
      })
    );
    expect(a?.risks.map((r) => [r.name, r.word, r.stops])).toEqual([
      ['How it was built', 'Some', true],
      ['Flooding', 'High', false],
      ['Radon gas', 'Low', false],
    ]);
  });

  it('keeps the homes it left out apart, with the reason', () => {
    const sale = (over: object) => ({
      address: '7 Poplar Walk',
      saleDate: '2026-08-14',
      pricePence: 38_000_000,
      pricePerSqm: 4583,
      notes: 'Same layout.',
      cleanestMatch: false,
      excluded: false,
      exclusionReason: null,
      ...over,
    });
    const a = readAppraisal(
      stored({
        comparables: {
          selected: [
            sale({ saleDate: 'Mar 2025', pricePerSqm: null }),
            sale({ address: '9 Poplar Walk', cleanestMatch: true }),
            sale({ excluded: true, exclusionReason: 'Sold to family.' }),
          ],
          postcodeAvgPence: null,
          methodology: 'Within half a mile.',
        },
      }),
      NOW
    );
    expect(a?.compared).toMatchObject([
      {
        address: '9 Poplar Walk',
        best: true,
        day: '14 Aug',
        size: '£4,583 a square metre',
      },
      { address: '7 Poplar Walk', best: false, day: 'Mar 2025', size: null },
    ]);
    expect(a?.leftOut).toMatchObject([{ note: 'Sold to family.' }]);
  });

  it('puts the jobs that must be done first', () => {
    const a = readAppraisal(
      stored({
        preAuctionActions: [
          {
            action: 'Price the damp',
            blocking: false,
            deadline: 'by 12/01 EOD',
          },
          { action: 'Read the pack', blocking: true, deadline: '2027-01-08' },
          { action: 'Ask them', blocking: false, deadline: null },
        ],
      }),
      NOW
    );
    expect(a?.first).toEqual([
      { words: 'Read the pack', must: true, by: 'By 8 Jan' },
      { words: 'Price the damp', must: false, by: 'By 12/01 end of day' },
      { words: 'Ask them', must: false, by: null },
    ]);
  });
});

describe('the trade’s words', () => {
  it('are put as anybody would say them', () => {
    expect(plainWords('Comparables sit close. The ARV is fair')).toBe(
      'Sold homes sit close. The value is fair'
    );
    expect(plainWords('The cleanest comparable sale — sold in August')).toBe(
      'The cleanest sold home, sold in August'
    );
    expect(plainWords('The in-house AVM figure is 4% higher')).toBe(
      'Our own valuation is 4% higher'
    );
  });

  it('leave everything else alone', () => {
    const words = 'A company sold it for £250,000 in 2019.';
    expect(plainWords(words)).toBe(words);
  });
});
