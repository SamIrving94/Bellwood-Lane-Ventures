import { describe, expect, it } from 'vitest';
import {
  cardFlag,
  cardSourceLabel,
  whatsappDraft,
  whatsappLink,
  whatsappNumber,
} from '../lib/pipeline-stages';

const now = new Date('2026-12-05T12:00:00Z');
const ago = (mins: number) => new Date(now.getTime() - mins * 60_000);
const ahead = (mins: number) => new Date(now.getTime() + mins * 60_000);

describe('cardFlag', () => {
  it('times a new enquiry: green, amber, then red after 24 hours', () => {
    const f = (mins: number) =>
      cardFlag({
        status: 'new_lead',
        stageEnteredAt: ago(mins),
        nextStepAt: null,
        now,
      });
    expect(f(10)?.tone).toBe('green');
    expect(f(10)?.text).toContain('10m');
    expect(f(5 * 60)?.tone).toBe('amber');
    expect(f(30 * 60)?.tone).toBe('red');
  });

  it('flags an open card with no next step, or an overdue one', () => {
    expect(
      cardFlag({
        status: 'contacted',
        stageEnteredAt: ago(60),
        nextStepAt: null,
        now,
      })?.text
    ).toBe('No next step');
    expect(
      cardFlag({
        status: 'contacted',
        stageEnteredAt: ago(60),
        nextStepAt: ago(5),
        now,
      })?.text
    ).toBe('Next step overdue');
  });

  it('leaves a card with a booked next step alone, however old', () => {
    expect(
      cardFlag({
        status: 'offer_made',
        stageEnteredAt: ago(60 * 24 * 30),
        nextStepAt: ahead(60),
        now,
      })
    ).toBeNull();
  });

  it('a new card with a booked call is not on the timer', () => {
    expect(
      cardFlag({
        status: 'new_lead',
        stageEnteredAt: ago(30 * 60),
        nextStepAt: ahead(60),
        now,
      })
    ).toBeNull();
  });
});

describe('WhatsApp', () => {
  it('turns UK numbers into wa.me digits', () => {
    expect(whatsappNumber('07700 900123')).toBe('447700900123');
    expect(whatsappNumber('+44 7700 900123')).toBe('447700900123');
    expect(whatsappNumber('0044 7700 900123')).toBe('447700900123');
    expect(whatsappNumber('7700 900123')).toBe('447700900123');
    expect(whatsappNumber('123')).toBeNull();
  });

  it('drafts about the enquiry only, with no figure', () => {
    const text = whatsappDraft({
      sellerName: 'Jo Bloggs',
      postcode: 'ME14 1AA',
    });
    expect(text).toContain('Hi Jo');
    expect(text).toContain('ME14 1AA');
    expect(text).not.toMatch(/£|\d{3},\d{3}/);
  });

  it('builds no link without a usable number', () => {
    expect(
      whatsappLink({ phone: null, sellerName: 'Jo', postcode: null })
    ).toBeNull();
    expect(
      whatsappLink({ phone: '07700900123', sellerName: 'Jo', postcode: null })
    ).toMatch(/^https:\/\/wa\.me\/447700900123\?text=/);
  });
});

describe('cardSourceLabel', () => {
  it('names the form, and what brought a website visitor', () => {
    expect(
      cardSourceLabel({
        dealSource: 'intake_form',
        formSource: 'meta_instant_form',
      })
    ).toBe('Facebook form');
    expect(
      cardSourceLabel({
        dealSource: 'intake_form',
        formSource: 'public_web',
        channelLabel: 'Google Ads',
      })
    ).toBe('Website · Google Ads');
    expect(
      cardSourceLabel({
        dealSource: 'intake_form',
        formSource: 'public_web',
        channelLabel: 'Direct',
      })
    ).toBe('Website');
    expect(
      cardSourceLabel({ dealSource: 'referral', formSource: 'agent_portal' })
    ).toBe('Agent');
  });

  it('falls back to how the card was made', () => {
    expect(cardSourceLabel({ dealSource: 'scout_lead' })).toBe('Scout');
    expect(cardSourceLabel({ dealSource: 'manual' })).toBe('Added by hand');
  });
});
