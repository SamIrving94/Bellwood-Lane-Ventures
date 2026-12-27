import { sellerAt } from '@/lib/seller-people';

/**
 * When a page asks whether anything has changed, and when it is read again.
 * Pure, and tested (__tests__/fresh-rules.test.ts). What does the asking is
 * keep-fresh.tsx.
 */

const SECOND = 1000;
const MINUTE = 60 * SECOND;

const LISTS = new Set([
  '/',
  '/pipeline',
  '/inbox',
  '/leads',
  '/catch-up',
  '/coming-up',
  '/actions',
]);

/** The pages that show what the other one of us may be changing. */
export const isShared = (path: string): boolean =>
  LISTS.has(path) ||
  path.startsWith('/inbox/') ||
  sellerAt(path)?.tab === 'details';

/** A message is worth seeing sooner than a change to a list. */
const LIST_EVERY = 30 * SECOND;
const CHAT_EVERY = 10 * SECOND;
/** Nobody is looking any more. The first touch asks again, at once. */
const LEFT_ALONE = 15 * MINUTE;
/** "39 min late" and "Booked for today" go out of date by themselves. */
const TOO_OLD = 5 * MINUTE;
/** A page that could not be read again is tried again after this. */
const TRY_AGAIN = MINUTE;

export type Watch = {
  /** The mark the page on screen was drawn with. Null: it has none. */
  drawn: string | null;
  drawnAt: number;
  askedAt: number;
  /** When somebody last touched it, or came back to it. */
  usedAt: number;
  /** The mark it was last read again for, and when that was. */
  lookedFor: string | null;
  lookedAt: number;
};

/** `time` has gone by, they came `back` to the app, or opened another `page`. */
export type Why = 'time' | 'back' | 'page';

export const inUse = (w: Watch, now: number): boolean =>
  now - w.usedAt < LEFT_ALONE;

/** A conversation is on the page: `both` halves of a seller, or just that. */
export const isChat = (path: string, both: boolean): boolean =>
  path.startsWith('/inbox/') || (both && sellerAt(path) !== null);

export function mayAsk(why: Why, w: Watch, now: number, chat = false): boolean {
  const gap = {
    time: chat ? CHAT_EVERY : LIST_EVERY,
    page: CHAT_EVERY,
    // Unlocking a phone tells us twice.
    back: 3 * SECOND,
  }[why];
  return inUse(w, now) && now - w.askedAt >= gap;
}

const triedJustNow = (w: Watch, now: number) => now - w.lookedAt < TRY_AGAIN;

/** Something has changed since this page was drawn. */
export const isNews = (stamp: string, w: Watch, now: number): boolean =>
  stamp !== w.drawn && !(stamp === w.lookedFor && triedJustNow(w, now));

/** Nothing has changed but the time. */
export const isOld = (w: Watch, now: number): boolean =>
  inUse(w, now) && now - w.drawnAt > TOO_OLD && !triedJustNow(w, now);

/** Long enough that the next tap is not already on its way. */
const STILL = 1.5 * SECOND;

/** What is on screen may move: nobody is touching it, or about to. */
export const isStill = (movedAt: number, now: number): boolean =>
  now - movedAt >= STILL;
