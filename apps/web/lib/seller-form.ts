/**
 * The rules of the enquiry form, apart from how it looks, so they can be
 * tested without a browser (__tests__/seller-form.test.ts).
 */

export const PROPERTY_TYPES = [
  { label: 'Terraced', value: 'terraced_house' },
  { label: 'Semi-detached', value: 'semi_detached' },
  { label: 'Detached', value: 'detached' },
  { label: 'Flat', value: 'flat' },
  { label: 'Other', value: 'other' },
] as const;

export const BEDROOMS = [
  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3', value: '3' },
  { label: '4', value: '4' },
  { label: '5+', value: '5' },
] as const;

/** Condition on the same 1–10 scale the AVM has always consumed. */
export const CONDITIONS = [
  { label: 'Excellent', value: '9' },
  { label: 'Good', value: '7' },
  { label: 'Liveable but dated', value: '5' },
  { label: 'Needs work', value: '4' },
  { label: 'Needs full renovation', value: '2' },
] as const;

/** Days. 0 = no date in mind; it is sent as "not given". */
export const TIMELINES = [
  { label: 'As soon as possible', value: '14' },
  { label: 'One to two months', value: '45' },
  { label: 'Three months or more', value: '90' },
  { label: 'No fixed timeline', value: '0' },
] as const;

/**
 * The homepage's last question. The label is what we keep in the notes; two
 * labels share the value `other`, so the label is what identifies a choice.
 * Founder direction, 5 and 9 Sep 2026: "problem or needs work" is a real
 * intake value.
 */
export const REASONS = [
  { label: 'Probate', value: 'probate' },
  { label: 'My buyer pulled out', value: 'chain_break' },
  { label: 'Relocating', value: 'relocation' },
  { label: 'Separation', value: 'other' },
  { label: 'It has a problem or needs work', value: 'problem_property' },
  { label: 'Something else', value: 'other' },
] as const;

export type Answers = {
  name: string;
  phone: string;
  email: string;
  line1: string;
  postcode: string;
  propertyType: string;
  bedrooms: string;
  condition: string;
  timeline: string;
  reason: string;
  /** A page's own questions, by question. */
  extra: Record<string, string>;
};

export const NO_ANSWERS: Answers = {
  name: '',
  phone: '',
  email: '',
  line1: '',
  postcode: '',
  propertyType: '',
  bedrooms: '',
  condition: '',
  timeline: '',
  reason: '',
  extra: {},
};

export type StepId =
  | 'contact'
  | 'address'
  | 'property'
  | 'condition'
  | 'reason'
  | 'extra';

/** Contact first, always (founder, 15 Dec 2026: an email alone is a dead lead). */
export const stepsFor = (asksReason: boolean, extras: number): StepId[] => [
  'contact',
  'address',
  'property',
  'condition',
  ...(asksReason ? (['reason'] as const) : []),
  ...(extras > 0 ? (['extra'] as const) : []),
];

const POSTCODE_RE = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/;
const POSTCODE_AT_END_RE = /[\s,]*\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\s*$/i;

/** "me7 2qt" → { full: "ME7 2QT", outward: "ME7" }. Null if it is not whole. */
export const readPostcode = (
  typed: string
): { full: string; outward: string } | null => {
  const m = typed
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .match(POSTCODE_RE);
  return m ? { full: `${m[1]} ${m[2]}`, outward: m[1] } : null;
};

/**
 * People type the whole address in the first box. If its end is a postcode
 * and the postcode box is empty, move it across.
 */
export const splitPostcode = (
  line1: string,
  postcode: string
): { line1: string; postcode: string } => {
  const m = postcode.trim() ? null : line1.match(POSTCODE_AT_END_RE);
  return m
    ? {
        line1: line1.slice(0, m.index).trim(),
        postcode: `${m[1]} ${m[2]}`.toUpperCase(),
      }
    : { line1: line1.trim(), postcode: postcode.trim() };
};

/**
 * The same test the server runs (zod's email rule). The form used to be
 * looser, so "sam@home..com" passed here, was refused there, and a seller
 * could press Send for ever and only be told to try again.
 */
const EMAIL_RE =
  /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9-]*\.)+[A-Z]{2,}$/i;

export const isEmail = (typed: string) => EMAIL_RE.test(typed.trim());

/** Slips seen in the big free mailboxes, and what was meant. */
const EMAIL_SLIPS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.co.uk': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'hotmail.co': 'hotmail.com',
  'hotmial.co.uk': 'hotmail.co.uk',
  'outlok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yaho.co.uk': 'yahoo.co.uk',
  'icloud.con': 'icloud.com',
  'iclod.com': 'icloud.com',
  'btinternet.con': 'btinternet.com',
  'btinernet.com': 'btinternet.com',
};

/**
 * The address they probably meant, or null. The written offer goes to this
 * address, so a slip in it is an offer nobody reads. Asked, never changed
 * for them: some of these could be real.
 */
export const likelyEmail = (typed: string): string | null => {
  const [who, domain] = typed.trim().split('@');
  const meant = domain && EMAIL_SLIPS[domain.toLowerCase()];
  return meant ? `${who}@${meant}` : null;
};

const HAS_A_WORD_RE = /\p{L}{2,}/u;

const digits = (p: string) => p.replace(/\D/g, '');

export type Problems = Partial<Record<string, string>>;

/**
 * What stops this step, by field, in words that say what to do. Empty when
 * it can go on. Every question is one a seller must answer.
 */
export const problemsIn = (
  step: StepId,
  a: Answers,
  extras: readonly { q: string }[] = []
): Problems => {
  const p: Problems = {};
  if (step === 'contact') {
    if (!a.name.trim()) {
      p.name = 'Tell us your name, so we know who to ask for.';
    }
    const n = digits(a.phone).length;
    if (n === 0) {
      p.phone = 'We need a phone number, so we can call you back.';
    } else if (n < 10) {
      p.phone = 'That number looks too short. Please check it.';
    } else if (n > 15) {
      p.phone = 'That number looks too long. Please check it.';
    }
    if (!a.email.trim()) {
      p.email = 'We need an email address, to send your written offer to.';
    } else if (!isEmail(a.email)) {
      p.email = 'That email address does not look right. Please check it.';
    }
  }
  if (step === 'address') {
    const at = splitPostcode(a.line1, a.postcode);
    // "9" alone is a number with no street: nobody could find the home.
    if (!HAS_A_WORD_RE.test(at.line1)) {
      p.line1 = 'Add the house number or name, and the street.';
    }
    if (!at.postcode) {
      p.postcode = 'Add the postcode.';
    } else if (!readPostcode(at.postcode)) {
      p.postcode = 'We need the whole postcode, like ME7 2QT.';
    }
  }
  if (step === 'property') {
    if (!a.propertyType) {
      p.propertyType = 'Pick the one that fits best.';
    }
    if (!a.bedrooms) {
      p.bedrooms = 'Pick how many bedrooms.';
    }
  }
  if (step === 'condition') {
    if (!a.condition) {
      p.condition = 'Pick the one that fits best.';
    }
    if (!a.timeline) {
      p.timeline = 'Pick the one that fits best.';
    }
  }
  if (step === 'reason' && !a.reason) {
    p.reason = 'Pick the one that fits best.';
  }
  if (step === 'extra') {
    for (const { q } of extras) {
      if (!a.extra[q]) {
        p[q] = 'Pick the one that fits best.';
      }
    }
  }
  return p;
};

/** What the typed answers mean to /api/quote. */
export const toEnquiry = (a: Answers) => {
  const at = splitPostcode(a.line1, a.postcode);
  const postcode = readPostcode(at.postcode);
  return {
    // The postcode stays on the end, as every enquiry before this one has it.
    address: postcode ? `${at.line1}, ${postcode.full}` : at.line1,
    postcode: postcode?.full ?? '',
    outward: postcode?.outward,
    propertyType: a.propertyType,
    bedrooms: a.bedrooms ? Number(a.bedrooms) : undefined,
    condition: a.condition ? Number(a.condition) : undefined,
    urgencyDays: Number(a.timeline) || undefined,
    contactName: a.name.trim(),
    contactEmail: a.email.trim(),
    contactPhone: a.phone.trim(),
  };
};
