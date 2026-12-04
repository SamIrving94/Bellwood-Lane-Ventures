import { describe, expect, it } from 'vitest';
import {
  type MotivationEvalCase,
  formatRate,
  parseMotivationCases,
  scoreMotivationEval,
} from '../motivation-eval';
import type { MotivationLevel, MotivationRead } from '../motivation-signals';

function evalCase(
  id: string,
  label: MotivationLevel | null
): MotivationEvalCase {
  return { id, address: `${id} Test Street`, summary: 'listing text', label };
}

function read(
  level: MotivationLevel,
  evidenceVerified?: boolean
): MotivationRead {
  return {
    level,
    signals: level === 'none' ? [] : ['executor_sale'],
    leadType: null,
    evidence: level === 'none' ? '' : 'a quote',
    ...(evidenceVerified === undefined ? {} : { evidenceVerified }),
  };
}

describe('scoreMotivationEval', () => {
  it('reports hits and misses separately, never one blended figure', () => {
    const cases = [
      evalCase('s1', 'strong'),
      evalCase('s2', 'strong'),
      evalCase('m1', 'some'),
      evalCase('n1', 'none'),
      evalCase('n2', 'none'),
    ];
    const reads = new Map<string, MotivationRead>([
      ['s1', read('strong', true)], // right
      ['s2', read('none')], // missed a strong
      ['m1', read('strong', false)], // over-called, quote not in text
      ['n1', read('none')], // right
      ['n2', read('some', true)], // false alarm
    ]);

    const report = scoreMotivationEval(cases, reads);

    expect(report.labelled).toBe(5);
    expect(report.labels).toEqual({ strong: 2, some: 1, none: 2 });
    expect(report.agreement).toEqual({ hit: 2, of: 5, rate: 0.4 });
    // Model said strong twice (s1, m1); the founder agrees on one.
    expect(report.strongPrecision).toEqual({ hit: 1, of: 2, rate: 0.5 });
    // Founder said strong twice (s1, s2); the model found one.
    expect(report.strongRecall).toEqual({ hit: 1, of: 2, rate: 0.5 });
    // Model saw a signal on s1, m1, n2; the founder agrees on s1 and m1.
    expect(report.anySignalPrecision.hit).toBe(2);
    expect(report.anySignalPrecision.of).toBe(3);
    // Founder saw a signal on s1, s2, m1; the model found s1 and m1.
    expect(report.anySignalRecall.hit).toBe(2);
    expect(report.anySignalRecall.of).toBe(3);
    // Three reads carried a signal; two quoted words found in the text.
    expect(report.quoteCheck).toEqual({ hit: 2, of: 3, rate: 2 / 3 });
    expect(report.disagreements.map((d) => d.id)).toEqual(['s2', 'm1', 'n2']);
    expect(report.disagreements[1]).toMatchObject({
      label: 'some',
      model: 'strong',
      evidenceVerified: false,
    });
  });

  it('a read that says "none" to everything scores zero recall, not high accuracy', () => {
    const cases = [
      evalCase('s1', 'strong'),
      ...Array.from({ length: 9 }, (_, i) => evalCase(`n${i}`, 'none')),
    ];
    const reads = new Map(cases.map((c) => [c.id, read('none')]));

    const report = scoreMotivationEval(cases, reads);

    expect(report.agreement.rate).toBe(0.9);
    expect(report.strongRecall).toEqual({ hit: 0, of: 1, rate: 0 });
    // Nothing called strong, so precision has nothing to measure.
    expect(report.strongPrecision.rate).toBeNull();
  });

  it('skips unlabelled cases and counts a missing read as a miss, never hidden', () => {
    const cases = [
      evalCase('todo', null),
      evalCase('s1', 'strong'),
      evalCase('n1', 'none'),
    ];

    const report = scoreMotivationEval(cases, new Map());

    expect(report.total).toBe(3);
    expect(report.labelled).toBe(2);
    expect(report.noRead).toBe(2);
    // No read on a "none" listing agrees; no read on a "strong" does not.
    expect(report.agreement).toEqual({ hit: 1, of: 2, rate: 0.5 });
    expect(report.strongRecall).toEqual({ hit: 0, of: 1, rate: 0 });
    expect(report.disagreements).toEqual([
      {
        id: 's1',
        address: 's1 Test Street',
        label: 'strong',
        model: 'no_read',
        evidence: null,
        evidenceVerified: null,
      },
    ]);
  });
});

describe('formatRate', () => {
  it('reads as plain words', () => {
    expect(formatRate({ hit: 17, of: 20, rate: 0.85 })).toBe('17 of 20 (85%)');
    expect(formatRate({ hit: 0, of: 0, rate: null })).toBe('none to measure');
  });
});

describe('parseMotivationCases', () => {
  it('reads one case per line and ignores blank lines and // comments', () => {
    const cases = parseMotivationCases(
      [
        '// invented example',
        '{"id":"a","address":"1 Test Street","summary":"Executor sale.","label":"strong","note":"says executor"}',
        '',
        '{"id":"b","summary":"A lovely home.","label":null}',
      ].join('\n')
    );

    expect(cases).toHaveLength(2);
    expect(cases[0]).toMatchObject({
      id: 'a',
      label: 'strong',
      note: 'says executor',
    });
    expect(cases[1]).toMatchObject({ id: 'b', address: '', label: null });
  });

  it('stops on a bad row with its line number: a skipped case would shrink the set', () => {
    expect(() => parseMotivationCases('{"id":"a","summary":"x"\n')).toThrow(
      'line 1: not valid JSON'
    );
    expect(() =>
      parseMotivationCases('{"id":"a","summary":"x","label":"maybe"}')
    ).toThrow('line 1: "label" must be');
    expect(() =>
      parseMotivationCases(
        '{"id":"a","summary":"x","label":"none"}\n{"id":"a","summary":"y","label":"none"}'
      )
    ).toThrow('line 2: duplicate id "a"');
    expect(() => parseMotivationCases('{"id":"a","label":"none"}')).toThrow(
      'line 1: "summary"'
    );
  });
});
