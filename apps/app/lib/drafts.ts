import { shortDay } from './uk-time';

/**
 * The words the app has drafted for a person to post or send: adverts,
 * posts, and emails to estate agents and solicitors. Each job stores its
 * draft in its own shape, so this is the one place that knows them all.
 * Nothing here posts or sends. Pure, tested (__tests__/drafts.test.ts).
 */

export type Piece = {
  label: string;
  text: string;
  /** What this one is going for: "speed", "being straight". */
  hint?: string;
};

export type DraftEmail = {
  /** Null when we do not have an address for them. */
  to: string | null;
  subject: string;
  body: string;
};

export type Draft = {
  /** What to do with it, for the button: "I have posted it". */
  kind: 'post' | 'email' | 'idea' | 'other';
  /** Each has its own Copy button. */
  pieces: Piece[];
  email: DraftEmail | null;
  /** Another way to send it: a LinkedIn message. */
  instead: Piece | null;
  /** The firm it is for. */
  firm: { phone: string | null; address: string | null; url: string | null };
  /** Read these before it goes anywhere. */
  checks: string[];
  /** It must wait until this day. */
  notBefore: Date | null;
};

type Bag = Record<string, unknown>;

const bag = (v: unknown): Bag =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Bag) : {};

const words = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v.trim() : null;

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const wordList = (v: unknown): string[] =>
  list(v)
    .map(words)
    .filter((w) => w !== null);

/** "#probate #ukproperty", whichever way they were stored. */
const tags = (v: unknown): string =>
  wordList(v)
    .map((t) => (t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`))
    .join(' ');

const paragraphs = (...parts: (string | null)[]): string =>
  parts.filter(Boolean).join('\n\n');

const only = (pieces: (Piece | null)[]): Piece[] =>
  pieces.filter((p) => p !== null);

const piece = (label: string, text: string | null): Piece | null =>
  text ? { label, text } : null;

/** The three ways an advert was written, stored as `{ text, angle }`. */
const lines = (label: string, v: unknown): Piece[] =>
  only(
    list(v).map((line, i) => {
      const { text, angle } = bag(line);
      const said = words(text) ?? words(line);
      const hint = words(angle)?.replace(/_/g, ' ');
      return said ? { label: `${label} ${i + 1}`, text: said, hint } : null;
    })
  );

const ideas = (v: unknown): Piece[] =>
  only(
    list(v).map((topic, i) => {
      const { title, hook, suggestedHashtags } = bag(topic);
      const text = paragraphs(
        words(title) ?? words(topic),
        words(hook),
        tags(suggestedHashtags) || null
      );
      return text ? { label: `Idea ${i + 1}`, text } : null;
    })
  );

const NOT_HIDDEN: Record<string, string> = {
  postcodeAreaOnly: 'It may give more of the address than the area.',
  noStreetNumbers: 'It may give a house number.',
  noVendorName: 'It may name the seller.',
};

function readDay(v: unknown): Date | null {
  const day = typeof v === 'string' ? new Date(v) : null;
  return day && !Number.isNaN(day.getTime()) ? day : null;
}

const plainDraft = (metadata: unknown): Draft => {
  const m = bag(metadata);
  const firm = bag(m.firm);
  return {
    kind: 'other',
    pieces: [],
    email: null,
    instead: null,
    firm: {
      phone: words(firm.phone),
      address: words(firm.address) ?? words(firm.location),
      url: words(firm.url),
    },
    checks: [
      ...wordList(m.complianceFlags),
      ...wordList(m.complianceNotes),
      ...Object.entries(NOT_HIDDEN)
        .filter(([key]) => bag(m.anonymisationCheck)[key] === false)
        .map(([, said]) => said),
    ],
    notBefore: readDay(m.publishNotBefore),
  };
};

function firmEmail(metadata: unknown): Partial<Draft> {
  const m = bag(metadata);
  const { subject, bodyPlainText } = bag(m.email);
  const dm = bag(m.linkedInDm);
  const opening = words(dm.openingHook);
  const message = words(dm.bodyPlainText);
  const body = words(bodyPlainText);
  return {
    kind: 'email',
    email: body
      ? {
          to: words(bag(m.firm).email),
          subject: words(subject) ?? '',
          body,
        }
      : null,
    pieces: only([piece('Subject', words(subject)), piece('Email', body)]),
    instead: piece(
      'LinkedIn message',
      // The opening is sometimes repeated at the start of the message.
      opening && message?.startsWith(opening)
        ? message
        : paragraphs(opening, message)
    ),
  };
}

export function readDraft(type: string, metadata: unknown): Draft {
  const m = bag(metadata);
  const plain = plainDraft(metadata);
  switch (type) {
    case 'approve_outreach_draft':
    case 'approve_solicitor_outreach':
      return { ...plain, ...firmEmail(metadata) };
    case 'approve_paid_ad_copy':
      return {
        ...plain,
        kind: 'post',
        pieces: [
          ...lines('Headline', m.headlines),
          ...lines('Main words', m.bodies),
        ],
      };
    case 'approve_linkedin_post':
      return { ...plain, kind: 'idea', pieces: ideas(m.topics) };
    case 'approve_ig_post':
      return {
        ...plain,
        kind: 'post',
        pieces: only([
          piece('Post', paragraphs(words(m.caption), tags(m.hashtags) || null)),
          piece('What the picture shows', words(m.altText)),
        ]),
      };
    case 'approve_case_study':
      return {
        ...plain,
        kind: 'idea',
        pieces: only([
          piece(
            'Words to start from',
            paragraphs(words(m.starterCaption), tags(m.starterHashtags) || null)
          ),
        ]),
      };
    default:
      return plain;
  }
}

export const notBeforeWords = (day: Date, now: Date = new Date()): string =>
  `Not before ${shortDay(day, now)}: a month after the sale, so nobody can tell whose home it was.`;
