import { aboutPounds, pounds } from '@/lib/money';
import {
  type Plan,
  profitLine,
  startingPlan,
  sumsFor,
  worksOf,
} from '@/lib/scout-profit';
import { describe, expect, it } from 'vitest';

const K = 100_000;
const plan = (part: Partial<Plan> = {}): Plan => ({
  figure: 300 * K,
  condition: 'tired',
  works: 30 * K,
  offer: 190 * K,
  route: 'private_treaty',
  extra: 0,
  target: 20,
  months: 12,
  ...part,
});

describe('where the sums start', () => {
  it('starts from what the valuation found', () => {
    const start = startingPlan(
      {
        propertyData: { pricePence: 280 * K },
        avmFull: {
          inferredCondition: 'dated',
          refurbEstimatePence: 21 * K,
          finalOfferPence: 230 * K,
        },
      },
      300 * K,
      { target: 0.25 }
    );
    expect(start).toMatchObject({
      condition: 'dated',
      works: 21 * K,
      offer: 230 * K,
      target: 25,
    });
  });

  it('falls back to the usual, and never offers more than it is worth', () => {
    const start = startingPlan(
      {
        propertyData: { pricePence: 400 * K },
        avmFull: { inferredCondition: 'a palace' },
      },
      300 * K
    );
    expect(start).toMatchObject({
      condition: 'tired',
      works: 36 * K,
      offer: 300 * K,
      target: 20,
    });
  });

  it('has no offer when nobody has named a price', () => {
    expect(startingPlan({}, 300 * K).offer).toBeNull();
  });
});

describe('the answer', () => {
  it('says it adds up when it clears what we want', () => {
    const { answer, profit, back } = sumsFor(plan());
    expect(back).toBeGreaterThanOrEqual(20);
    expect(answer.tone).toBe('good');
    expect(answer.words).toBe(
      `We would make ${aboutPounds(profit ?? 0)}, which is ${back}% on top of what we put in.`
    );
  });

  it('says how low we would have to go when there is not enough in it', () => {
    const { answer, most } = sumsFor(plan({ offer: 225 * K }));
    expect(answer.title).toBe('Not enough in it');
    expect(answer.words).toContain('We want 20%.');
    expect(answer.words).toContain(`It works at ${pounds(most ?? 0)} or less.`);
  });

  it('says a loss is a loss', () => {
    const { answer, profit } = sumsFor(plan({ offer: 300 * K }));
    expect(profit).toBeLessThan(0);
    expect(answer.title).toBe('We would lose money');
    expect(answer.words).not.toContain('-');
  });

  it('says when no price works', () => {
    const { most, answer } = sumsFor(plan({ works: 290 * K }));
    expect(most).toBeNull();
    expect(answer.words).toContain('at any price');
  });

  it('gives the most we could pay when there is no offer yet', () => {
    const sums = sumsFor(plan({ offer: null }));
    expect(sums.profit).toBeNull();
    expect(sums.answer.tone).toBe('quiet');
    expect(sums.answer.words).toContain(pounds(sums.most ?? 0));
    expect(profitLine(sums)).toBe('Put in an offer to see');
  });

  it('says the answer in one line while it is folded away', () => {
    const good = sumsFor(plan());
    expect(profitLine(good)).toBe(
      `It adds up. ${aboutPounds(good.profit ?? 0)} at our offer`
    );
    const loss = sumsFor(plan({ offer: 300 * K }));
    expect(profitLine(loss)).toBe(
      `${aboutPounds(-(loss.profit ?? 0))} down at our offer`
    );
  });

  it('buying at the most we could pay does make what we want', () => {
    const { most } = sumsFor(plan());
    expect(sumsFor(plan({ offer: most })).answer.tone).toBe('good');
  });

  it('counts a longer loan as costing more', () => {
    const short = sumsFor(plan({ months: 4 })).backOnLoan ?? 0;
    const long = sumsFor(plan({ months: 18 })).backOnLoan ?? 0;
    expect(short).toBeGreaterThan(long);
  });
});

describe('the cost of the work', () => {
  it('puts the lines in plain words', () => {
    const works = worksOf({
      avmFull: {
        inferredCondition: 'tired',
        conditionRationale: 'Old kitchen, worn carpets.',
        refurbAssumedFloorArea: true,
        refurbLines: [
          { label: 'Base refurb · tired · £550/m² × 78m²', pence: 42_900_00 },
          { label: 'Damp treatment', pence: 6_000_00 },
          { label: 'Fire damage', pence: 25_000_00 },
        ],
      },
    });
    expect(works.lines.map((l) => l.label)).toEqual([
      'All through, £550 a square metre for 78 m²',
      'Treating the damp',
      'Fire damage',
    ]);
    expect(works.sizeGuessed).toBe(true);
    expect(works.seen).toBe('Old kitchen, worn carpets.');
  });

  it('has nothing to say about a home nobody has looked at', () => {
    expect(worksOf(null)).toEqual({
      lines: [],
      sizeGuessed: false,
      seen: null,
    });
  });
});
