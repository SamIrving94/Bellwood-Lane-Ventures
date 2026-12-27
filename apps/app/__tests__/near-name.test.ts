import { describe, expect, it } from 'vitest';
import { howNear, wordsOf } from '../lib/near-name';

const near = (typed: string, text: string) =>
  howNear(wordsOf(typed), wordsOf(text));

describe('a name that is nearly right', () => {
  it.each([
    ['Stewart Pen', 'Stuart Penn'],
    ['Margret', 'Margaret Smith'],
    ['Bartholemew', 'Bartholomew Featherstonehaugh-Cholmondeley'],
    ['Featherstonhaugh', 'Bartholomew Featherstonehaugh-Cholmondeley'],
    ['Kathryn', 'Catherine Ade'],
    ['Stephen', 'Steven Moss'],
    ['obrien', "Niamh O'Brien"],
    ['Renee', 'Renée Dubois'],
    ['Hazle', 'Hazel Finch'],
    ['junipr cort', '19 Juniper Court, CR2 0AA'],
  ])('finds "%s" in "%s"', (typed, text) => {
    expect(near(typed, text)).not.toBeNull();
  });

  it('works while they are still typing', () => {
    expect(near('Margr', 'Margaret Smith')).not.toBeNull();
    expect(near('Stewa', 'Stuart Penn')).toBeNull();
    expect(near('Stewar', 'Stuart Penn')).not.toBeNull();
  });

  it.each([
    ['Stuart', 'Fiona Gale'],
    // Three letters with one wrong is another word.
    ['Pam', 'Sam Webb'],
    ['Hazel Brown', 'Hazel Finch'],
    // A number is right or it is wrong.
    ['14 Elm', '15 Elm Road'],
    ['', 'Fiona Gale'],
  ])('does not find "%s" in "%s"', (typed, text) => {
    expect(near(typed, text)).toBeNull();
  });

  it('knows which one is nearer', () => {
    const one = near('Margret', 'Margaret Smith') ?? 9;
    const other = near('Margret', 'Margot Reid') ?? 9;
    expect(one).toBeLessThan(other);
  });
});
