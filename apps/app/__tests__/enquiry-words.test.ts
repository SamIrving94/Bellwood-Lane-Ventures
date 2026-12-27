import { describe, expect, it } from 'vitest';
import { enquiryReason, howSure, listOf } from '../lib/enquiry-words';
import { stagesInWords } from '../lib/marketing-report';
import { hasWords } from '../lib/words';

/** The lines packages/instant-offer really writes. */
describe('why the app worked out that figure', () => {
  const said = (line: string) => enquiryReason(line).words;

  it('drops the trade words', () => {
    expect(
      said('12 comparable sales in M20 1AA (last 24 months) via hmlr_ppd')
    ).toBe('12 homes sold in M20 1AA in the last two years.');
    expect(said('AVM point estimate £305,000 (medium confidence)')).toBe(
      'It says the home is worth £305,000, with some doubt.'
    );
    expect(said('Base acquisition margin for chain break: 18%')).toBe(
      'We start by taking off 18%.'
    );
    expect(
      said('Offer below 60% of AVM — founder review required before commitment')
    ).toBe(
      'The offer is under 60% of what the home is worth. A person must check it.'
    );
  });

  it('says which way each thing moves the figure', () => {
    // In the engine a minus is money taken off, and an EPC minus is too.
    expect(said('Condition: -6.5%')).toBe('Condition: takes off 6.5%.');
    expect(said('Good demand here: +2%')).toBe('Good demand here: adds 2%.');
    expect(said('EPC rating F (-2.0%)')).toBe('Energy rating F: takes off 2%.');
    expect(said('EPC rating C (+0.0%)')).toBe('Energy rating C: no change.');
  });

  it('marks a warning, and keeps words it does not know', () => {
    expect(enquiryReason('⚠ Possible Japanese knotweed area')).toEqual({
      words: 'Possible Japanese knotweed area',
      warn: true,
    });
    expect(
      enquiryReason("⚠ Second check: median £300,000 against this home's EPC")
        .warn
    ).toBe(true);
  });
});

describe('small words', () => {
  it('lists people the way you would say them', () => {
    expect(listOf([])).toBe('');
    expect(listOf(['Jo'])).toBe('Jo');
    expect(listOf(['Jo', 'us'])).toBe('Jo and us');
    expect(listOf(['Jo', 'Hartley Homes', 'us'])).toBe(
      'Jo, Hartley Homes and us'
    );
  });

  it('says how sure the engine is', () => {
    expect([0.9, 0.6, 0.2].map(howSure)).toEqual([
      'Fairly sure',
      'Some doubt',
      'Not very sure',
    ]);
  });

  it('says a row of the report in words, leaving out the noughts', () => {
    expect(
      stagesInWords({
        new: 7,
        talking: 3,
        viewing: 0,
        offer: 0,
        agreed: 1,
        lost: 0,
        junk: 2,
      })
    ).toBe('7 new, 3 talking, 1 agreed, 2 spam / duplicate');
  });
});

describe('finding a row by a few letters', () => {
  it('finds every word, in any order, anywhere', () => {
    expect(hasWords('Hazel Moss 9 Mill Lane, CT1 9ZZ', 'mill HAZEL')).toBe(
      true
    );
    expect(hasWords('Hazel Moss 9 Mill Lane, CT1 9ZZ', 'mill jo')).toBe(false);
  });

  it('finds everybody when nothing is typed', () => {
    expect(hasWords('Hazel Moss', '')).toBe(true);
  });
});
