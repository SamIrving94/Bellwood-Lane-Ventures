import { type Rating, checkScores } from '@/lib/score-check';
import { describe, expect, it } from 'vitest';

const rated = (
  rating: number,
  scorerScore: number,
  labels: string[] = []
): Rating => ({
  rating,
  overrides: {
    _context: { scorerScore, scoreFactors: labels.map((label) => ({ label })) },
  },
});

describe('how close the scores are to what you thought', () => {
  it('sorts homes into agreed, too low and too high', () => {
    // Five stars is 100, one star is 0, three is 50.
    const check = checkScores([
      rated(5, 90),
      rated(5, 40),
      rated(1, 60),
      rated(3, 55),
    ]);
    expect(check).toMatchObject({
      rated: 4,
      agreed: 2,
      tooLow: 1,
      tooHigh: 1,
    });
  });

  it('leaves out a rating with no score beside it', () => {
    expect(checkScores([{ rating: 4, overrides: null }]).rated).toBe(0);
  });

  it('counts a signal once, whatever its number of days', () => {
    const check = checkScores([
      rated(1, 50, ['On market 90+ days (stale) (97d)']),
      rated(2, 50, ['On market 90+ days (stale) (122d)']),
      rated(2, 50, ['On market 90+ days (stale) (150d)']),
      rated(5, 50, ['Freehold']),
    ]);
    expect(check.signals).toHaveLength(1);
    expect(check.signals[0]).toMatchObject({
      homes: 3,
      disliked: 3,
      weight: 'too much',
    });
  });

  it('adds up what the notes say, with your own words', () => {
    const note = (quote: string): Rating => ({
      rating: 4,
      overrides: {
        _insights: {
          likes: [{ theme: 'garden', quote }],
          dislikes: [{ theme: 'damp', quote: 'damp in the back room' }],
          dealbreakers: ['Never on a main road'],
        },
      },
    });
    const check = checkScores([note('lovely big garden'), note('')]);
    expect(check.tastes).toHaveLength(2);
    expect(check.tastes[0]).toMatchObject({ theme: 'garden', liked: 2 });
    expect(check.tastes[0]?.quote).toBe('lovely big garden');
    expect(check.never).toEqual([{ rule: 'never on a main road', times: 2 }]);
  });
});
