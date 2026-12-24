import { describe, expect, it } from 'vitest';
import { bareSubject, previewLine, splitBody, tidyBody } from './inbox-thread';

// The shape of a real Yahoo reply (made-up words and address).
const YAHOO =
  ' any news please  the postcode is ME1 1AA\r\n    On Thursday, 3 December 2026 at 11:28:12 GMT+0, <hello@wearekept.co.uk> wrote:  \r\n \r\n \r\n kept.\r\n \r\n Quote received\r\n';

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

it('bareSubject is the same for every reply to one email', () => {
  expect(bareSubject('RE: Re: Your cash offer ')).toBe('your cash offer');
  expect(bareSubject('Fwd: Keys')).toBe('keys');
  // "Re" at the start of a word is not a reply.
  expect(bareSubject('Repairs')).toBe('repairs');
});
