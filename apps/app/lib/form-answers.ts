import { canonicalPropertyType } from '@repo/property-data/src/property-type';
import { pounds } from './money';
import { REASONS, formName } from './seller-facts';

/**
 * What a seller told us on a form, as a short list to read. It is the first
 * thing they ever said to us, so it opens their conversation. Pure, and
 * tested (__tests__/form-answers.test.ts).
 */

export type FormRow = {
  source: string;
  sellerSituation: string | null;
  propertyType: string | null;
  bedrooms: number | null;
  condition: number | null;
  urgencyDays: number | null;
  askingPricePence: number | null;
  notes: string | null;
};

export type FormAnswer = { label: string; value: string };

export type FormAnswers = {
  /** "Website form". */
  title: string;
  answers: FormAnswer[];
  /** What they typed in their own words. */
  words: string | null;
};

/** The words they picked on the form, back from the number we store. */
const CONDITION: Record<number, string> = {
  9: 'Excellent',
  7: 'Good',
  5: 'Liveable but dated',
  4: 'Needs work',
  2: 'Needs full renovation',
};
const HOW_SOON: Record<number, string> = {
  14: 'As soon as possible',
  45: 'One to two months',
  90: 'Three months or more',
};

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * "3 bed terraced". Only what they gave: a kind of home we do not know is
 * left out and never guessed.
 */
export function homeWords(home: {
  bedrooms: number | null;
  propertyType: string | null;
}): string | null {
  const type = home.propertyType && canonicalPropertyType(home.propertyType);
  const beds = home.bedrooms ? `${home.bedrooms} bed` : null;
  return capital([beds, type].filter(Boolean).join(' ')) || null;
}

const THEIR_ANSWERS = 'Their answers:';
/** "- Why are you selling?: Inherited" */
const ANSWER = /^- (.+?): (.+)$/;

/** Where the website puts what they typed, after its own lines. */
const THEIR_NOTE = /^Seller's note: ?/m;
/** "Probate stage: Granted". A sentence with a colon in it is longer. */
const ASKED = /^([^:.]{1,60}): (\S.*)$/;
/** Which page of the website it was. Of no use to a person. */
const OUR_LINE = 'Source';
/** The website's own word for what an agent tapped first. */
const TRIGGER = 'Trigger';

/**
 * A Facebook form asks its own questions, so its answers are kept in the
 * notes word for word, between the advert's name and Meta's own number
 * (apps/api, meta-leads.ts). Only the answers are theirs.
 */
function facebookAnswers(notes: string | null): FormAnswer[] {
  const theirs = notes?.split(THEIR_ANSWERS)[1] ?? '';
  return theirs.split('\n').flatMap((line) => {
    const [, label, value] = ANSWER.exec(line.trim()) ?? [];
    return label && value ? [{ label: capital(label), value }] : [];
  });
}

/**
 * The website writes its questions one to a line, and then the seller's own
 * words (apps/web, api/quote). From before it did, a note is all theirs.
 */
function websiteAnswers(notes: string | null): {
  asked: FormAnswer[];
  words: string | null;
} {
  const all = notes?.trim() ?? '';
  const at = all.search(THEIR_NOTE);
  const lines = (at < 0 ? all : all.slice(0, at)).split('\n').filter(Boolean);
  const asked = lines.flatMap((line) => {
    const [, label, value] = ASKED.exec(line.trim()) ?? [];
    return label && value ? [{ label, value }] : [];
  });
  if (lines.length !== asked.length) {
    return { asked: [], words: all || null };
  }
  return {
    asked: asked
      .filter(({ label }) => label !== OUR_LINE)
      .map(({ label, value }) => ({
        label: label === TRIGGER ? 'What happened' : capital(label),
        value,
      })),
    words: at < 0 ? null : all.slice(at).replace(THEIR_NOTE, '').trim() || null,
  };
}

export function formAnswers(q: FormRow): FormAnswers {
  const { asked, words } =
    q.source === 'meta_instant_form'
      ? { asked: facebookAnswers(q.notes), words: null }
      : websiteAnswers(q.notes);
  const list: [label: string, value: string | null | undefined][] = [
    ['Home', homeWords(q)],
    ['Why', REASONS[q.sellerSituation ?? '']],
    [
      'Condition',
      q.condition
        ? (CONDITION[q.condition] ?? `${q.condition} out of 10`)
        : null,
    ],
    [
      'How soon',
      q.urgencyDays
        ? (HOW_SOON[q.urgencyDays] ?? `In about ${q.urgencyDays} days`)
        : null,
    ],
    ['Hoping for', q.askingPricePence ? pounds(q.askingPricePence) : null],
  ];
  return {
    title: formName(q.source),
    answers: [
      ...list.flatMap(([label, value]) => (value ? [{ label, value }] : [])),
      ...asked,
    ],
    words,
  };
}
