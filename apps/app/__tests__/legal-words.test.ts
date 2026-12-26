import { legalStatus, legalSteps, legalWords } from '@/lib/legal-words';
import { LEGAL_STEPS } from '@repo/database/legal-steps';
import { describe, expect, it } from 'vitest';

const DAY = 24 * 60 * 60 * 1000;
const START = new Date('2027-01-04T10:00:00Z');
const daysOn = (days: number) => new Date(START.getTime() + days * DAY);

const rows = (done: string[] = []) =>
  LEGAL_STEPS.map((s) => ({
    id: s.key,
    stepKey: s.key,
    completed: done.includes(s.key),
    completedAt: done.includes(s.key) ? START : null,
    notes: null,
    createdAt: START,
  }));

describe('the legal checklist in plain words', () => {
  it('has words of its own for every step there is', () => {
    for (const { key } of LEGAL_STEPS) {
      expect(legalWords(key)).not.toMatch(/_|AML|SDLT|HMLR|vendor|panel/i);
    }
  });

  it('puts the steps in the order the work happens', () => {
    const titles = legalSteps(rows(), START).map((s) => s.title);
    expect(titles[0]).toBe('Tell our solicitor to start');
    expect(titles[1]).toBe('Searches ordered');
    expect(titles.at(-1)).toContain('Stamp duty');
  });

  it('says how late a step is, and never for one that is done', () => {
    const steps = legalSteps(rows(['instruct_solicitor']), daysOn(5));
    expect(steps[0]).toMatchObject({ done: true, daysLate: 0 });
    // Due on day 2.
    expect(steps[1]).toMatchObject({ done: false, daysLate: 3 });
    // Due on day 7.
    expect(steps[3].daysLate).toBe(0);
  });

  it('sums it up in one line', () => {
    expect(legalStatus([], false)).toEqual({
      status: 'Starts when the price is agreed',
      look: false,
    });
    expect(legalStatus([], true).look).toBe(true);
    expect(legalStatus(legalSteps(rows(), START), true).status).toBe(
      '0 of 12 done. Next: tell our solicitor to start'
    );
    expect(legalStatus(legalSteps(rows(), daysOn(5)), true)).toEqual({
      status: '0 of 12 done. 3 running late',
      look: true,
    });
    expect(
      legalStatus(legalSteps(rows(LEGAL_STEPS.map((s) => s.key)), START), true)
        .status
    ).toBe('All done');
  });
});
