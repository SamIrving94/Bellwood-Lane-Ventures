import type { DealStatus } from '@repo/database/generated/client';
import { greetingName } from '@repo/database/person-name';
import { withFirstZero } from '@repo/database/phone';
import { type BackOn, workdayFrom } from './days-off';
import { tidyPostcode } from './postcode';
import { howLong, howManyDays, ukDay, ukFuture, ukFutureDay } from './uk-time';

/**
 * One pipeline (founder, 5 Dec 2026): the plain names and rules the board,
 * the card and Home share. The database keeps its old status values; only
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
  { key: 'rejected', label: 'Closed' },
  { key: 'withdrawn', label: 'Closed' },
];

export function stageLabel(status: DealStatus): string {
  return (
    STAGES.find((s) => s.key === status)?.label ??
    CLOSED_STAGES.find((s) => s.key === status)?.label ??
    status
  );
}

/**
 * What to ask when a card is moved by hand and nothing is booked on it. A
 * move used to leave "No next step", so the seller stayed on the list
 * (founder, 24 Dec 2026). New is not here: a new seller has no date yet.
 */
export type StageAsk = {
  title: string;
  /** What the step says when they write nothing of their own. */
  note: string;
  /** A sum of money that is known at the same moment, and what to call it. */
  money?: string;
};

export const STAGE_ASKS: Partial<Record<DealStatus, StageAsk>> = {
  contacted: { title: 'When do you talk next?', note: 'Call' },
  valuation: { title: 'When is the viewing?', note: 'Viewing' },
  offer_made: {
    title: 'When do you ask about the offer?',
    note: 'Offer: ask how they feel',
    money: 'What did we offer?',
  },
  under_offer: {
    title: 'When do you check on the legal work?',
    note: 'Check on the legal work',
  },
  exchanged: { title: 'When is completion?', note: 'Completion day' },
};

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

/** UK number to the international digits wa.me needs (447...). */
export function whatsappNumber(
  phone: string | null | undefined
): string | null {
  if (!phone) {
    return null;
  }
  let d = withFirstZero(phone).replace(/\D/g, '');
  if (d.startsWith('00')) {
    d = d.slice(2);
  }
  if (d.startsWith('0')) {
    d = `44${d.slice(1)}`;
  }
  return d.length >= 11 ? d : null;
}

/**
 * The WhatsApp button's message, as the founders wrote it in Settings →
 * Messages (Setting `pipeline.whatsappMessage`). {name} becomes the seller's
 * first name and {postcode} their postcode. Null means the default below.
 */
export const WHATSAPP_MESSAGE_KEY = 'pipeline.whatsappMessage';

export const DEFAULT_WHATSAPP_MESSAGE =
  "Hi {name}, it's Kept here. Thanks for your enquiry about your home in {postcode}. When is a good time for a quick call? It takes about 10 minutes.";

/** Longest message Settings accepts: a WhatsApp opener, not a letter. */
export const WHATSAPP_MESSAGE_MAX = 600;

/**
 * Fill a message template for one seller. A missing name or postcode is
 * taken out cleanly ("Hi Jo," or "Hi,", "your home in ME14 1AA" or "your
 * home"), never left as a gap or a placeholder. However they typed them,
 * both read as a person would write them.
 */
const NAME_GAP = / ?\{name\}/g;
const POSTCODE_PHRASE = / (in|near|at) \{postcode\}/g;
const POSTCODE_GAP = / ?\{postcode\}/g;
const NAME = /\{name\}/g;
const POSTCODE = /\{postcode\}/g;
const SPACE_BEFORE_PUNCT = /[ \t]+([,.!?])/g;
const DOUBLE_SPACE = /[ \t]{2,}/g;

export function fillMessage(
  template: string,
  input: { sellerName: string | null; postcode: string | null }
): string {
  const first = greetingName(input.sellerName) ?? '';
  const typed = input.postcode?.trim() ?? '';
  const postcode = tidyPostcode(typed) ?? typed;
  let text = template;
  if (!first) {
    text = text.replace(NAME_GAP, '');
  }
  if (!postcode) {
    text = text.replace(POSTCODE_PHRASE, '').replace(POSTCODE_GAP, '');
  }
  return text
    .replace(NAME, first)
    .replace(POSTCODE, postcode)
    .replace(SPACE_BEFORE_PUNCT, '$1')
    .replace(DOUBLE_SPACE, ' ')
    .trim();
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
  /** The founders' own wording from Settings; the default when empty. */
  template?: string | null;
}): string {
  return fillMessage(input.template?.trim() || DEFAULT_WHATSAPP_MESSAGE, input);
}

export function whatsappLink(input: {
  phone: string | null;
  sellerName: string | null;
  postcode: string | null;
  template?: string | null;
}): string | null {
  const n = whatsappNumber(input.phone);
  if (!n) {
    return null;
  }
  return `https://wa.me/${n}?text=${encodeURIComponent(whatsappDraft(input))}`;
}

/**
 * Chase steps (founders, 20 Dec 2026, from Ant's old CRM): a New seller we
 * cannot reach gets three tries, then is closed as "No reply". A try is a
 * call with no answer, a WhatsApp or an email opened, or a text we sent,
 * counted once per day (a call and a WhatsApp the same morning are one
 * try). Speaking to them moves the card to Talking, where chasing stops.
 */
export const CHASE_LIMIT = 3;

/** Days to the next try after try 1 and try 2. */
export const CHASE_GAP_DAYS = [1, 3] as const;

/** How the log line about an offer starts. Its figure comes after. */
export const OFFER_SENT = 'Offer sent';

const TRY_DETAILS = new Set([
  'Called, no answer',
  'Opened WhatsApp',
  'Opened email',
  'Text sent',
  'Email sent',
]);

export function isChaseTry(a: { action: string; detail: string | null }) {
  return (
    a.action === 'contact' && a.detail !== null && TRY_DETAILS.has(a.detail)
  );
}

/** How many tries a card has had since it entered its stage. */
export function chaseTries(
  activities: { action: string; detail: string | null; createdAt: Date }[],
  since: Date
): number {
  const days = new Set<string>();
  for (const a of activities) {
    if (new Date(a.createdAt) >= new Date(since) && isChaseTry(a)) {
      days.add(ukDay(new Date(a.createdAt)));
    }
  }
  return days.size;
}

/** The step a card gets after the last try: a person decides, not the app. */
export const CHASE_DONE_NOTE = 'No reply after 3 tries: close it?';

/**
 * The steps the app books by itself. Nobody agreed a time, so each is for
 * some time that day: it shows a day and no clock, and it is not late until
 * the day is over. These words are stored on cards, so do not reword them.
 */
export const OWN_STEPS = {
  secondTry: '2nd try',
  thirdTry: '3rd try',
  oneMore: 'One more try',
  again: 'Try again',
  replied: 'Did they reply?',
  followUp: 'Follow up after your call',
  checkOn: 'Check how they are getting on',
  stillSelling: 'Check in: still thinking of selling?',
  sendOffer: 'Send the offer',
  askOffer: 'Ask how they feel about the offer',
} as const;

const ANY_TIME = new Set<string>([
  ...Object.values(OWN_STEPS),
  CHASE_DONE_NOTE,
]);

/** Some time that day will do: nobody is sitting by the phone. */
export const isAnyTime = (stepNote: string | null | undefined): boolean =>
  stepNote ? ANY_TIME.has(stepNote) : false;

/** How late a step is. In whole days, when no time was agreed. */
export const howLate = (
  at: Date,
  stepNote: string | null,
  now: Date = new Date()
): string => (isAnyTime(stepNote) ? howManyDays : howLong)(at, now);

/** When a step is: "tomorrow, 10am", or "tomorrow" when no time was agreed. */
export const stepWhen = (
  at: Date,
  stepNote: string | null,
  now: Date = new Date()
): string => (isAnyTime(stepNote) ? ukFutureDay : ukFuture)(at, now);

const ENDS_ITSELF = /[.!?…”]$/;

export const asSentence = (note: string): string =>
  ENDS_ITSELF.test(note) ? note : `${note}.`;

/**
 * A step and its day in one line: "Call, tomorrow, 10am", "Did they reply?
 * Tomorrow", "Send the offer by Tue 5 Jan".
 */
export function stepLine(
  at: Date,
  note: string,
  now: Date = new Date()
): string {
  const when = stepWhen(at, note, now);
  if (note === OWN_STEPS.sendOffer) {
    return `${note} ${when === 'today' ? '' : 'by '}${when}`;
  }
  return ENDS_ITSELF.test(note)
    ? `${note} ${when.charAt(0).toUpperCase()}${when.slice(1)}`
    : `${note}, ${when}`;
}

/**
 * What comes after a try: the next try with its day, never one we have off,
 * or, after the third, a prompt to close the card.
 */
export function nextChaseStep(
  tries: number,
  now: Date = new Date(),
  backOn: BackOn = null
): { at: Date; note: string } {
  if (tries >= CHASE_LIMIT) {
    return { at: now, note: CHASE_DONE_NOTE };
  }
  const gap = CHASE_GAP_DAYS[Math.max(0, tries - 1)] ?? 1;
  return {
    at: workdayFrom(now, gap, 10, backOn),
    note: tries + 1 === 2 ? OWN_STEPS.secondTry : OWN_STEPS.thirdTry,
  };
}

/**
 * Where a card came from, in two or three words, for the board. The form an
 * enquiry came through wins (a Facebook instant form is always "Facebook
 * form"); a website enquiry adds what brought them, when we know it
 * (Google Ads, search, an AI assistant). Cards with no enquiry fall back to
 * how the card was made.
 */
const FORM_LABELS: Record<string, string> = {
  meta_instant_form: 'Facebook form',
  public_web: 'Website',
  agent_portal: 'Agent',
  agent_quick_form: 'Agent',
  plugin_agent: 'AI assistant',
  plugin_investor: 'AI assistant',
  api: 'API',
};

const DEAL_SOURCE_LABELS: Record<string, string> = {
  intake_form: 'Enquiry',
  scout_lead: 'Scout',
  manual: 'Added by hand',
  referral: 'Referral',
  auction: 'Auction',
  middleman: 'Middleman',
};

export function cardSourceLabel(input: {
  dealSource: string;
  formSource?: string | null;
  channelLabel?: string | null;
}): string {
  const { dealSource, formSource, channelLabel } = input;
  if (formSource) {
    const form =
      FORM_LABELS[formSource] ?? formSource.replace(/_/g, ' ').trim();
    const addChannel =
      formSource === 'public_web' &&
      channelLabel &&
      channelLabel !== 'Direct' &&
      channelLabel !== 'Not known';
    return addChannel ? `${form} · ${channelLabel}` : form;
  }
  return DEAL_SOURCE_LABELS[dealSource] ?? dealSource.replace(/_/g, ' ');
}

/**
 * "Not now" sellers (Nurture): not ready yet (probate not granted, moving
 * next year). The card leaves the board with a check-in date and comes back
 * on Home on that date. Stored as status Withdrawn with this
 * reason in DealPlan, and the check-in as its next step, so it needs no
 * schema change; "Closed" leaves these out.
 */
export const NOT_NOW = 'Not now';

export const NOT_NOW_CHOICES = [
  { label: '1 month', months: 1 },
  { label: '3 months', months: 3 },
  { label: '6 months', months: 6 },
] as const;

/** The model's one-line read of a card (display-only), as a DealActivity. */
export const CARD_SUMMARY_ACTION = 'ai_summary';
