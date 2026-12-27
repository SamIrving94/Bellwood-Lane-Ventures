import { leadSource } from '@/lib/lead-source';
import type { SituationValue } from '@/lib/situations';

/**
 * Contact details first, on every seller form (founder, 13 and 15 Dec 2026:
 * an email alone is a dead lead, so ask name, phone and email before the
 * property, and keep them even if the seller stops part-way).
 *
 * `saveContactFirst` posts them to /api/quote/start the moment the seller
 * presses Continue, under the id the form chose for this enquiry. The
 * finished form carries the same id (`startedQuoteId`), so /api/quote fills
 * in that row instead of making a second one, even when our reply to this
 * never arrived. True when saved. A failed save never stops the seller: the
 * form moves on at once, tries once more at the next step, and the last
 * screen saves everything anyway.
 */

export const saveContactFirst = async (input: {
  id: string;
  name: string;
  email: string;
  phone: string;
  /** The page's situation, or 'other' when the form asks it later. */
  situation: SituationValue;
  triggerLabel?: string;
  source: string;
}): Promise<boolean> => {
  try {
    const res = await fetch('/api/quote/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Still goes if the seller closes the page the moment they press it.
      keepalive: true,
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        startedQuoteId: input.id,
        contactName: input.name,
        contactEmail: input.email,
        contactPhone: input.phone,
        situation: input.situation,
        triggerLabel: input.triggerLabel,
        submissionSource: input.source,
        leadSource: leadSource(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
};
