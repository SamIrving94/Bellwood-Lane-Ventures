import { noteWords, reasonWords, signalWords } from '@/lib/score-words';
import {
  type DealRoiInput,
  type LeadSignals,
  scoreDealRoi,
  scoreLead,
} from '@repo/scouting/src/scorer';
import { DEFAULT_SCORER_CONFIG } from '@repo/scouting/src/scorer-config';
import { describe, expect, it } from 'vitest';

/** Words nobody says out loud, and marks that only make sense in code. */
const JARGON =
  /\b(ROI|BMV|EPC|AVM|HMO|comps?|comparable|hurdle|credit|vs|equity|distressed|unmodernised)\b|[≥×—_]|\(\d+[dy]\)/i;

type Lead = Parameters<typeof scoreLead>[0];

const LISTINGS = [
  'repossessed-properties',
  'quick-sale-properties',
  'reduced-properties',
  'slow-to-sell-properties',
  'derelict-properties',
  'unmodernised-properties',
  'back-on-market',
  'properties-with-no-chain',
  'cash-buyers-only-properties',
  'auction-properties',
  'short-lease-properties',
  'poor-epc-score',
];

const lead = (over: Record<string, unknown>) =>
  ({
    address: '1 Example Road',
    postcode: 'AB1 2CD',
    leadType: 'unknown',
    source: 'propertydata',
    ...over,
  }) as unknown as Lead;

const signals = (over: Partial<LeadSignals>) => over as LeadSignals;

/** Every note the scorer writes over a wide spread of homes. */
function everyNote(): string[] {
  const notes = new Set<string>();
  const add = (factors: { label: string }[]) => {
    for (const f of factors) {
      notes.add(f.label);
    }
  };
  const score = (l: Lead, s: Partial<LeadSignals> = {}, trend?: string) =>
    add(
      scoreLead(
        l,
        (trend ? { trend } : null) as unknown as Parameters<
          typeof scoreLead
        >[1],
        { regionPrice: null } as unknown as Parameters<typeof scoreLead>[2],
        signals(s)
      ).factors
    );
  for (const leadType of Object.keys(DEFAULT_SCORER_CONFIG.leadTypeScores)) {
    score(lead({ leadType, solicitorFirm: 'Example LLP' }));
  }
  for (const listingType of LISTINGS) {
    score(lead({}), { listingType });
  }
  for (const daysOnMarket of [5, 61, 95, 200]) {
    score(lead({}), { daysOnMarket, reductionCount: 3 });
  }
  for (const floodRisk of ['high', 'medium', 'low']) {
    score(lead({}), { floodRisk } as Partial<LeadSignals>);
  }
  for (const epcRating of ['A', 'C', 'E', 'F', 'G']) {
    score(lead({}), { epcRating } as Partial<LeadSignals>);
  }
  for (const remainingLeaseYears of [45, 75, 120]) {
    score(lead({}), { tenure: 'leasehold', remainingLeaseYears });
  }
  score(lead({ grantType: 'letters_of_administration' }), {
    tenure: 'freehold',
    planningRefusalCount: 4,
  } as Partial<LeadSignals>);
  for (const trend of ['rising', 'stable', 'declining']) {
    score(lead({}), {}, trend);
  }
  const roi = (over: Partial<DealRoiInput>) =>
    add(scoreDealRoi(over as DealRoiInput));
  for (const bmvDiscountPct of [-8, 2, 7, 12, 17, 24]) {
    roi({ bmvDiscountPct, comparableCount: 8 });
    roi({ bmvDiscountPct, comparableCount: 0 });
  }
  for (const cashRoiPct of [-4, 6, 12, 17, 22, 30]) {
    roi({ cashRoiPct, comparableCount: 8 });
  }
  roi({ bmvDiscountPct: 20, avmUnreliable: true } as Partial<DealRoiInput>);
  return [...notes];
}

describe('the scorer’s notes, in plain words', () => {
  const notes = everyNote();

  it('meets a good spread of them', () => {
    expect(notes.length).toBeGreaterThan(45);
  });

  it('leaves no jargon in any of them', () => {
    const bad = notes.flatMap((note) =>
      [noteWords(note), signalWords(note)]
        .filter((words) => JARGON.test(words))
        .map((words) => `${note} -> ${words}`)
    );
    expect(bad).toEqual([]);
  });

  it('says the number when it is about one home', () => {
    expect(noteWords('On market 90+ days (stale) (122d)')).toBe(
      'On the market for 4 months'
    );
    expect(
      noteWords(
        'Priced 12% below area, no condition reason — check why (ROI pending appraisal)'
      )
    ).toBe('Asking 12% less than homes here sell for. Find out why');
    expect(noteWords('Poor EPC (F)')).toBe(
      'Costs a lot to heat (energy rating F)'
    );
  });

  it('says the same thing for every home that had it', () => {
    expect(signalWords('On market 90+ days (stale) (122d)')).toBe(
      signalWords('On market 90+ days (stale) (97d)')
    );
  });

  it('keeps a note it has never met', () => {
    expect(noteWords('Something new')).toBe('Something new');
    expect(reasonWords('some_new_reason')).toBe('Some new reason');
  });
});
