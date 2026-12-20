/**
 * What to call `Deal.ourOfferPence` on screen.
 *
 * That column is filled by the valuation engine ("Generate offer", the
 * appraisal cron, a quote's stored figure) long before anyone has offered
 * the seller anything. Calling it "We offered" read as if the seller had
 * been told a price (Sam, 20 Dec 2026, on a Talking card). Until the card
 * reaches "Offer sent" or later, it is our internal estimate, and it says so.
 */

const OFFER_SENT_STAGES = new Set([
  'offer_made',
  'under_offer',
  'exchanged',
  'completed',
]);

/** True once the card is at "Offer sent" or a later stage. */
export function isOfferSent(status: string): boolean {
  return OFFER_SENT_STAGES.has(status);
}

/** Short label for the figure: a sent offer, or an internal estimate. */
export function offerFigureLabel(status: string): string {
  return isOfferSent(status) ? 'Our offer' : 'Offer estimate (not sent)';
}

/** One-line version, e.g. beside a panel heading. */
export function offerFigureLine(status: string, formatted: string): string {
  return isOfferSent(status)
    ? `We offered ${formatted}`
    : `Internal estimate ${formatted} (not sent)`;
}
