/**
 * The plain-words line for a photo condition read, as the Auctions page
 * and the viewing report show it.
 */
import { describe, expect, test } from 'vitest';
import { photoConditionTone, photoReadLine } from '../lib/photo-condition';

describe('photoReadLine', () => {
  test('says the condition, what it saw and how many photos', () => {
    expect(
      photoReadLine({
        condition: 'distressed',
        flags: ['no_kitchen', 'damp_visible'],
        rationale: null,
        confidence: 0.8,
        photosRead: 10,
        photosFound: 16,
      })
    ).toBe('Photos: Poor · no kitchen, damp · 10 of 16 photos read');
  });

  test('says when the model itself is unsure', () => {
    expect(
      photoReadLine({
        condition: 'fair',
        flags: [],
        rationale: null,
        confidence: 0.3,
        photosRead: 2,
        photosFound: 2,
      })
    ).toBe('Photos: Fair · 2 of 2 photos read · unsure');
  });

  test('worst conditions are red, tired is amber', () => {
    expect(photoConditionTone('derelict')).toBe('red');
    expect(photoConditionTone('distressed')).toBe('red');
    expect(photoConditionTone('tired')).toBe('amber');
    expect(photoConditionTone('pristine')).toBe('green');
  });
});
