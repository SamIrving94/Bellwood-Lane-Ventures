/**
 * The steps a seller has not reached yet, in order, for the foot of their
 * own page. The home page shows a page like this one with its steps to come,
 * and a seller on day one has nothing else to read. No dates: we do not
 * control the searches or the other solicitor.
 */
const STEPS = [
  'We talk it through on the phone',
  'If it looks right for you and for us, we come and see the property',
  'Your offer, in writing, quickly after the visit',
  'You decide. We hold the offer for a week',
  'The solicitors do the legal work',
  'Contracts are exchanged, and the date is fixed',
  'You are paid, and it is done',
] as const;

/** How many of the steps are behind them once this has happened. */
const REACHED: Record<string, number> = {
  offer_sent: 3,
  offer_accepted: 4,
  solicitor_instructed: 4,
  searches_ordered: 4,
  survey_scheduled: 4,
  survey_completed: 4,
  enquiries_raised: 4,
  enquiries_resolved: 4,
  exchange_target_set: 4,
  exchanged: 6,
  completion_target_set: 6,
  completed: 7,
};

/** The sale is not going ahead, so nothing is to come. */
const ENDED = new Set(['offer_declined', 'offer_expired']);

/** `updates` newest first, as the page lists them. */
export function stillToCome(updates: readonly { kind: string }[]): string[] {
  const end = updates.findIndex((u) => ENDED.has(u.kind));
  const alive = end === -1 ? updates : updates.slice(0, end);
  const reached = Math.max(0, ...alive.map((u) => REACHED[u.kind] ?? 0));
  return end !== -1 && reached === 0 ? [] : STEPS.slice(reached);
}
