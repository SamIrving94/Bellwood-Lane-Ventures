import { cardHistory } from '@/lib/card-history';
import { describe, expect, it } from 'vitest';

const names = {
  seller: 'Hazel',
  sellerEmail: null,
  staff: new Map([['u1', 'Ant']]),
};

const say = (
  action: string,
  detail: string | null,
  userId: string | null = 'u1'
) =>
  cardHistory(
    [{ id: '1', action, detail, userId, createdAt: new Date(0) }],
    names
  )[0];

describe('a card’s history in plain words', () => {
  it('says stages the way the board does, however they were stored', () => {
    expect(say('status_change', 'Moved from new lead to contacted').text).toBe(
      'Moved to Talking'
    );
    expect(
      say('status_change', 'Moved from offer made to under offer').text
    ).toBe('Moved to Agreed');
    expect(
      say('status_change', 'Moved from New to Talking (call answered)').text
    ).toBe('Moved to Talking');
    expect(say('status_change', 'Moved from exchanged to rejected').text).toBe(
      'Card closed'
    );
  });

  it('says where a card came from', () => {
    expect(
      say('deal_created', 'New enquiry (public_web) entered the pipeline.').text
    ).toBe('Got in touch: website form');
    expect(say('deal_created', 'Deal created from manual source').text).toBe(
      'Card made by hand'
    );
  });

  it('keeps the figure and drops the rest', () => {
    expect(
      say('avm_completed', 'Auto-valuation: risk 34/100, offer £190,000', null)
    ).toMatchObject({
      text: 'Kept worked out a figure: £190,000',
      who: 'Kept',
    });
    expect(say('contact', 'Offer sent: £215,000')).toMatchObject({
      text: 'Ant sent our offer: £215,000.',
    });
    expect(
      say('founder_override', 'Founder overrode AVM values: ourOfferPence=1')
        .text
    ).toBe('Put the figures right by hand');
  });

  it('names who did it once', () => {
    expect(say('contact', 'Called, no answer')).toMatchObject({
      text: 'Ant rang. No answer.',
      who: null,
    });
    expect(say('note', 'Keys are with Joan')).toMatchObject({
      text: 'Note: Keys are with Joan',
      who: 'Ant',
    });
    expect(say('next_step', 'Next step 5 Jan 2027, 10:00: Call')).toMatchObject(
      { text: 'Booked 5 Jan 2027, 10:00: Call', who: 'Ant' }
    );
  });

  it('still shows a line nobody has given words to, and skips an empty one', () => {
    expect(say('something_new', 'It happened').text).toBe('It happened');
    expect(say('synced', null)).toBeUndefined();
    expect(
      say('manual_courthouse_research_required', 'Go and look')
    ).toBeUndefined();
  });
});
