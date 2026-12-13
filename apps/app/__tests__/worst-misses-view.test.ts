/**
 * The "Worst misses" section of /appraisals/backtest, as data.
 *
 * The block is JSON written by the cron app, and events stored before Dec
 * 2026 do not carry it. So the page must cope with nothing, with a shape it
 * does not know, and with each way the model's read can end.
 */
import { describe, expect, test } from 'vitest';
import {
  conditionLabel,
  countLine,
  parseWorstMisses,
  patternLabel,
  readMessage,
} from '../lib/worst-misses-view';

const count = {
  where: [
    { feature: 'propertyType', value: 'flat' },
    { feature: 'floorAreaSource', value: 'none' },
  ],
  inWorst: 10,
  inAll: 12,
  shareWorst: 1,
  shareAll: 12 / 42,
  lift: 3.5,
  refs: ['M1', 'M2'],
};

const block = (read: unknown) => ({
  facts: {
    enough: true,
    n: 42,
    worstN: 10,
    thresholdAbsErr: 0.3,
    medianAbsErrWorst: 0.39,
    overCount: 10,
    underCount: 0,
    misses: [
      {
        ref: 'M1',
        snapshotId: 'snap_1',
        absErr: 0.48,
        signedErr: 0.48,
        features: { propertyType: 'flat', confidence: 'low' },
      },
      { ref: 'M2' },
    ],
    patterns: [count, { where: [] }],
  },
  read,
});

describe('parseWorstMisses', () => {
  test('an older event with no block reads as nothing', () => {
    expect(parseWorstMisses(undefined)).toBeNull();
    expect(parseWorstMisses('nope')).toBeNull();
    expect(parseWorstMisses({ facts: { worstN: 3 } })).toBeNull();
  });

  test('too few sales carries how many are needed', () => {
    expect(
      parseWorstMisses({
        facts: { enough: false, n: 12, need: 30 },
        read: { status: 'too_few' },
      })
    ).toEqual({ enough: false, n: 12, need: 30 });
  });

  test('keeps what it can read and leaves out a broken row', () => {
    const view = parseWorstMisses(block({ status: 'failed' }));
    if (!view?.enough) {
      throw new Error('expected a reading');
    }
    expect(view.worstN).toBe(10);
    expect(view.misses.map((m) => m.ref)).toEqual(['M1']);
    expect(view.patterns).toHaveLength(1);
    expect(view.read).toEqual({
      status: 'failed',
      notes: [],
      proposed: 0,
      droppedCount: 0,
    });
  });

  test('a read status it does not know is shown as not read yet', () => {
    const view = parseWorstMisses(block({ status: 'something_new' }));
    expect(view?.enough && view.read.status).toBe('not_run');
  });

  test('a finished read keeps its notes and counts what was dropped', () => {
    const view = parseWorstMisses(
      block({
        status: 'done',
        proposed: 3,
        dropped: ['does_not_hold_up', 'cited_miss_does_not_fit'],
        notes: [
          {
            title: 'Flats with no size',
            reading: 'Might lean high.',
            test: 'Try it.',
            count,
          },
          { title: 'No count beside it', reading: 'So it is not shown.' },
        ],
      })
    );
    if (!view?.enough) {
      throw new Error('expected a reading');
    }
    expect(view.read.notes.map((n) => n.title)).toEqual(['Flats with no size']);
    expect(view.read.proposed).toBe(3);
    expect(view.read.droppedCount).toBe(2);
  });
});

describe('plain words', () => {
  test('known labels read as words; unknown ones still read', () => {
    expect(conditionLabel({ feature: 'floorAreaSource', value: 'none' })).toBe(
      'No verified size'
    );
    expect(
      conditionLabel({ feature: 'propertyType', value: 'semi_detached' })
    ).toBe('Type: semi detached');
    expect(conditionLabel({ feature: 'area', value: 'SW' })).toBe(
      'Postcode area: SW'
    );
    expect(patternLabel(count.where)).toBe('Type: flat + No verified size');
  });

  test('the count line gives both sides of the comparison', () => {
    expect(countLine(count, 10)).toBe(
      '10 of the 10 worst · 29% of all matched sales · 3.5 times as common among the worst'
    );
  });

  test('each way the read can end has its own plain sentence', () => {
    const say = (read: unknown) => {
      const view = parseWorstMisses(block(read));
      return view ? readMessage(view) : null;
    };
    expect(say({ status: 'no_provider' })).toContain('No model is connected');
    expect(say({ status: 'out_of_time' })).toContain('ran out of time');
    expect(say({ status: 'failed' })).toContain('failed this month');
    expect(say({ status: 'not_run' })).toContain('has not read');
    expect(
      say({ status: 'done', proposed: 2, dropped: ['a', 'b'], notes: [] })
    ).toContain('None held up when counted');
    expect(say({ status: 'done', proposed: 0, notes: [] })).toContain(
      'saw nothing that stands out'
    );
    // With a note to show there is no message: the note is the content.
    expect(
      say({
        status: 'done',
        proposed: 1,
        notes: [{ title: 'T', reading: 'R', test: '', count }],
      })
    ).toBeNull();
  });
});
