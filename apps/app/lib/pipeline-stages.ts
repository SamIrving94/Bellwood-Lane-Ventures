import type { DealStatus } from '@repo/database/generated/client';

/**
 * One pipeline (founder, 5 Dec 2026): the plain names and rules the board,
 * the card and Today share. The database keeps its old status values; only
 * what a person reads changes. Plain, short words on purpose: the founder
 * is dyslexic, and every stage reads at a glance.
 */

export type Stage = {
  key: DealStatus;
  label: string;
  /** One line under the column title: what this stage means. */
  hint: string;
};

export const STAGES: Stage[] = [
  { key: 'new_lead', label: 'New', hint: 'Not spoken yet' },
  { key: 'contacted', label: 'Talking', hint: 'In touch' },
  { key: 'valuation', label: 'Viewing', hint: 'Booked or done' },
  { key: 'offer_made', label: 'Offer sent', hint: 'Waiting on them' },
  { key: 'under_offer', label: 'Agreed', hint: 'Legal under way' },
  { key: 'exchanged', label: 'Exchanged', hint: 'Completion next' },
];

export const CLOSED_STAGES: { key: DealStatus; label: string }[] = [
  { key: 'completed', label: 'Completed' },
  { key: 'rejected', label: 'Lost' },
  { key: 'withdrawn', label: 'Withdrawn' },
];

export function stageLabel(status: DealStatus): string {
  return (
    STAGES.find((s) => s.key === status)?.label ??
    CLOSED_STAGES.find((s) => s.key === status)?.label ??
    status
  );
}

/** One tap when a card is lost. Spam and duplicates stay out of the numbers. */
export const LOST_REASONS = [
  'No reply',
  'Wants more money',
  'Went with an agent',
  'Sold elsewhere',
  'Not our area',
  'Not suitable',
  'Changed mind',
  'Spam or test',
  'Duplicate',
] as const;

export type CardFlag = {
  tone: 'red' | 'amber' | 'green';
  /** Two or three words, shown on the card. */
  text: string;
};

/**
 * The one flag a card shows, most urgent first.
 *
 * - New and not spoken to: a speed-to-lead timer. Green inside the first
 *   hour, amber up to 24 hours (the public promise), red after.
 * - Next step overdue: red. No next step at all: red.
 * - A next step booked in the future: no flag, however long the card has
 *   sat in its stage (Pipedrive's "rotting" flags those too; a booked call
 *   or viewing is not a stale card).
 */
export function cardFlag(input: {
  status: DealStatus;
  stageEnteredAt: Date;
  nextStepAt: Date | null;
  now?: Date;
}): CardFlag | null {
  const now = input.now ?? new Date();
  const ageMs = now.getTime() - new Date(input.stageEnteredAt).getTime();
  const nextAt = input.nextStepAt ? new Date(input.nextStepAt) : null;

  if (input.status === 'new_lead' && !nextAt) {
    const mins = Math.max(0, Math.round(ageMs / 60_000));
    const text =
      mins < 60 ? `${mins}m waiting` : `${Math.round(mins / 60)}h waiting`;
    if (mins < 60) {
      return { tone: 'green', text: `Call now · ${text}` };
    }
    if (mins < 24 * 60) {
      return { tone: 'amber', text: `Call · ${text}` };
    }
    return { tone: 'red', text: `Late · ${text}` };
  }

  if (nextAt && nextAt.getTime() < now.getTime()) {
    return { tone: 'red', text: 'Next step overdue' };
  }
  if (!nextAt) {
    return { tone: 'red', text: 'No next step' };
  }

  return null;
}

/** UK number to the international digits wa.me needs (447...). */
export function whatsappNumber(
  phone: string | null | undefined
): string | null {
  if (!phone) {
    return null;
  }
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('00')) {
    d = d.slice(2);
  }
  if (d.startsWith('0')) {
    d = `44${d.slice(1)}`;
  }
  return d.length >= 11 ? d : null;
}

/**
 * A first WhatsApp message, for the founder to read, change and send from
 * their own phone. It opens WhatsApp with this text in the box; nothing is
 * sent until they press Send (vendor messages are always a person's call).
 * About their enquiry only, no figures: an enquiry reply, not marketing.
 */
export function whatsappDraft(input: {
  sellerName: string | null;
  postcode: string | null;
}): string {
  const first = input.sellerName?.trim().split(/\s+/)[0];
  const place = input.postcode?.trim() ? ` in ${input.postcode.trim()}` : '';
  return [
    `Hi${first ? ` ${first}` : ''}, it's Kept here. Thanks for your enquiry about your home${place}.`,
    'When is a good time for a quick call? It takes about 10 minutes.',
  ].join(' ');
}

export function whatsappLink(input: {
  phone: string | null;
  sellerName: string | null;
  postcode: string | null;
}): string | null {
  const n = whatsappNumber(input.phone);
  if (!n) {
    return null;
  }
  return `https://wa.me/${n}?text=${encodeURIComponent(whatsappDraft(input))}`;
}
