import { type BackOn, workdaysOn } from './days-off';
import { stepLine } from './pipeline-stages';

/**
 * A booked viewing is the seller's next step, the way a booked call is
 * (@repo/database/booked-call). Without this the card said "Nothing is
 * booked" over a viewing booked for tomorrow.
 *
 * Once it has been, the question is how it went, and our offer is promised
 * two working days from there. Pure, and tested.
 */

export type Step = { nextStepAt: Date | null; nextStepNote: string | null };

/** How the step starts, so a cancelled viewing takes only its own away. */
const VIEWING = 'Viewing';

const noteFor = (who: string | null) =>
  who ? `${VIEWING} with ${who}` : VIEWING;

/** A viewing, with somebody or alone. */
export const isViewing = (note: string | null | undefined): boolean =>
  Boolean(note?.startsWith(VIEWING));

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
      ? `. Then: ${stepLine(first, step.nextStepNote, now)}`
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
  isViewing(step.nextStepNote);

/** Long enough to look round and lock up. */
const VIEWING_TAKES = 45 * 60 * 1000;

/** When we saw the home, until somebody says how that went. */
export function viewedAt(step: Step, now: Date): Date | null {
  const at = step.nextStepAt;
  return at &&
    isViewing(step.nextStepNote) &&
    now.getTime() - at.getTime() >= VIEWING_TAKES
    ? at
    : null;
}

/** Working days from a viewing to our written offer: the website's promise. */
const OFFER_WITHIN = 2;
const TEN = 10;

export const offerDueBy = (viewed: Date, backOn: BackOn = null): Date =>
  workdaysOn(viewed, OFFER_WITHIN, TEN, backOn);
