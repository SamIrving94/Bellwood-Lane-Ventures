import { describe, expect, it } from 'vitest';
import { computeNumbers } from '../lib/pipeline-numbers';
import {
  CHASE_LIMIT,
  DEFAULT_WHATSAPP_MESSAGE,
  chaseTries,
  fillMessage,
  nextChaseStep,
  whatsappDraft,
} from '../lib/pipeline-stages';

describe('fillMessage', () => {
  it('fills name and postcode', () => {
    expect(
      fillMessage('Hi {name}, about your home in {postcode}.', {
        sellerName: 'Jo Example',
        postcode: 'AB1 2CD',
      })
    ).toBe('Hi Jo, about your home in AB1 2CD.');
  });

  it('leaves out a missing name or postcode neatly', () => {
    expect(
      fillMessage(DEFAULT_WHATSAPP_MESSAGE, { sellerName: null, postcode: '' })
    ).toBe(
      "Hi, it's Kept here. Thanks for your enquiry about your home. When is a good time for a quick call? It takes about 10 minutes."
    );
  });

  it('uses the founders wording when set, the default when empty', () => {
    const own = whatsappDraft({
      sellerName: 'Sam',
      postcode: null,
      template: 'Hello {name}! Ant from Kept.',
    });
    expect(own).toBe('Hello Sam! Ant from Kept.');
    expect(
      whatsappDraft({ sellerName: 'Sam', postcode: null, template: '  ' })
    ).toContain("it's Kept here");
  });
});

describe('chase steps', () => {
  const since = new Date('2026-12-01T09:00:00Z');
  const at = (iso: string, detail: string, action = 'contact') => ({
    action,
    detail,
    createdAt: new Date(iso),
  });

  it('counts one try a day, only real tries, only since the stage began', () => {
    const tries = chaseTries(
      [
        at('2026-11-30T10:00:00Z', 'Called, no answer'), // before the stage
        at('2026-12-01T10:00:00Z', 'Called, no answer'),
        at('2026-12-01T10:05:00Z', 'Opened WhatsApp'), // same day
        at('2026-12-02T10:00:00Z', 'Opened email'),
        at('2026-12-03T10:00:00Z', 'Called, spoke to them'), // not a try
        at('2026-12-03T11:00:00Z', 'Next step', 'next_step'),
      ],
      since
    );
    expect(tries).toBe(2);
  });

  it('books tomorrow, then 3 days, then asks to close', () => {
    const now = new Date('2026-12-01T15:00:00');
    const one = nextChaseStep(1, now);
    expect(one.note).toBe('2nd try');
    expect(one.at.getDate()).toBe(2);
    const two = nextChaseStep(2, now);
    expect(two.note).toBe('3rd try');
    expect(two.at.getDate()).toBe(4);
    expect(nextChaseStep(CHASE_LIMIT, now).note).toMatch(/close it/);
  });
});

describe('numbers: phone, Talking, Completed', () => {
  it('counts each step once', () => {
    const t = (h: number) => new Date(Date.UTC(2026, 11, 1, 0) + h * 3_600_000);
    const r = computeNumbers({
      since: t(0),
      notNowReason: 'Not now',
      cards: [
        {
          id: 'a',
          createdAt: t(1),
          sourceLabel: 'Web',
          isEnquiry: true,
          hasPhone: true,
        },
        {
          id: 'b',
          createdAt: t(1),
          sourceLabel: 'Web',
          isEnquiry: true,
          hasPhone: false,
        },
      ],
      activities: [
        {
          dealId: 'a',
          action: 'auto_stage',
          detail: 'Moved to Talking: they emailed us',
          createdAt: t(2),
        },
        {
          dealId: 'a',
          action: 'status_change',
          detail: 'Moved from new lead to contacted',
          createdAt: t(3),
        },
        {
          dealId: 'a',
          action: 'status_change',
          detail: 'Moved from exchanged to completed',
          createdAt: t(4),
        },
      ],
      lostReasons: [],
    });
    expect(r.withPhone).toBe(1);
    expect(r.talking).toBe(1);
    expect(r.completed).toBe(1);
  });
});
