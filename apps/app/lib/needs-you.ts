import type { DealStatus } from '@repo/database/generated/client';
import type { BackOn } from './days-off';
import {
  CHASE_DONE_NOTE,
  CHASE_LIMIT,
  NOT_NOW,
  OWN_STEPS,
  asSentence,
  howLate,
  isAnyTime,
  stageLabel,
  stepLine,
  stepWhen,
} from './pipeline-stages';
import { readUkTime, ukDay } from './uk-time';
import { isViewing, viewedAt } from './viewing-step';

/**
 * Who needs a person now, and why. ONE rule for the red badge, Home, the
 * Pipeline, the Inbox and Ask Kept, so no two of them can disagree
 * (founder, 24 Dec 2026: the badge said 47, the heading 20, the list 19).
 *
 * A seller is on the list for one reason only, the first that fits:
 * 1. wrote: they wrote or rang, and no person has dealt with it since.
 * 2. new:   a new lead nobody has spoken to.
 * 3. today: a call or step is booked for today.
 * 4. late:  the step is in the past, or there is none. Going quiet.
 * 5. letgo: three tries, no reply. Close, or one more try.
 *
 * Everyone else has a next step on a later day and is off the list until
 * then. Pure and tested (__tests__/needs-you.test.ts); the reads are in
 * needs-you-queries.ts.
 *
 * Time is real here (26 Dec 2026: a call booked for 4:23pm still sat under 61
 * others at 6pm, in grey). A step with a time somebody agreed goes to the top
 * of the list as it falls due, whatever else is true of that seller. So does a
 * home we have seen, until somebody says how it went, and an offer that is
 * past the day we promised it: neither is ever "gone quiet".
 */

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/** Time to finish what you are doing and find the number. */
export const DUE_SOON = 10 * MINUTE;
/** The kettle, not a broken promise. After this it says "late". */
const GRACE = 15 * MINUTE;
/** What the website promises (founder, 18 Oct 2026). */
export const ANSWER_WITHIN = DAY;

/** A message older than this is a catch-up, not someone waiting right now. */
export const WROTE_DAYS = 30;

/** Long enough that Christmas leads are still new on the first day back. */
export const FRESH_DAYS = 14;

export type NeedKind = 'wrote' | 'new' | 'today' | 'late' | 'letgo';

export const NEED_GROUPS: { kind: NeedKind; label: string }[] = [
  { kind: 'wrote', label: 'They got in touch' },
  { kind: 'new', label: 'New' },
  { kind: 'today', label: 'Booked for today' },
  { kind: 'late', label: 'Catch up' },
  { kind: 'letgo', label: 'Three tries, no reply' },
];

export type NeedCard = {
  id: string;
  status: DealStatus;
  /** A "Not now" seller: off the board, with a date to check in. */
  parked: boolean;
  stageEnteredAt: Date;
  nextStepAt: Date | null;
  nextStepNote: string | null;
  sellerName: string | null;
  address: string;
  postcode: string;
  sellerPhone: string | null;
  sellerEmail: string | null;
};

export type WroteBy = 'text' | 'email' | 'form' | 'call';

/** What has passed between us, in the last WROTE_DAYS. */
export type Contact = {
  /**
   * The newest thing they sent. `knownAt` is when it reached the app: an
   * email read from Gmail turns up as much as half an hour after it was sent.
   */
  wrote: { at: Date; knownAt: Date; by: WroteBy } | null;
  /** When one of us last emailed them. Automatic emails do not count. */
  answeredAt: Date | null;
  /** When one of us last logged a call, a text or a step. Not a note. */
  dealtAt: Date | null;
  tries: number;
};

export const NO_CONTACT: Contact = {
  wrote: null,
  answeredAt: null,
  dealtAt: null,
  tries: 0,
};

const ONLY_STOP =
  /^\W*(please\W+)?(stop( all| (texting|messaging|contacting)( me)?)?|stopall|unsubscribe( me)?|cancel|end|quit|opt ?out|remove me|no more( texts)?|don'?t (text|message|contact) me)(\W+(please|thanks|thank you))?\W*$/i;

/**
 * A text that says STOP and nothing else: the end of the texts, not a
 * message waiting for an answer. With more in it ("End of January suits me",
 * "Stop texting, ring me") the texts still stop, but a person must read it.
 */
export const saidOnlyStop = (text: string): boolean => ONLY_STOP.test(text);

/**
 * They wrote, and no person has done anything about it. A tap made before
 * the message reached the app was not about the message.
 */
export function isWaiting({ wrote, answeredAt, dealtAt }: Contact): boolean {
  if (!wrote) {
    return false;
  }
  const answered = answeredAt !== null && answeredAt > wrote.at;
  const dealt = dealtAt !== null && dealtAt > wrote.knownAt;
  return !(answered || dealt);
}

export type Need = {
  kind: NeedKind;
  card: NeedCard;
  /** When they wrote, came in, or were due. Null: no step was ever booked. */
  at: Date | null;
  by: WroteBy | null;
  tries: number;
  /**
   * What somebody was told, and it is time: a call or a visit agreed for now
   * or for earlier today, or an offer promised for a day that is over.
   */
  due: Date | null;
  /** When we saw their home, and nobody has said yet how it went. */
  viewed: Date | null;
};

/** A text from a number that is on no card. */
export type UnknownNumber = { threadId: string; phone: string; at: Date };

const CLOSED = new Set<DealStatus>(['completed', 'rejected', 'withdrawn']);

export const isClosed = (card: Pick<NeedCard, 'status' | 'parked'>): boolean =>
  CLOSED.has(card.status) && !card.parked;

/** The agreed time on a card, once it is due. */
function dueNow(card: NeedCard, now: Date): Date | null {
  const { nextStepAt: at, nextStepNote: note } = card;
  if (!at || isClosed(card)) {
    return null;
  }
  if (note === OWN_STEPS.sendOffer) {
    return ukDay(at) < ukDay(now) ? at : null;
  }
  if (isAnyTime(note) || ukDay(at) !== ukDay(now)) {
    return null;
  }
  const past = now.getTime() - at.getTime();
  // Nobody is late for a viewing they are standing in.
  return past >= -DUE_SOON && !(isViewing(note) && past >= GRACE) ? at : null;
}

/** An agreed time has gone by, and not by a minute or two. */
export const isLate = (due: Date | null, now: Date = new Date()): boolean =>
  due !== null && now.getTime() - due.getTime() >= GRACE;

/**
 * Somebody who got in touch has waited longer than we say they will. While we
 * are away the website and our texts name the day we are back, so for them
 * the clock starts that morning: the first day back is not a wall of red.
 */
export function waitedTooLong(
  since: Date,
  now: Date = new Date(),
  backOn: BackOn = null
): boolean {
  const from =
    backOn && ukDay(since) < backOn ? readUkTime(`${backOn}T09:00`) : since;
  return now.getTime() - (from ?? since).getTime() > ANSWER_WITHIN;
}

/** Why this seller needs a person now. Null when they do not. */
export function needFor(
  card: NeedCard,
  contact: Contact,
  now: Date = new Date()
): Need | null {
  const open = !CLOSED.has(card.status);
  const viewed = open ? viewedAt(card, now) : null;
  const need = (kind: NeedKind, at: Date | null): Need => ({
    kind,
    card,
    at,
    by: kind === 'wrote' ? (contact.wrote?.by ?? null) : null,
    tries: contact.tries,
    due: dueNow(card, now),
    viewed,
  });

  const wrote = contact.wrote?.at;
  if (
    wrote &&
    isWaiting(contact) &&
    now.getTime() - wrote.getTime() < WROTE_DAYS * DAY &&
    // A closed or parked seller counts only if they wrote after that.
    (open || wrote > card.stageEnteredAt)
  ) {
    return need('wrote', wrote);
  }
  if (isClosed(card)) {
    return null;
  }

  const step = card.nextStepAt;
  if (card.status === 'new_lead') {
    const askToClose = !step || card.nextStepNote === CHASE_DONE_NOTE;
    if (contact.tries >= CHASE_LIMIT && askToClose) {
      return need('letgo', step ?? card.stageEnteredAt);
    }
    const age = now.getTime() - card.stageEnteredAt.getTime();
    if (!step && age < FRESH_DAYS * DAY) {
      return need('new', card.stageEnteredAt);
    }
  }
  if (!step) {
    return card.parked ? null : need('late', null);
  }
  const due = ukDay(step);
  const today = ukDay(now);
  if (due > today) {
    return null;
  }
  const promised = viewed || card.nextStepNote === OWN_STEPS.sendOffer;
  return need(due === today || promised ? 'today' : 'late', step);
}

/** What puts a seller over all the others, and since when. */
const firstOfAll = (need: Need): Date | null => need.due ?? need.viewed;

const ORDER = new Map(NEED_GROUPS.map((g, i) => [g.kind, i]));

const inOrder = (a: Need, b: Need): number => {
  // What was promised comes before everything, the oldest first.
  const [first, second] = [firstOfAll(a), firstOfAll(b)];
  if (first || second) {
    return first && second
      ? first.getTime() - second.getTime()
      : Number(!first) - Number(!second);
  }
  const group = (ORDER.get(a.kind) ?? 0) - (ORDER.get(b.kind) ?? 0);
  if (group !== 0) {
    return group;
  }
  // Today runs by the clock, then whatever will do at any time. Everything
  // else is newest first: the freshest conversation is the one most likely to
  // go somewhere.
  if (a.kind === 'today') {
    const clock =
      Number(isAnyTime(a.card.nextStepNote)) -
      Number(isAnyTime(b.card.nextStepNote));
    return clock || (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0);
  }
  // No step at all goes after the ones that had a date.
  if (!a.at || !b.at) {
    return a.at || b.at
      ? Number(!a.at) - Number(!b.at)
      : b.card.stageEnteredAt.getTime() - a.card.stageEnteredAt.getTime();
  }
  return b.at.getTime() - a.at.getTime();
};

/** Someone booked for a later day. */
export type Booked = { card: NeedCard; at: Date };

export type NeedList = {
  items: Need[];
  /** Open sellers whose next step is on a later day, soonest first. */
  booked: Booked[];
};

export function whoNeedsYou(
  cards: NeedCard[],
  contacts: Map<string, Contact>,
  now: Date = new Date()
): NeedList {
  const items: Need[] = [];
  const booked: Booked[] = [];
  for (const card of cards) {
    const need = needFor(card, contacts.get(card.id) ?? NO_CONTACT, now);
    if (need) {
      items.push(need);
    } else if (!CLOSED.has(card.status) && card.nextStepAt) {
      booked.push({ card, at: card.nextStepAt });
    }
  }
  return {
    items: items.sort(inOrder),
    booked: booked.sort((a, b) => a.at.getTime() - b.at.getTime()),
  };
}

/** Every time promised to a seller from now on, for `nextStepChoices`. */
export const timesTaken = (
  { items, booked }: NeedList,
  now: Date = new Date()
): string[] =>
  [...items.map((n) => n.card), ...booked.map((b) => b.card)].flatMap((c) =>
    c.nextStepAt && c.nextStepAt > now && !isAnyTime(c.nextStepNote)
      ? c.nextStepAt.toISOString()
      : []
  );

/** Taps that always give the seller a later date, or close them. */
const ENDS_IT = new Set(['not_now', 'close']);
const TAKES_THEM_OFF = new Set([
  ...ENDS_IT,
  'seen',
  'spoke',
  'book',
  'offer_sent',
]);

/** What is known about a seller where the tap is made. */
export type TapFacts = {
  /** They wrote, and nobody has answered. */
  waiting?: boolean;
  /** Tries before this one, for a seller nobody has spoken to yet. */
  tries?: number | null;
  /** A time agreed for later today. */
  laterToday?: boolean;
  /** We have seen their home, or owe them an offer. No try answers that. */
  job?: object | null;
};

/**
 * Whether a tap is sure to take a seller off the list, so their row can go
 * before the save is back.
 *
 * "No answer" takes them off too, unless that was the third try or a call is
 * still booked for this afternoon. A time today leaves them on it, and so
 * does the date that goes with a move: moving a card answers nobody. Whether
 * a home we have seen or an offer we owe is still to be dealt with, the save
 * says.
 */
export function leavesTheList(
  input: { kind: string; at?: string | null; moved?: boolean },
  { waiting = false, tries = null, laterToday = false, job }: TapFacts = {},
  now: Date = new Date()
): boolean {
  if (job && !(input.at || ENDS_IT.has(input.kind))) {
    return false;
  }
  if (input.kind === 'no_answer') {
    return !laterToday && (tries === null || tries + 1 < CHASE_LIMIT);
  }
  return (
    TAKES_THEM_OFF.has(input.kind) &&
    !(input.moved && waiting) &&
    !(input.at && ukDay(new Date(input.at)) <= ukDay(now))
  );
}

/** The stage as a person says it. A parked seller is not "Closed". */
export const cardStage = (card: Pick<NeedCard, 'status' | 'parked'>): string =>
  card.parked ? NOT_NOW : stageLabel(card.status);

/** What a home we have seen waits for. */
export const HOW_WAS_IT = 'How did the viewing go?';

/**
 * What happens next with one seller, in one line: the strip at the top of
 * their thread and their card.
 */
export type NextWords = {
  line: string;
  /** What is booked after it: "Then: call, tomorrow, 10am". */
  after: string | null;
};

export function nextWords(
  card: NeedCard,
  need: Need | null,
  now: Date = new Date()
): NextWords {
  const at = card.nextStepAt;
  const note =
    card.nextStepNote && card.nextStepNote !== CHASE_DONE_NOTE
      ? card.nextStepNote
      : 'Call';
  const only = (line: string): NextWords => ({ line, after: null });
  if (need?.kind === 'wrote') {
    const toCome = at && at > now && !(isClosed(card) || card.parked);
    const then = toCome ? stepLine(at, note, now) : null;
    return {
      line:
        need.by === 'call'
          ? 'Ring them back'
          : 'They are waiting for an answer',
      after: need.viewed ? HOW_WAS_IT : then && `Then: ${then}`,
    };
  }
  if (card.parked) {
    return only(
      at && at > now
        ? `Not now. We ask again ${stepWhen(at, note, now)}`
        : 'Not now. Time to ask again'
    );
  }
  if (isClosed(card)) {
    return only(card.status === 'completed' ? 'Sale completed' : 'Closed');
  }
  if (need?.kind === 'letgo') {
    return only(`${need.tries} tries, no reply. Close them, or try once more`);
  }
  if (need?.viewed) {
    return only(HOW_WAS_IT);
  }
  if (!at) {
    return only(need?.kind === 'new' ? 'First call' : 'Nothing is booked');
  }
  return only(
    need?.kind === 'late' || isLate(need?.due ?? null, now)
      ? `${asSentence(note)} ${howLate(at, note, now)} late`
      : stepLine(at, note, now)
  );
}

/** The same, in one line. */
export const nextLine = (
  card: NeedCard,
  need: Need | null,
  now?: Date
): string => {
  const { line, after } = nextWords(card, need, now);
  return after ? `${line}. ${after}` : line;
};

/** The one sentence under the greeting. */
export const needsYouLine = (count: number): string =>
  count === 1 ? '1 seller needs you' : `${count} sellers need you`;

/** More quiet sellers than this are one button on Home, not a wall of cards. */
export const QUIET_LIMIT = 3;

/** Gone quiet: nobody is waiting on us this minute. */
export const isQuiet = (need: Pick<Need, 'kind'>): boolean =>
  need.kind === 'late' || need.kind === 'letgo';

/** The group over all the others, while an agreed time is due. */
const DUE = { kind: 'due', label: 'Due now' } as const;

export type HomeGroup = {
  kind: NeedKind | typeof DUE.kind;
  label: string;
  items: Need[];
};

/**
 * The list as Home shows it: cards in groups, and the quiet sellers behind
 * one "go through them one at a time" button once there are too many.
 */
export function homeGroups(items: Need[]): {
  groups: HomeGroup[];
  /** How many are behind the button. 0 when they are shown as cards. */
  quiet: number;
} {
  const quiet = items.filter(isQuiet).length;
  const fold = quiet > QUIET_LIMIT;
  const shown = fold ? items.filter((n) => !isQuiet(n)) : items;
  return {
    groups: [
      { ...DUE, items: shown.filter(firstOfAll) },
      ...NEED_GROUPS.map((g) => ({
        ...g,
        items: shown.filter((n) => n.kind === g.kind && !firstOfAll(n)),
      })),
    ].filter((g) => g.items.length > 0),
    quiet: fold ? quiet : 0,
  };
}
