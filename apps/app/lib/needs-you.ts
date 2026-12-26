import type { DealStatus } from '@repo/database/generated/client';
import {
  CHASE_DONE_NOTE,
  CHASE_LIMIT,
  type CardFlag,
  NOT_NOW,
  cardFlag,
  stageLabel,
} from './pipeline-stages';
import { howLong, ukClock, ukDay, ukFuture } from './uk-time';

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
 */

const DAY = 24 * 60 * 60 * 1000;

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
};

/** A text from a number that is on no card. */
export type UnknownNumber = { threadId: string; phone: string; at: Date };

const CLOSED = new Set<DealStatus>(['completed', 'rejected', 'withdrawn']);

export const isClosed = (card: Pick<NeedCard, 'status' | 'parked'>): boolean =>
  CLOSED.has(card.status) && !card.parked;

/** Why this seller needs a person now. Null when they do not. */
export function needFor(
  card: NeedCard,
  contact: Contact,
  now: Date = new Date()
): Need | null {
  const need = (kind: NeedKind, at: Date | null): Need => ({
    kind,
    card,
    at,
    by: kind === 'wrote' ? (contact.wrote?.by ?? null) : null,
    tries: contact.tries,
  });
  const open = !CLOSED.has(card.status);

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
  return need(due === today ? 'today' : 'late', step);
}

const ORDER = new Map(NEED_GROUPS.map((g, i) => [g.kind, i]));

const inOrder = (a: Need, b: Need): number => {
  const group = (ORDER.get(a.kind) ?? 0) - (ORDER.get(b.kind) ?? 0);
  if (group !== 0) {
    return group;
  }
  // Today runs by the clock. Everything else is newest first: the freshest
  // conversation is the one most likely to go somewhere.
  if (a.kind === 'today') {
    return (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0);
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
  /** Open sellers whose next step is on a later day. */
  later: number;
  /** The first few of those, soonest first, for "Coming up". */
  soon: Booked[];
};

const SOON_LIMIT = 5;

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
    later: booked.length,
    soon: booked
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .slice(0, SOON_LIMIT),
  };
}

/** Taps that always give the seller a later date, or close them. */
const TAKES_THEM_OFF = new Set(['seen', 'spoke', 'book', 'not_now', 'close']);

/**
 * Whether a tap is sure to take a seller off the list, so their row can go
 * before the save is back. A try can leave them on it (a call is still booked
 * for this afternoon, or that was the third), and so can a time today.
 */
export function leavesTheList(
  input: { kind: string; at?: string | null },
  now: Date = new Date()
): boolean {
  return (
    TAKES_THEM_OFF.has(input.kind) &&
    !(input.at && ukDay(new Date(input.at)) === ukDay(now))
  );
}

/** The same reason in a few words, for the seller's card on the board. */
export function needFlag(need: Need, now: Date = new Date()): CardFlag {
  const { card, at } = need;
  switch (need.kind) {
    case 'wrote':
      return {
        tone: 'red',
        text: need.by === 'call' ? 'Ring them back' : 'Reply to them',
      };
    case 'today':
      return { tone: 'amber', text: at ? `Today, ${ukClock(at)}` : 'Today' };
    case 'late':
      return {
        tone: 'red',
        text: at ? `${howLong(at, now)} late` : 'No next step',
      };
    case 'letgo':
      return { tone: 'amber', text: `${need.tries} tries, no reply` };
    default:
      // How long a new seller has waited: the 24-hour promise is a clock.
      return (
        cardFlag({ ...card, nextStepAt: null, now }) ?? {
          tone: 'amber',
          text: 'New',
        }
      );
  }
}

/** The stage as a person says it. A parked seller is not "Withdrawn". */
export const cardStage = (card: Pick<NeedCard, 'status' | 'parked'>): string =>
  card.parked ? NOT_NOW : stageLabel(card.status);

const ENDS_ITSELF = /[.!?…]$/;

/** "Call, tomorrow, 10am", but "Did they reply? Tomorrow, 10am". */
const noteWhen = (note: string, when: string): string =>
  ENDS_ITSELF.test(note)
    ? `${note} ${when.charAt(0).toUpperCase()}${when.slice(1)}`
    : `${note}, ${when}`;

/**
 * What happens next with one seller, in one line: the strip at the top of
 * their thread and their card.
 */
export type NextWords = {
  line: string;
  /** What is booked after it: "Then: call, tomorrow, 10am". */
  then: string | null;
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
  const only = (line: string): NextWords => ({ line, then: null });
  if (need?.kind === 'wrote') {
    const toCome = at && at > now && !(isClosed(card) || card.parked);
    return {
      line:
        need.by === 'call'
          ? 'Ring them back'
          : 'They are waiting for an answer',
      then: toCome ? `Then: ${noteWhen(note, ukFuture(at, now))}` : null,
    };
  }
  if (card.parked) {
    return only(
      at && at > now
        ? `Not now. We ask again ${ukFuture(at, now)}`
        : 'Not now. Time to ask again'
    );
  }
  if (isClosed(card)) {
    return only(card.status === 'completed' ? 'Sale completed' : 'Closed');
  }
  if (need?.kind === 'letgo') {
    return only(`${need.tries} tries, no reply. Close them, or try once more`);
  }
  if (!at) {
    return only(need?.kind === 'new' ? 'First call' : 'Nothing is booked');
  }
  return only(
    need?.kind === 'late'
      ? `${note}${ENDS_ITSELF.test(note) ? '' : '.'} ${howLong(at, now)} late`
      : noteWhen(note, ukFuture(at, now))
  );
}

/** The same, in one line. */
export const nextLine = (
  card: NeedCard,
  need: Need | null,
  now?: Date
): string => {
  const { line, then } = nextWords(card, need, now);
  return then ? `${line}. ${then}` : line;
};

/** The one sentence under the greeting. */
export const needsYouLine = (count: number): string =>
  count === 1 ? '1 seller needs you' : `${count} sellers need you`;

/** More quiet sellers than this are one button on Home, not a wall of cards. */
export const QUIET_LIMIT = 3;

/** Gone quiet: nobody is waiting on us this minute. */
export const isQuiet = (need: Pick<Need, 'kind'>): boolean =>
  need.kind === 'late' || need.kind === 'letgo';

export type HomeGroup = { kind: NeedKind; label: string; items: Need[] };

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
    groups: NEED_GROUPS.map((g) => ({
      ...g,
      items: shown.filter((n) => n.kind === g.kind),
    })).filter((g) => g.items.length > 0),
    quiet: fold ? quiet : 0,
  };
}
