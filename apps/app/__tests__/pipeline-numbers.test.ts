import { describe, expect, it } from 'vitest';
import { computeNumbers, stageMoney } from '../lib/pipeline-numbers';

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

describe('stageMoney', () => {
  const card = (
    status: Parameters<typeof stageMoney>[0][number]['status'],
    askingPricePence: number | null,
    ourOfferPence: number | null
  ) => ({ status, askingPricePence, ourOfferPence });

  it('adds up what they hope for, and never our own estimate', () => {
    const talking = stageMoney([
      card('contacted', 30_000_000, 21_000_000),
      card('contacted', null, 18_000_000),
      card('contacted', 20_000_000, null),
    ]).find((s) => s.key === 'contacted');
    expect(talking).toMatchObject({
      sellers: 3,
      priced: 2,
      pence: 50_000_000,
    });
  });

  it('counts our own price once there is an offer', () => {
    const [agreed] = stageMoney([
      card('under_offer', 30_000_000, 21_000_000),
      card('withdrawn', 99_000_000, 99_000_000),
    ]).filter((s) => s.sellers > 0);
    expect(agreed).toMatchObject({ label: 'Agreed', pence: 21_000_000 });
  });

  it('keeps every stage, in the order of the board', () => {
    expect(stageMoney([]).map((s) => s.label)).toEqual([
      'New',
      'Talking',
      'Viewing',
      'Offer sent',
      'Agreed',
      'Exchanged',
    ]);
  });
});
