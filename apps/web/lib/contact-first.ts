import { leadSource } from '@/lib/lead-source';
import type { SituationValue } from '@/lib/situations';

/**
 * Contact details first, on every seller form (founder, 13 and 15 Dec 2026:
 * an email alone is a dead lead, so ask name, phone and email before the
 * property, and keep them even if the seller stops part-way).
 *
 * `saveContactFirst` posts them to /api/quote/start the moment the seller
 * presses Continue. It returns the saved enquiry's id, which the form sends
 * back with the finished enquiry (`startedQuoteId`) so /api/quote fills in
 * that same row instead of making a second one. A failed save returns null
 * and never stops the seller: the form moves on at once, tries again at the
 * next step, and the last screen saves everything anyway.
 */

export const saveContactFirst = async (input: {
  name: string;
  email: string;
  phone: string;
  /** The page's situation, or 'other' when the form asks it later. */
  situation: SituationValue;
  triggerLabel?: string;
  source: string;
}): Promise<string | null> => {
  try {
    const res = await fetch('/api/quote/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Still goes if the seller closes the page the moment they press it.
      keepalive: true,
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        contactName: input.name,
        contactEmail: input.email,
        contactPhone: input.phone,
        situation: input.situation,
        triggerLabel: input.triggerLabel,
        submissionSource: input.source,
        leadSource: leadSource(),
      }),
    });
    if (!res.ok) {
      return null;
    }
    const json = (await res.json().catch(() => null)) as {
      quoteId?: unknown;
    } | null;
    return typeof json?.quoteId === 'string' ? json.quoteId : null;
  } catch {
    return null;
  }
};
