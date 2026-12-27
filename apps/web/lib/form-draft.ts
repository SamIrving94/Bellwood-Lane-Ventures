import type { BookingLink } from '@/components/book-call-link';
import { type Answers, NO_ANSWERS, type StepId } from '@/lib/seller-form';

/**
 * A half-filled form, kept in this tab so that a refresh, a phone that drops
 * the page to save memory, or a look at another page does not lose it. One
 * for the whole site: a seller who gave their number on the probate page is
 * not asked for it again on the home page.
 *
 * sessionStorage, so it goes when the tab is closed. Sending wipes what they
 * typed and leaves a first name and the link to their own page, so that a
 * refresh still says "we have your details". It is on the seller's own
 * device, for the thing they asked for, and is read by nothing but the form:
 * no consent is needed, and the privacy notice says so (What we collect).
 * Never put how somebody found us in here: lib/lead-source.ts keeps that in
 * memory only, on purpose.
 */
export type Draft = {
  answers: Answers;
  /** How far they got, by form. Pages ask different questions. */
  steps: Record<string, StepId>;
  /** The enquiry's id, made here before anything is sent. */
  id: string;
  /** The contact details already saved under it. '' = none yet. */
  savedFor: string;
  sent: SentNote | null;
};

export type SentNote = {
  name: string | null;
  booking: BookingLink | null;
  trackUrl: string | null;
};

const KEY = 'kept-form';

/** A form left longer than this on a shared computer is not brought back. */
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

/** A UUID. By hand where the browser is too old to have one ready. */
const newId = (): string => {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] % 16) + 64;
  b[8] = (b[8] % 64) + 128;
  const hex = Array.from(b, (n) => n.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
};

export const newDraft = (): Draft => ({
  answers: NO_ANSWERS,
  steps: {},
  id: newId(),
  savedFor: '',
  sent: null,
});

export const readDraft = (): Draft | null => {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) {
      return null;
    }
    const d = JSON.parse(raw) as Partial<Draft> & { at?: number };
    if (!(d.answers && d.id && d.at) || Date.now() - d.at > MAX_AGE_MS) {
      window.sessionStorage.removeItem(KEY);
      return null;
    }
    return {
      answers: { ...NO_ANSWERS, ...d.answers },
      steps: d.steps ?? {},
      id: d.id,
      savedFor: d.savedFor ?? '',
      sent: d.sent ?? null,
    };
  } catch {
    // Storage blocked, or something else's rubbish: start afresh.
    return null;
  }
};

export const saveDraft = (draft: Draft): void => {
  try {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ ...draft, at: Date.now() })
    );
  } catch {
    // Private mode or full: the form still works, it just cannot be kept.
  }
};
