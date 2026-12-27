import { type Answers, NO_ANSWERS, type StepId } from '@/lib/seller-form';

/**
 * A half-filled form, kept in this tab so that a refresh, a phone that drops
 * the page to save memory, or a look at another page does not lose it.
 *
 * sessionStorage, so it goes when the tab is closed, and it is wiped the
 * moment the form is sent. It is on the seller's own device, for the thing
 * they asked for, and is read by nothing but the form: no consent is needed,
 * and the privacy notice says so (What we collect).
 * Never put how somebody found us in here: lib/lead-source.ts keeps that in
 * memory only, on purpose.
 */
export type Draft = {
  answers: Answers;
  step: StepId;
  /** The enquiry the first step saved, and the contact details it holds. */
  startedId: string | null;
  startedFor: string;
};

/** A form left longer than this on a shared computer is not brought back. */
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

const key = (source: string) => `kept-form:${source}`;

export const readDraft = (source: string): Draft | null => {
  try {
    const raw = window.sessionStorage.getItem(key(source));
    if (!raw) {
      return null;
    }
    const d = JSON.parse(raw) as Partial<Draft> & { at?: number };
    if (!(d.answers && d.step && d.at) || Date.now() - d.at > MAX_AGE_MS) {
      window.sessionStorage.removeItem(key(source));
      return null;
    }
    return {
      answers: { ...NO_ANSWERS, ...d.answers },
      step: d.step,
      startedId: d.startedId ?? null,
      startedFor: d.startedFor ?? '',
    };
  } catch {
    // Storage blocked, or something else's rubbish: start afresh.
    return null;
  }
};

export const saveDraft = (source: string, draft: Draft): void => {
  try {
    window.sessionStorage.setItem(
      key(source),
      JSON.stringify({ ...draft, at: Date.now() })
    );
  } catch {
    // Private mode or full: the form still works, it just cannot be kept.
  }
};

export const clearDraft = (source: string): void => {
  try {
    window.sessionStorage.removeItem(key(source));
  } catch {
    // Nothing was kept, so nothing to clear.
  }
};
