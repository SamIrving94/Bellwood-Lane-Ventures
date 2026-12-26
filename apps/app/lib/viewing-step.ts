import { ukFuture } from './uk-time';

/**
 * A booked viewing is the seller's next step, the way a booked call is
 * (@repo/database/booked-call). Without this the card said "Nothing is
 * booked" over a viewing booked for tomorrow. Pure, and tested.
 */

export type Step = { nextStepAt: Date | null; nextStepNote: string | null };

/** How the step starts, so a cancelled viewing takes only its own away. */
const VIEWING = 'Viewing';

const noteFor = (who: string | null) =>
  who ? `${VIEWING} with ${who}` : VIEWING;

/**
 * The step after a viewing is booked. Null leaves the card as it is: there
 * is something to do before the viewing, and that comes first.
 */
export function stepForViewing(
  now: Date,
  viewing: { at: Date; who: string | null },
  step: Step | null
): Step | null {
  const first = step?.nextStepAt ?? null;
  if (viewing.at <= now || (first && first > now && first < viewing.at)) {
    return null;
  }
  const after =
    first && first > viewing.at && step?.nextStepNote
      ? `. Then: ${step.nextStepNote}, ${ukFuture(first, now)}`
      : '';
  return {
    nextStepAt: viewing.at,
    nextStepNote: `${noteFor(viewing.who)}${after}`,
  };
}

/** Whether the card's step is this viewing, so it goes when that does. */
export const isStepFor = (at: Date | null, step: Step | null): boolean =>
  at !== null &&
  step?.nextStepAt?.getTime() === at.getTime() &&
  Boolean(step.nextStepNote?.startsWith(VIEWING));
