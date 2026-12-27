import { describe, expect, it } from 'vitest';
import { isOfferSent } from '../lib/offer-label';

describe('our own estimate is never called an offer', () => {
  it('is an estimate until the seller has been told a price', () => {
    for (const status of [
      'new_lead',
      'contacted',
      'valuation',
      'rejected',
      'withdrawn',
    ]) {
      expect(isOfferSent(status)).toBe(false);
    }
  });

  it('is an offer once it has gone', () => {
    for (const status of [
      'offer_made',
      'under_offer',
      'exchanged',
      'completed',
    ]) {
      expect(isOfferSent(status)).toBe(true);
    }
  });
});
