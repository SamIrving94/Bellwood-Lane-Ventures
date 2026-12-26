import { isStepFor, stepForViewing } from '@/lib/viewing-step';
import { describe, expect, it } from 'vitest';

const NOW = new Date('2026-12-26T10:00:00Z');
const at = (iso: string) => new Date(iso);
const viewing = { at: at('2027-01-06T10:30:00Z'), who: 'Mo' };

describe('stepForViewing', () => {
  it('books the viewing when nothing else is', () => {
    expect(stepForViewing(NOW, viewing, null)).toEqual({
      nextStepAt: viewing.at,
      nextStepNote: 'Viewing with Mo',
    });
  });

  it('takes the place of a step that has gone by', () => {
    const late = {
      nextStepAt: at('2026-12-20T10:00:00Z'),
      nextStepNote: 'Book the viewing',
    };
    expect(stepForViewing(NOW, viewing, late)?.nextStepNote).toBe(
      'Viewing with Mo'
    );
  });

  it('leaves a step that comes before the viewing', () => {
    const sooner = {
      nextStepAt: at('2027-01-04T10:00:00Z'),
      nextStepNote: 'Ring about the keys',
    };
    expect(stepForViewing(NOW, viewing, sooner)).toBeNull();
  });

  it('keeps what comes after it in the words', () => {
    const later = {
      nextStepAt: at('2027-01-08T10:00:00Z'),
      nextStepNote: 'Send the offer',
    };
    expect(stepForViewing(NOW, viewing, later)?.nextStepNote).toBe(
      'Viewing with Mo. Then: Send the offer, Fri 8 Jan, 10am'
    );
  });

  it('does nothing for a viewing that has been', () => {
    const past = { at: at('2026-12-24T10:30:00Z'), who: null };
    expect(stepForViewing(NOW, past, null)).toBeNull();
  });
});

describe('isStepFor', () => {
  const step = { nextStepAt: viewing.at, nextStepNote: 'Viewing with Mo' };

  it('knows its own step', () => {
    expect(isStepFor(viewing.at, step)).toBe(true);
  });

  it('leaves a step of somebody else', () => {
    expect(isStepFor(viewing.at, { ...step, nextStepNote: 'Call' })).toBe(
      false
    );
    expect(isStepFor(at('2027-01-07T10:30:00Z'), step)).toBe(false);
    expect(isStepFor(null, step)).toBe(false);
  });
});
