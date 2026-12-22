import { describe, expect, it } from 'vitest';
import {
  type ThreadRowInput,
  previewLine,
  splitBody,
  tidyBody,
  toThreadItems,
} from './inbox-thread';

// The shape of a real Yahoo reply (made-up words and address).
const YAHOO =
  ' any news please  the postcode is ME1 1AA\r\n    On Thursday, 3 December 2026 at 11:28:12 GMT+0, <hello@wearekept.co.uk> wrote:  \r\n \r\n \r\n kept.\r\n \r\n Quote received\r\n';

const row = (over: Partial<ThreadRowInput> = {}): ThreadRowInput => ({
  id: 'm1',
  direction: 'inbound',
  subject: 'Re: Your cash offer is being prepared',
  textBody: YAHOO,
  sentBy: null,
  ...over,
});

describe('splitBody', () => {
  it('keeps the new words and puts the quoted email behind them', () => {
    const { text, full } = splitBody(YAHOO);
    expect(text).toBe('any news please the postcode is ME1 1AA');
    expect(full).toContain('Quote received');
  });

  it('has nothing to hide when nothing is quoted', () => {
    expect(splitBody('Tuesday works.')).toEqual({
      text: 'Tuesday works.',
      full: null,
    });
  });

  it('shows everything when the email is only a quote', () => {
    const { text, full } = splitBody('On Fri, 20 Nov 2026, Sam wrote:\n> Hi?');
    expect(text).toContain('> Hi?');
    expect(full).toBeNull();
  });
});

it('tidyBody drops stray spaces but keeps paragraphs', () => {
  expect(tidyBody(' one  two \n \n \n three')).toBe('one two\n\nthree');
});

it('previewLine is the new words on one line', () => {
  expect(previewLine(YAHOO)).toBe('any news please the postcode is ME1 1AA');
  expect(previewLine(null)).toBe('');
});

describe('toThreadItems', () => {
  it('folds our set emails, never a typed reply or a seller', () => {
    const items = toThreadItems([
      row({ direction: 'outbound', subject: 'Your cash offer' }),
      row({ subject: 'Re: Your cash offer' }),
      row({
        direction: 'outbound',
        subject: 'Re: Your cash offer',
        sentBy: 'user_1',
      }),
    ]);
    expect(items.map((i) => i.folded)).toEqual([true, false, false]);
  });

  it('prints a subject only when it changes', () => {
    const items = toThreadItems([
      row({ subject: 'Your cash offer' }),
      row({ subject: 'RE: Re: Your cash offer' }),
      row({ subject: 'Keys' }),
    ]);
    expect(items.map((i) => i.subject)).toEqual([
      'Your cash offer',
      null,
      'Keys',
    ]);
  });

  it('says when no wording was kept', () => {
    expect(toThreadItems([row({ textBody: null })])[0]?.text).toBeNull();
  });
});
