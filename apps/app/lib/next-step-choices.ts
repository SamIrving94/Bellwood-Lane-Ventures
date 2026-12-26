import { type BackOn, isDayOff, workdayFrom } from './days-off';
import { isAnyTime } from './pipeline-stages';
import {
  TODAY,
  shortDay,
  ukAt,
  ukClock,
  ukDate,
  ukDateTime,
  ukDay,
  ukFuture,
  ukHour,
  ukWeekday,
} from './uk-time';

/**
 * The buttons under "When do you talk next?". Real dates, worked out from
 * now, so one tap books it and nobody has to read a calendar. They miss the
 * days nobody is at work, and the times somebody else already has.
 */

export type StepChoice = { label: string; when: string; at: Date };

/** What the choices have to fit round. */
export type Diary = {
  /** Every time already promised to a seller, as ISO text. */
  taken: string[];
  backOn: BackOn;
};

export const EMPTY_DIARY: Diary = { taken: [], backOn: null };

const HALF_HOUR = 30 * 60 * 1000;
const OPENS = 10;
const LATER = 16;
/** The last call of the day starts at half past five. */
const DAY_ENDS = 18;

const TWO_DAYS = 2;
const WEEK = 7;
const MONTH = 30;

/** The first half hour from then with nobody in it. A full day: the start. */
function freeFrom(start: Date, taken: number[]): Date {
  const slots = (DAY_ENDS - ukHour(start)) * 2;
  for (let i = 0; i < slots; i++) {
    const at = start.getTime() + i * HALF_HOUR;
    if (!taken.some((t) => Math.abs(t - at) < HALF_HOUR)) {
      return new Date(at);
    }
  }
  return start;
}

export function nextStepChoices(
  now: Date = new Date(),
  { taken, backOn }: Diary = EMPTY_DIARY,
  /** What it is for. Some things need a day and no clock (OWN_STEPS). */
  note: string | null = null
): StepChoice[] {
  const anyTime = isAnyTime(note);
  const busy = anyTime ? [] : taken.map((t) => new Date(t).getTime());
  const out: StepChoice[] = [];
  const days = new Set<string>();
  const offer = (label: string, from: Date, clock = ukFuture, day = ukDate) => {
    const at = freeFrom(from, busy);
    // Away until Monday week: "In a week" would be the same day again.
    if (!days.has(ukDay(at))) {
      days.add(ukDay(at));
      out.push({ label, at, when: (anyTime ? day : clock)(at, now) });
    }
  };

  // Four o'clock is only "later" while there is time to do something first.
  if (ukHour(now) < LATER - 1) {
    offer(anyTime ? TODAY : 'Later today', ukAt(now, 0, LATER), ukClock);
  }
  // Theirs to pick, even on a Sunday. Then it says that it is one.
  offer('Tomorrow', ukAt(now, 1, OPENS), (at) =>
    isDayOff(at, backOn) ? `${ukWeekday(at)}, ${ukClock(at)}` : ukClock(at)
  );
  const next = workdayFrom(now, TWO_DAYS, OPENS, backOn);
  if (ukDay(next) === backOn) {
    offer('When we are back', next);
  } else {
    offer(ukWeekday(next), next, ukDateTime, shortDay);
  }
  offer('In a week', workdayFrom(now, WEEK, OPENS, backOn));
  offer('In a month', workdayFrom(now, MONTH, OPENS, backOn));
  return out;
}
