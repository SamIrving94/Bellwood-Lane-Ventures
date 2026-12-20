import { describe, expect, it } from 'vitest';
import {
  isOfferSent,
  offerFigureLabel,
  offerFigureLine,
} from '../lib/offer-label';

describe('offer label: an internal estimate is never "We offered"', () => {
  it('calls it an estimate before the card reaches Offer sent', () => {
    for (const status of ['new_lead', 'contacted', 'valuation']) {
      expect(isOfferSent(status)).toBe(false);
      expect(offerFigureLabel(status)).toBe('Offer estimate (not sent)');
      expect(offerFigureLine(status, '£150,000')).toBe(
        'Internal estimate £150,000 (not sent)'
      );
    }
  });

  it('calls it an estimate on a lost or paused card', () => {
    for (const status of ['rejected', 'withdrawn']) {
      expect(offerFigureLine(status, '£1')).not.toContain('We offered');
    }
  });

  it('says "We offered" once the offer has gone', () => {
    for (const status of [
      'offer_made',
      'under_offer',
      'exchanged',
      'completed',
    ]) {
      expect(isOfferSent(status)).toBe(true);
      expect(offerFigureLine(status, '£150,000')).toBe('We offered £150,000');
    }
  });
});
