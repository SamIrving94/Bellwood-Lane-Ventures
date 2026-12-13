/**
 * Plain words for a photo condition read (PhotoConditionRead), shared by
 * the Auctions page and the viewing report.
 *
 * The read is a model's second opinion from up to ten photos. It is shown,
 * never used: no rank, valuation or offer reads it.
 */

export type PhotoReadView = {
  condition: string;
  flags: string[];
  rationale: string | null;
  confidence: number | null;
  photosRead: number;
  photosFound: number;
};

const CONDITION_WORDS: Record<string, string> = {
  pristine: 'Like new',
  fair: 'Fair',
  tired: 'Tired',
  distressed: 'Poor',
  derelict: 'Derelict',
};

const FLAG_WORDS: Record<string, string> = {
  boarded_windows: 'boarded windows',
  broken_windows: 'broken windows',
  roof_damage: 'roof damage',
  damp_visible: 'damp',
  fire_damage: 'fire damage',
  no_kitchen: 'no kitchen',
  no_bathroom: 'no bathroom',
  overgrown_garden: 'overgrown garden',
  squatting_signs: 'signs of squatting',
  structural_concern: 'structural concern',
  recent_refurb: 'recently done up',
};

/** Below this the model itself says it is unsure (often exterior photos only). */
export const LOW_CONFIDENCE = 0.5;

export function photoConditionWord(condition: string): string {
  return CONDITION_WORDS[condition] ?? condition;
}

export function photoFlagWords(flags: readonly string[]): string[] {
  return flags.map((f) => FLAG_WORDS[f] ?? f.replace(/_/g, ' '));
}

/** "Photos: Tired · no kitchen, damp · 9 of 10 photos read · unsure" */
export function photoReadLine(read: PhotoReadView): string {
  const flags = photoFlagWords(read.flags);
  return [
    `Photos: ${photoConditionWord(read.condition)}`,
    flags.length > 0 ? flags.join(', ') : null,
    `${read.photosRead} of ${read.photosFound} photos read`,
    read.confidence !== null && read.confidence < LOW_CONFIDENCE
      ? 'unsure'
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Badge colours, worst first. */
export function photoConditionTone(
  condition: string
): 'red' | 'amber' | 'green' {
  if (condition === 'derelict' || condition === 'distressed') {
    return 'red';
  }
  if (condition === 'tired') {
    return 'amber';
  }
  return 'green';
}
