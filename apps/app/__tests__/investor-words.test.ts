import { describe, expect, it } from 'vitest';
import {
  type Pack,
  feeLine,
  feeTotals,
  homeKind,
  packLine,
  packState,
  seenWords,
} from '../lib/investor-words';

const NOW = new Date('2026-12-26T12:00:00Z');
const PACK: Pack = {
  status: 'live',
  closesAt: new Date('2027-01-08T12:00:00Z'),
  pricePence: 210_000_00,
  feePence: 10_000_00,
  sentCount: 4,
  viewCount: 12,
};

describe('what is out with investors', () => {
  it('says how a pack stands', () => {
    expect(packState(PACK, NOW)).toBe('Out until 8 Jan');
    // Its window has ended, though nobody has closed it.
    const over = { ...PACK, closesAt: new Date('2026-12-20T12:00:00Z') };
    expect(packState(over, NOW)).toBe('Closed');
    expect(packState({ ...PACK, status: 'draft' }, NOW)).toBe('Not sent yet');
    expect(packLine(PACK)).toBe(
      '£210,000, and £10,000 of it is ours. Sent to 4 people, opened 12 times'
    );
    expect(packLine({ ...PACK, sentCount: 1, viewCount: 0 })).toBe(
      '£210,000, and £10,000 of it is ours. Sent to 1 person, not opened yet'
    );
    expect(packLine({ ...PACK, sentCount: 0 })).toBe(
      '£210,000, and £10,000 of it is ours'
    );
  });

  it('says what a home is without its address', () => {
    expect(homeKind('terraced', 3)).toBe('3 bed terraced house');
    expect(homeKind('flat', null)).toBe('Flat');
    expect(homeKind('', null)).toBe('Home');
  });

  it('adds up the fees by how far along they are', () => {
    expect(
      feeTotals([
        { sourcingFeeStatus: 'paid', sourcingFeePence: 5_000_00 },
        { sourcingFeeStatus: 'agreed', sourcingFeePence: 3_000_00 },
        { sourcingFeeStatus: 'invoiced', sourcingFeePence: 2_000_00 },
        { sourcingFeeStatus: 'proposed', sourcingFeePence: null },
        { sourcingFeeStatus: 'none', sourcingFeePence: 9_999_00 },
      ])
    ).toEqual({ paid: 5_000_00, owed: 5_000_00, asked: 0 });
    expect(feeLine('none', 5_000_00)).toBeNull();
    expect(feeLine('invoiced', 5_000_00)).toBe('Our fee: £5,000, invoice sent');
    expect(feeLine('proposed', null)).toBe('Our fee: asked for');
  });

  it('says how often a link was opened', () => {
    expect(seenWords(0, null, NOW)).toBe('Not opened yet');
    expect(seenWords(2, new Date('2026-12-12T09:00:00Z'), NOW)).toBe(
      'Opened twice, last on 12 Dec'
    );
  });
});
