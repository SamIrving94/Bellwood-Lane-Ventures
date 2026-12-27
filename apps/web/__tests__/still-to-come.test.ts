import { stillToCome } from '@/lib/still-to-come';
import { describe, expect, it } from 'vitest';

const after = (...kinds: string[]) =>
  stillToCome(kinds.map((kind) => ({ kind })));

describe('what a seller still has ahead of them', () => {
  it('is everything on day one', () => {
    expect(after('quote_requested')).toHaveLength(7);
    expect(after()[0]).toMatch(/phone/);
  });
  it('goes by the furthest step, not the newest', () => {
    expect(after('note', 'offer_accepted', 'offer_sent')[0]).toMatch(/legal/);
  });
  it('is nothing once done, or once the offer has ended', () => {
    expect(after('completed', 'exchanged')).toEqual([]);
    expect(after('offer_expired', 'offer_sent')).toEqual([]);
  });
  it('picks up again when a new offer follows', () => {
    expect(after('offer_sent', 'offer_expired', 'offer_sent')[0]).toMatch(
      /You decide/
    );
  });
});
