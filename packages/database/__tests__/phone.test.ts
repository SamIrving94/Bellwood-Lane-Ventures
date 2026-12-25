import { describe, expect, it } from 'vitest';
import { withFirstZero } from '../phone';

describe('withFirstZero', () => {
  it('puts back the 0 a seller left off their mobile', () => {
    expect(withFirstZero('7700900123')).toBe('07700900123');
    expect(withFirstZero('7700 900 123')).toBe('07700900123');
    expect(withFirstZero(' +7700-900123 ')).toBe('07700900123');
  });

  it('leaves every other number exactly as it was typed', () => {
    for (const typed of [
      '07700 900123',
      '+44 7700 900123',
      '447700900123',
      '0044 7700 900123',
      '01622 123456',
      // A landline without its 0 could also be a number from abroad.
      '1622 123456',
      // Russia and Kazakhstan: +7, then ten digits more.
      '+7 700 900 1234',
      '770090012',
      'n/a',
      '',
    ]) {
      expect(withFirstZero(typed)).toBe(typed);
    }
  });
});
