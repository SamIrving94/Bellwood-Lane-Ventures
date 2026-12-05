import { describe, expect, it } from 'vitest';
import { computeNumbers } from '../lib/pipeline-numbers';

const t = (h: number) => new Date(Date.UTC(2026, 11, 1, 0) + h * 3_600_000);

describe('computeNumbers', () => {
  it('counts enquiries, contacts, stage moves and speed to lead', () => {
    const r = computeNumbers({
      since: t(0),
      notNowReason: 'Not now',
      cards: [
        {
          id: 'a',
          createdAt: t(1),
          sourceLabel: 'Facebook form',
          isEnquiry: true,
        },
        {
          id: 'b',
          createdAt: t(2),
          sourceLabel: 'Facebook form',
          isEnquiry: true,
        },
        { id: 'c', createdAt: t(3), sourceLabel: 'Website', isEnquiry: true },
        {
          id: 'old',
          createdAt: t(-50),
          sourceLabel: 'Scout',
          isEnquiry: false,
        },
      ],
      activities: [
        { dealId: 'a', action: 'deal_created', detail: null, createdAt: t(1) },
        {
          dealId: 'a',
          action: 'contact',
          detail: 'Called, spoke to them',
          createdAt: t(3),
        },
        {
          dealId: 'b',
          action: 'contact',
          detail: 'Opened WhatsApp',
          createdAt: t(32),
        },
        {
          dealId: 'b',
          action: 'contact',
          detail: 'Called, no answer',
          createdAt: t(40),
        },
        {
          dealId: 'old',
          action: 'status_change',
          detail: 'Moved from contacted to valuation',
          createdAt: t(5),
        },
        {
          dealId: 'old',
          action: 'status_change',
          detail: 'Moved from valuation to offer made',
          createdAt: t(6),
        },
      ],
      lostReasons: ['Spam or test', 'Spam or test', 'No reply', 'Not now'],
    });
    expect(r.enquiries).toBe(3);
    expect(r.bySource[0]).toEqual({ label: 'Facebook form', count: 2 });
    expect(r.calls).toBe(2);
    expect(r.spoke).toBe(1);
    expect(r.whatsapps).toBe(1);
    expect(r.viewings).toBe(1);
    expect(r.offers).toBe(1);
    expect(r.within24h).toBe(1);
    expect(r.notReached).toBe(1);
    expect(r.medianHours).toBe(16);
    expect(r.lost[0]).toEqual({ reason: 'Spam or test', count: 2 });
    expect(r.parked).toBe(1);
  });
});
