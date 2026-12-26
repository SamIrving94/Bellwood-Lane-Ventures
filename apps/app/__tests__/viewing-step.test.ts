import {
  isStepFor,
  offerDueBy,
  stepForViewing,
  viewedAt,
} from '@/lib/viewing-step';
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
      nextStepNote: 'Call',
    };
    expect(stepForViewing(NOW, viewing, later)?.nextStepNote).toBe(
      'Viewing with Mo. Then: Call, Fri 8 Jan, 10am'
    );
    const offer = { ...later, nextStepNote: 'Send the offer' };
    expect(stepForViewing(NOW, viewing, offer)?.nextStepNote).toBe(
      'Viewing with Mo. Then: Send the offer by Fri 8 Jan'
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

describe('once the viewing has been', () => {
  const step = { nextStepAt: viewing.at, nextStepNote: 'Viewing with Mo' };

  it('asks after three quarters of an hour, not on the doorstep', () => {
    expect(viewedAt(step, at('2027-01-06T11:00:00Z'))).toBeNull();
    expect(viewedAt(step, at('2027-01-06T11:15:00Z'))).toEqual(viewing.at);
    // Nobody has said, so it keeps asking.
    expect(viewedAt(step, at('2027-01-20T09:00:00Z'))).toEqual(viewing.at);
  });

  it('asks about viewings only', () => {
    const now = at('2027-01-20T09:00:00Z');
    expect(viewedAt({ ...step, nextStepNote: 'Call' }, now)).toBeNull();
    expect(viewedAt({ ...step, nextStepNote: null }, now)).toBeNull();
    expect(viewedAt({ ...step, nextStepAt: null }, now)).toBeNull();
  });

  it('promises our offer two working days on, as the website does', () => {
    const due = (iso: string, backOn: string | null = null) =>
      offerDueBy(at(iso), backOn);
    // Seen on a Wednesday, a Thursday and a Friday.
    expect(due('2027-01-06T10:30:00Z')).toEqual(at('2027-01-08T10:00:00Z'));
    expect(due('2027-01-07T10:30:00Z')).toEqual(at('2027-01-11T10:00:00Z'));
    expect(due('2027-01-08T10:30:00Z')).toEqual(at('2027-01-12T10:00:00Z'));
    // Christmas, the weekend and the days we are away do not count.
    expect(due('2026-12-23T14:00:00Z', '2027-01-04')).toEqual(
      at('2027-01-05T10:00:00Z')
    );
  });
});
