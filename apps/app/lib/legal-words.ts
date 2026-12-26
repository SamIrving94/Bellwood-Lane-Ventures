import { LEGAL_STEP_BY_KEY } from '@repo/database/legal-steps';

/**
 * The legal steps in plain words. The names in @repo/database are kept for
 * the emails that chase our solicitor, who does say "enquiries raised".
 * Pure, and tested (__tests__/legal-words.test.ts).
 */

const WORDS: Record<string, string> = {
  instruct_solicitor: 'Tell our solicitor to start',
  aml_source_of_funds: 'Our ID and money checks are done',
  searches_ordered: 'Searches ordered',
  contract_pack_received: 'Contract pack in from their side',
  title_reviewed: 'Title and contract read',
  enquiries_raised: 'Questions sent to their side',
  searches_returned: 'Searches are back',
  enquiries_answered: 'Questions answered',
  report_on_title: 'Our solicitor’s report is in',
  exchange: 'Contracts exchanged',
  completion: 'Completed. The home is ours',
  sdlt_and_registration: 'Stamp duty paid, and the home put in our name',
};

export const legalWords = (stepKey: string): string =>
  WORDS[stepKey] ??
  LEGAL_STEP_BY_KEY[stepKey]?.label ??
  stepKey.replaceAll('_', ' ');

export type LegalStepRow = {
  id: string;
  stepKey: string;
  completed: boolean;
  completedAt: Date | null;
  notes: string | null;
  createdAt: Date;
};

export type LegalStepView = {
  id: string;
  title: string;
  done: boolean;
  doneAt: Date | null;
  notes: string | null;
  /** Whole days past its target. 0 while it is on time or done. */
  daysLate: number;
};

const DAY = 24 * 60 * 60 * 1000;

/**
 * The checklist in the order the work happens, with how late each step is.
 * The clock starts when the checklist did.
 */
export function legalSteps(rows: LegalStepRow[], now: Date): LegalStepView[] {
  const start = Math.min(...rows.map((r) => r.createdAt.getTime()));
  const days = Math.floor((now.getTime() - start) / DAY);
  const target = (key: string) => LEGAL_STEP_BY_KEY[key]?.targetDay ?? null;
  return [...rows]
    .sort(
      (a, b) =>
        (target(a.stepKey) ?? Number.MAX_SAFE_INTEGER) -
        (target(b.stepKey) ?? Number.MAX_SAFE_INTEGER)
    )
    .map((r) => {
      const due = target(r.stepKey);
      return {
        id: r.id,
        title: legalWords(r.stepKey),
        done: r.completed,
        doneAt: r.completedAt,
        notes: r.notes,
        daysLate:
          r.completed || due === null ? 0 : Math.max(0, Math.floor(days - due)),
      };
    });
}

/** How it stands, on the closed row: "3 of 12 done. Next: searches ordered". */
export function legalStatus(
  steps: LegalStepView[],
  agreed: boolean
): { status: string; look: boolean } {
  if (steps.length === 0) {
    return {
      status: agreed ? 'Not started' : 'Starts when the price is agreed',
      look: agreed,
    };
  }
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  if (!next) {
    return { status: 'All done', look: false };
  }
  const late = steps.filter((s) => s.daysLate > 0).length;
  return {
    status: late
      ? `${done} of ${steps.length} done. ${late} running late`
      : `${done} of ${steps.length} done. Next: ${next.title.charAt(0).toLowerCase()}${next.title.slice(1)}`,
    look: late > 0,
  };
}
