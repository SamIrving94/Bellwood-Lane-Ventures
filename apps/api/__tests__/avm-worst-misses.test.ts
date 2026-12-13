// @vitest-environment node
/**
 * The worst-misses read on the monthly AVM backtest.
 *
 * Locks down the split the whole thing rests on: code picks the worst
 * misses and does every count; the model only points at a combination and
 * writes the words. A combination that cites a sale that does not fit, or
 * that does not hold up when counted, is dropped. And what the model is
 * shown is labels and bands: no address, no postcode, no price.
 */
import { beforeEach, describe, expect, test, vi } from 'vitest';

const model = vi.hoisted(() => ({
  hasProvider: true,
  answer: null as unknown,
  throws: false,
  calls: [] as { user: string; feature: string }[],
}));

vi.mock('@repo/ai/claude', () => ({
  CLAUDE_SONNET: 'claude-sonnet-4-5',
  hasLlmProvider: () => model.hasProvider,
  callClaudeForObject: ({
    user,
    feature,
  }: {
    user: string;
    feature: string;
  }) => {
    model.calls.push({ user, feature });
    if (model.throws) {
      return Promise.reject(new Error('model down'));
    }
    return Promise.resolve(model.answer);
  },
}));

import {
  type BacktestSummary,
  buildBacktestActionCopy,
  summariseMatched,
} from '../app/cron/_lib/avm-backtest';
import {
  type MissRow,
  type ProposedNote,
  compCountBand,
  computeWorstMisses,
  monthsToSaleBand,
  postcodeArea,
  verifyNotes,
  worstMissesCardLine,
} from '../app/cron/_lib/avm-worst-misses';
import {
  AVM_WORST_MISSES_FEATURE,
  buildWorstMissesPrompt,
  readWorstMisses,
} from '../app/cron/_lib/avm-worst-misses-read';

const row = (i: number, over: Partial<MissRow> = {}): MissRow => ({
  snapshotId: `snap_${String(i).padStart(3, '0')}`,
  postcode: 'SW16 4AB',
  appraisedAt: new Date('2026-03-01T08:00:00Z'),
  soldDate: new Date('2026-07-10T00:00:00Z'),
  comparableCount: 9,
  pointEstimatePence: 30_000_000,
  lowPence: 27_000_000,
  highPence: 33_000_000,
  soldPricePence: 30_000_000,
  confidenceLevel: 'high',
  source: 'scout_lead',
  propertyType: 'terraced',
  csaSource: 'distance',
  engineVersion: 'abc1234',
  floorAreaSource: 'epc_uprn',
  ...over,
});

/**
 * 42 matched sales. 30 houses within 5% either way. 12 flats with no
 * verified size and few comps: 10 valued 30% to 48% too high, 2 close.
 * So the 10 worst are all unsized flats, valued too high.
 */
const cohort = (): MissRow[] => {
  const rows: MissRow[] = [];
  for (let i = 0; i < 30; i++) {
    const lean = i % 2 === 0 ? 1.04 : 0.96;
    rows.push(row(i, { pointEstimatePence: Math.round(30_000_000 * lean) }));
  }
  for (let i = 0; i < 12; i++) {
    const miss = i < 10 ? 1.3 + i * 0.02 : 1.01;
    rows.push(
      row(100 + i, {
        postcode: 'M14 5AB',
        propertyType: 'flat',
        floorAreaSource: 'none',
        comparableCount: 2,
        csaSource: 'hmlr',
        confidenceLevel: 'low',
        soldPricePence: 20_000_000,
        pointEstimatePence: Math.round(20_000_000 * miss),
      })
    );
  }
  return rows;
};

beforeEach(() => {
  model.hasProvider = true;
  model.answer = null;
  model.throws = false;
  model.calls = [];
});

describe('bands', () => {
  test('postcode area is the leading letters only', () => {
    expect(postcodeArea('sw16 4ab')).toBe('SW');
    expect(postcodeArea('M14 5AB')).toBe('M');
    expect(postcodeArea('')).toBe('unknown');
  });

  test('comp count and months to sale', () => {
    expect(compCountBand(null)).toBe('unknown');
    expect(compCountBand(0)).toBe('none');
    expect(compCountBand(3)).toBe('1_to_3');
    expect(compCountBand(8)).toBe('8_plus');
    const from = new Date('2026-01-01T00:00:00Z');
    expect(monthsToSaleBand(from, null)).toBe('unknown');
    expect(monthsToSaleBand(from, new Date('2026-02-15T00:00:00Z'))).toBe(
      'under_3'
    );
    expect(monthsToSaleBand(from, new Date('2026-09-01T00:00:00Z'))).toBe(
      '6_to_12'
    );
  });
});

describe('computeWorstMisses', () => {
  test('under the headline sample it says how many it needs, and no more', () => {
    const { facts } = computeWorstMisses(cohort().slice(0, 29));
    expect(facts).toEqual({ enough: false, n: 29, need: 30 });
  });

  test('picks the worst tenth, never fewer than 10, worst first', () => {
    const { facts } = computeWorstMisses(cohort());
    if (!facts.enough) {
      throw new Error('expected a reading');
    }
    expect(facts.n).toBe(42);
    expect(facts.worstN).toBe(10);
    expect(facts.misses.map((m) => m.ref)).toEqual([
      'M1',
      'M2',
      'M3',
      'M4',
      'M5',
      'M6',
      'M7',
      'M8',
      'M9',
      'M10',
    ]);
    expect(facts.misses[0].snapshotId).toBe('snap_109');
    expect(facts.misses[0].absErr).toBeCloseTo(0.48, 5);
    expect(facts.thresholdAbsErr).toBeCloseTo(0.3, 5);
    expect(facts.overCount).toBe(10);
    expect(facts.underCount).toBe(0);
  });

  test('counts what the worst share against every matched sale', () => {
    const { facts } = computeWorstMisses(cohort());
    if (!facts.enough) {
      throw new Error('expected a reading');
    }
    const flats = facts.patterns.find(
      (p) => p.where[0].feature === 'propertyType'
    );
    // All 10 worst are flats; 12 of the 42 matched sales are flats.
    expect(flats).toMatchObject({
      where: [{ feature: 'propertyType', value: 'flat' }],
      inWorst: 10,
      inAll: 12,
    });
    expect(flats?.shareAll).toBeCloseTo(12 / 42, 5);
    expect(flats?.lift).toBeCloseTo(3.5, 5);
    // Valued too high: 10 of 10 worst, 27 of 42 overall. Lift about 1.56.
    const over = facts.patterns.find((p) => p.where[0].feature === 'direction');
    expect(over).toMatchObject({ inWorst: 10, inAll: 27 });
    // Every sale shares one engine version, so it is not a pattern.
    expect(
      facts.patterns.some((p) => p.where[0].feature === 'engineVersion')
    ).toBe(false);
  });

  test('a gap in the record ("unknown") is never called a pattern', () => {
    const rows = cohort().map((r) =>
      r.propertyType === 'flat' ? { ...r, confidenceLevel: null } : r
    );
    const { facts } = computeWorstMisses(rows);
    if (!facts.enough) {
      throw new Error('expected a reading');
    }
    expect(facts.patterns.some((p) => p.where[0].value === 'unknown')).toBe(
      false
    );
  });

  test('the same cohort in another order gives the same list', () => {
    const a = computeWorstMisses(cohort());
    const b = computeWorstMisses([...cohort()].reverse());
    expect(b.facts).toEqual(a.facts);
  });

  test('a sale with no usable price is left out, not scored', () => {
    const rows = [...cohort(), row(999, { soldPricePence: 0 })];
    const { facts } = computeWorstMisses(rows);
    expect(facts.n).toBe(42);
  });
});

describe('verifyNotes', () => {
  const setUp = () => {
    const { facts, allFeatures } = computeWorstMisses(cohort());
    if (!facts.enough) {
      throw new Error('expected a reading');
    }
    return { misses: facts.misses, allFeatures };
  };
  const note = (over: Partial<ProposedNote> = {}): ProposedNote => ({
    title: 'Flats with no verified size',
    reading: 'With no size the engine might lean on nearby larger homes.',
    test: 'Value unsized flats against sized flats only.',
    where: [
      { feature: 'propertyType', value: 'flat' },
      { feature: 'floorAreaSource', value: 'none' },
    ],
    refs: ['M1', 'M2', 'M3'],
    ...over,
  });

  test('keeps a combination that holds up, with OUR counts beside it', () => {
    const { misses, allFeatures } = setUp();
    const { notes, dropped } = verifyNotes([note()], misses, allFeatures);
    expect(dropped).toEqual([]);
    expect(notes).toHaveLength(1);
    // The model cited three. Code counts all ten that fit.
    expect(notes[0].count.inWorst).toBe(10);
    expect(notes[0].count.inAll).toBe(12);
    expect(notes[0].count.refs).toHaveLength(10);
  });

  test('drops a note that cites a miss that is not on the list', () => {
    const { misses, allFeatures } = setUp();
    const out = verifyNotes(
      [note({ refs: ['M1', 'M99'] })],
      misses,
      allFeatures
    );
    expect(out.notes).toEqual([]);
    expect(out.dropped).toEqual(['cites_unknown_miss']);
  });

  test('drops a note when a miss it cites does not fit what it names', () => {
    const { misses, allFeatures } = setUp();
    const out = verifyNotes(
      [note({ where: [{ feature: 'propertyType', value: 'terraced' }] })],
      misses,
      allFeatures
    );
    expect(out.dropped).toEqual(['cited_miss_does_not_fit']);
  });

  test('drops a combination that is real but does not hold up', () => {
    const { misses, allFeatures } = setUp();
    // Every sale has this engine version, so it is no more common among
    // the worst than anywhere else.
    const out = verifyNotes(
      [note({ where: [{ feature: 'engineVersion', value: 'abc1234' }] })],
      misses,
      allFeatures
    );
    expect(out.dropped).toEqual(['does_not_hold_up']);
  });

  test('drops a note whose words state a figure nobody counted', () => {
    const { misses, allFeatures } = setUp();
    const out = verifyNotes(
      [note({ reading: 'These flats are 40% over on average.' })],
      misses,
      allFeatures
    );
    expect(out.notes).toEqual([]);
    expect(out.dropped).toEqual(['states_a_figure']);
  });

  test('drops a repeat and a note with no conditions', () => {
    const { misses, allFeatures } = setUp();
    const out = verifyNotes(
      [note(), note({ title: 'Same again' }), note({ where: [] })],
      misses,
      allFeatures
    );
    expect(out.notes).toHaveLength(1);
    expect(out.dropped).toEqual(['duplicate', 'no_conditions']);
  });
});

describe('what the model is shown', () => {
  test('labels and bands only: no address, postcode, price or record id', () => {
    const { facts, allFeatures } = computeWorstMisses(cohort());
    if (!facts.enough) {
      throw new Error('expected a reading');
    }
    const prompt = buildWorstMissesPrompt(facts, allFeatures);
    expect(prompt).toContain(
      'M1 | 48% | over | low | hmlr | 1_to_3 | none | flat'
    );
    expect(prompt).toContain('propertyType: terraced=30, flat=12');
    expect(prompt).toContain('area: SW=30, M=12');
    // The full postcodes, the snapshot ids and the prices never appear.
    expect(prompt).not.toContain('M14');
    expect(prompt).not.toContain('5AB');
    expect(prompt).not.toContain('SW16');
    expect(prompt).not.toContain('snap_');
    expect(prompt).not.toContain('20000000');
    expect(prompt).not.toContain('£');
  });
});

describe('readWorstMisses', () => {
  const run = (msLeft = 200_000, rows = cohort()) => {
    const { facts, allFeatures } = computeWorstMisses(rows);
    return readWorstMisses({ facts, allFeatures, msLeft });
  };

  test('too few sales: the model is never called', async () => {
    expect(await run(200_000, cohort().slice(0, 20))).toEqual({
      status: 'too_few',
    });
    expect(model.calls).toHaveLength(0);
  });

  test('no model connected: says so, calls nothing', async () => {
    model.hasProvider = false;
    expect(await run()).toEqual({ status: 'no_provider' });
    expect(model.calls).toHaveLength(0);
  });

  test('not enough of the run left: does not start a call', async () => {
    expect(await run(60_000)).toEqual({ status: 'out_of_time' });
    expect(model.calls).toHaveLength(0);
  });

  test('a model that returns nothing, or throws, is a status and not an error', async () => {
    expect(await run()).toEqual({ status: 'failed' });
    model.throws = true;
    expect(await run()).toEqual({ status: 'failed' });
  });

  test('stores what held up, and records what was dropped and why', async () => {
    model.answer = {
      notes: [
        {
          title: 'Flats with few comps',
          reading: 'Thin evidence might let one odd sale set the value.',
          test: 'Require more comps for flats and compare the error.',
          where: [
            { feature: 'propertyType', value: 'flat' },
            { feature: 'compCount', value: '1_to_3' },
          ],
          refs: ['M1', 'M4'],
        },
        {
          title: 'Terraces',
          reading: 'Terraces might be the problem.',
          test: 'Look at terraces.',
          where: [{ feature: 'propertyType', value: 'terraced' }],
          refs: ['M2'],
        },
      ],
    };
    const read = await run();
    expect(model.calls[0].feature).toBe(AVM_WORST_MISSES_FEATURE);
    if (read.status !== 'done') {
      throw new Error(`expected done, got ${read.status}`);
    }
    expect(read.proposed).toBe(2);
    expect(read.dropped).toEqual(['cited_miss_does_not_fit']);
    expect(read.notes.map((n) => n.title)).toEqual(['Flats with few comps']);
    expect(read.notes[0].count.inWorst).toBe(10);
  });
});

describe('the founder card', () => {
  const summaryOf = (rows: MissRow[]): BacktestSummary =>
    summariseMatched(rows);

  test('one plain line naming the strongest count', () => {
    const { facts } = computeWorstMisses(cohort());
    const line = worstMissesCardLine(facts);
    expect(line).toContain('Worst misses: 10 of the 10 worst fit');
    expect(line).toContain('A count, not a verdict.');
  });

  test('no line when there are too few sales', () => {
    const { facts } = computeWorstMisses(cohort().slice(0, 12));
    expect(worstMissesCardLine(facts)).toBeNull();
  });

  test('the monthly card carries the line only when it has a reading', () => {
    const rows = cohort();
    const { facts } = computeWorstMisses(rows);
    const withReading = buildBacktestActionCopy({
      summary: summaryOf(rows),
      pending: 5,
      excluded: 0,
      expired: 0,
      monthLabel: '2026-12',
      worstMissesLine: worstMissesCardLine(facts),
    });
    expect(withReading.description).toContain('Worst misses: 10 of the 10');

    const few = rows.slice(0, 12);
    const tooFew = buildBacktestActionCopy({
      summary: summaryOf(few),
      pending: 5,
      excluded: 0,
      expired: 0,
      monthLabel: '2026-12',
      worstMissesLine: 'Worst misses: should not appear',
    });
    expect(tooFew.description).not.toContain('Worst misses');
  });
});
