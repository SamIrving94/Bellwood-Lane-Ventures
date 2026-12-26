import { describe, expect, it } from 'vitest';
import { calmAddress, firstLine, oneSpaced, together } from '../lib/words';

describe('words on a line', () => {
  it('keeps a number with the word it counts', () => {
    expect(together('4 days late, 883 sq ft')).toBe(
      '4\u00a0days late, 883\u00a0sq\u00a0ft'
    );
  });

  it.each([
    ['Call, Mon 28 Dec, 10am', 'Call, Mon_28_Dec, 10am'],
    ['Seen on Tuesday 5 January 2027.', 'Seen on Tuesday_5_January_2027.'],
    ['3 Orchard Close, ME7 2QT', '3_Orchard Close, ME7_2QT'],
    ['Flat 12b, 34A The Elms, SE20 9ZZ', 'Flat_12b, 34A_The Elms, SE20_9ZZ'],
    // Nothing here belongs together.
    ['May we call? Sat down with Jo', 'May we call? Sat down with Jo'],
    ['Asks £210,000. They want to talk', 'Asks £210,000. They want to talk'],
  ])('keeps a date, a house number and a postcode whole: %s', (from, to) => {
    expect(together(from)).toBe(to.replaceAll('_', '\u00a0'));
  });
});

describe('a name typed in a hurry', () => {
  it('loses its doubled and stray spaces', () => {
    expect(oneSpaced('  Jo  Bright-Okafor ')).toBe('Jo Bright-Okafor');
    expect(oneSpaced('   ')).toBe('');
  });
});

describe('an address in capitals', () => {
  it('is calmed, and its number and postcode are left alone', () => {
    const calmed: [string, string][] = [
      [
        'FLAT 1, THE OLD BAKERY, 2 ORCHARD ROAD, MAIDSTONE, ME14 9ZZ',
        'Flat 1, The Old Bakery, 2 Orchard Road, Maidstone, ME14 9ZZ',
      ],
      ['34A STOKE-ON-TRENT ROAD', '34A Stoke-on-Trent Road'],
      ['5 THE CRESCENT', '5 The Crescent'],
      ['FLAT 3A THE ELMS', 'Flat 3A The Elms'],
      ['NEWCASTLE UPON TYNE NE1 4ST', 'Newcastle upon Tyne NE1 4ST'],
      ["5 KING'S LANE", "5 King's Lane"],
      ["5 O'CONNOR STREET", "5 O'Connor Street"],
      ['14 Orchard Road, MAIDSTONE', '14 Orchard Road, Maidstone'],
      ['34A, NORTH GREEN, STAINDROP', '34A North Green, Staindrop'],
      ['12, 14 High Street', '12, 14 High Street'],
    ];
    for (const [from, to] of calmed) {
      expect(calmAddress(from)).toBe(to);
    }
  });

  it('is left alone when somebody wrote it with care', () => {
    for (const address of [
      '14 Orchard Road, Maidstone, ME14 9ZZ',
      'Flat 2, SW16 1AA',
      '14 orchard road',
      '',
    ]) {
      expect(calmAddress(address)).toBe(address);
    }
  });
});

describe('which home, in a few words', () => {
  it('is the first line of its address', () => {
    expect(firstLine('12 Mill Lane, Canterbury, CT1 2AB')).toBe('12 Mill Lane');
    expect(firstLine('Rose Cottage, High Street, Deal')).toBe('Rose Cottage');
    expect(firstLine('12 Mill Lane')).toBe('12 Mill Lane');
  });

  it('has the street too when the first line is only a number', () => {
    expect(firstLine('Flat 5, 22 Mill Lane, London')).toBe(
      'Flat 5, 22 Mill Lane'
    );
    expect(firstLine('12, 14 High Street')).toBe('12, 14 High Street');
    expect(firstLine('Flat 5')).toBe('Flat 5');
  });

  it('says something when there is no address', () => {
    expect(firstLine('')).toBe('This home');
    expect(firstLine(' , ')).toBe('This home');
  });
});
