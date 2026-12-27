import { describe, expect, it } from 'vitest';
import { textTrouble } from '../lib/text-trouble';

describe('why a text did not arrive', () => {
  it('is said in words a person can use', () => {
    expect(
      textTrouble(
        "Twilio 400 (21614): 'To' number is not a valid mobile number"
      )
    ).toBe('That number cannot get texts. It may be a landline.');
    expect(textTrouble('Twilio error 30003')).toBe(
      'Their phone is off, or has no signal.'
    );
  });

  it('never shows a machine talking to a machine', () => {
    for (const raw of [
      'fetch failed',
      'Twilio 500: no message',
      'The operation was aborted due to timeout',
    ]) {
      expect(textTrouble(raw)).toBe('The text service did not take it.');
    }
  });

  it('keeps our own words as they are', () => {
    expect(textTrouble('This seller asked for no more texts.')).toBe(
      'This seller asked for no more texts.'
    );
    expect(textTrouble(null)).toBeNull();
  });
});
