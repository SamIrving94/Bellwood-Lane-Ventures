import { CLOSED_STAGES, STAGES } from './pipeline-stages';
import { formName } from './seller-facts';
import { MOVE_DATE } from './seller-outcome';
import { type LogRow, type Names, logItem } from './seller-thread-items';

/**
 * A card's log, as a person would tell it. The rows were written by many
 * hands over a year, some of them with the database's own words in ("Moved
 * from new lead to under offer"). Other code reads those words, so they are
 * put right here, on the way to the screen, and never in the log itself.
 * Pure, and tested (__tests__/card-history.test.ts).
 */

export type HistoryLine = {
  id: string;
  at: Date;
  text: string;
  /** Who did it. Null when the words already say. */
  who: string | null;
};

const MOVED = /^Moved from (.+?) to (.+?)(?: \(.+\))?$/;
const MONEY = /£[\d,]+/;
const SOURCE = /\(([a-z_]+)\)/;
const AFTER_REASON = /Reason: (.+)$/;
const NEXT_STEP = /^Next step (?!cleared)/;

const STAGE_WORDS = new Map<string, string>(
  [...STAGES, ...CLOSED_STAGES].flatMap(({ key, label }) => [
    [key.replaceAll('_', ' '), label],
    [label.toLowerCase(), label],
  ])
);

/** "under offer" or "Talking", as the board says it. */
const stageWord = (stored: string): string =>
  STAGE_WORDS.get(stored.replaceAll('_', ' ').toLowerCase()) ?? stored;

const moved = (detail: string): string => {
  const to = MOVED.exec(detail)?.[2];
  if (!to) {
    return detail;
  }
  const stage = stageWord(to);
  return stage === 'Closed' ? 'Card closed' : `Moved to ${stage}`;
};

function made(detail: string): string {
  if (detail.startsWith('Converted from scout lead')) {
    return 'Came from Scout';
  }
  if (detail.startsWith('Deal created')) {
    return 'Card made by hand';
  }
  const source = SOURCE.exec(detail)?.[1];
  return source ? `Got in touch: ${formName(source).toLowerCase()}` : detail;
}

const withMoney = (words: string, detail: string): string => {
  const money = MONEY.exec(detail)?.[0];
  return money ? `${words}: ${money}` : words;
};

const booked = (detail: string): string =>
  detail === 'Next step cleared'
    ? 'Next step taken off'
    : detail.replace(NEXT_STEP, 'Booked ');

/** By what was logged. `null` is not worth a line. */
const WORDS: Record<string, (detail: string) => string | null> = {
  status_change: moved,
  auto_stage: (d) => d,
  deal_created: made,
  next_step: booked,
  [MOVE_DATE]: booked,
  enquiry_linked: () => 'Sent another enquiry',
  enquiry_completed: () => 'Finished the form on the website',
  sms_facts: (d) => d.replace('By text', 'Told us by text'),
  texts_filed: () => 'Their texts were put on this card',
  email_filed: (d) => (d ? `Email put on this card: ${d}` : null),
  email_removed: (d) => (d ? `Email taken off this card: ${d}` : null),
  quote_accepted: () => 'They said yes to our offer',
  avm_completed: (d) => withMoney('Kept worked out a figure', d),
  avm_backfilled: (d) => withMoney('Kept worked out a figure', d),
  offer_generated: (d) => withMoney('Worked out a figure', d),
  founder_override: () => 'Put the figures right by hand',
  viewing_assigned: (d) => d || 'Viewing booked',
  viewing_cancelled: () => 'Viewing cancelled',
  viewing_report_submitted: () => 'The viewing report came in',
  solicitor_updated: () => 'Changed the solicitor’s details',
  solicitor_chased: () => 'Chased the solicitor',
  released_for_resale: (d) => {
    const why = AFTER_REASON.exec(d)?.[1];
    return why ? `Passed to investors: ${why}` : 'Passed to investors';
  },
  unreleased_for_resale: () => 'Taken back from investors',
  sourcing_fee_updated: (d) => withMoney('Changed the investor’s fee', d),
  economics_updated: () => 'Changed what we paid and sold for',
  works_started: () => 'Started the building work',
  works_completed: () => 'Finished the building work',
  scout_linked: () => 'Joined to a home the scout found',
  manual_courthouse_research_required: () => null,
};

/** Every line that means something, newest first. */
export function cardHistory(rows: LogRow[], names: Names): HistoryLine[] {
  return rows
    .flatMap((row): HistoryLine[] => {
      const base = { id: row.id, at: row.createdAt };
      const said = logItem(row, names);
      if (said?.kind === 'event') {
        return [
          said.icon === 'note'
            ? { ...base, text: `Note: ${said.text}`, who: said.who }
            : { ...base, text: said.text, who: null },
        ];
      }
      if (said) {
        return [{ ...base, text: 'Wrote on their tracking page', who: null }];
      }
      const detail = row.detail?.trim() ?? '';
      const words = WORDS[row.action];
      const text = words ? words(detail) : detail;
      return text
        ? [
            {
              ...base,
              text,
              who: (row.userId && names.staff.get(row.userId)) || 'Kept',
            },
          ]
        : [];
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime());
}
