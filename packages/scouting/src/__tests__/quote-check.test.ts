import { describe, expect, it } from 'vitest';
import { quoteAppearsIn } from '../quote-check';

const source =
  'Offered for sale on behalf of the executors with no onward chain. Cash buyers preferred. In need of full modernisation throughout.';

describe('quoteAppearsIn', () => {
  it('passes a quote copied word for word', () => {
    expect(quoteAppearsIn('on behalf of the executors', source)).toBe(true);
  });

  it('forgives case, spacing and wrapping punctuation', () => {
    expect(quoteAppearsIn('"On behalf  of the\nExecutors."', source)).toBe(
      true
    );
  });

  it('forgives curly quote marks and long dashes', () => {
    expect(
      quoteAppearsIn(
        'the owner’s estate – no chain',
        "Sold as part of the owner's estate - no chain."
      )
    ).toBe(true);
  });

  it('passes a quote shortened with an ellipsis when the parts are in order', () => {
    expect(
      quoteAppearsIn('on behalf of the executors ... Cash buyers', source)
    ).toBe(true);
    expect(
      quoteAppearsIn('on behalf of the executors… full modernisation', source)
    ).toBe(true);
  });

  it('fails an ellipsis quote whose parts are out of order', () => {
    expect(
      quoteAppearsIn('Cash buyers ... on behalf of the executors', source)
    ).toBe(false);
  });

  it('fails a paraphrase, even a fair one', () => {
    expect(quoteAppearsIn('sold by the executors', source)).toBe(false);
  });

  it('fails a quote the model made up', () => {
    expect(quoteAppearsIn('the late owner passed away in March', source)).toBe(
      false
    );
  });

  it('fails an empty or too-short quote: no evidence is not verified evidence', () => {
    expect(quoteAppearsIn('', source)).toBe(false);
    expect(quoteAppearsIn('   ', source)).toBe(false);
    expect(quoteAppearsIn('of', source)).toBe(false);
    expect(quoteAppearsIn(null, source)).toBe(false);
    expect(quoteAppearsIn('on behalf of the executors', null)).toBe(false);
  });
});
