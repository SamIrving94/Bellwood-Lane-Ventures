'use client';

import { howManyLayers } from './layers';

/**
 * The short word after a tap: "Fiona is booked for tomorrow, 10am. Undo".
 * What is being said now. The one place that shows it is shell/notices.tsx.
 *
 * Two at the most. The lower one answers the last tap, so the next answer
 * takes its place. The upper one is what went wrong, or came by itself.
 */

/**
 * `said`: the answer to a tap. `bad`: it went wrong, and is still theirs to
 * do. `news`: it came by itself, maybe minutes after the tap. `stays`: up
 * until it is put away.
 */
export type NoticeKind = 'said' | 'bad' | 'news' | 'stays';

export type NoticeAction = { label: string; onClick: () => unknown };

export type Notice = {
  id: number;
  kind: NoticeKind;
  words: string;
  /** What it means, on a line of its own. */
  hint?: string;
  action?: NoticeAction;
  /** How much longer it is up. Its clock stops while nobody can read it. */
  leftMs: number;
  /** How many layers were open when it was said. */
  over: number;
  /** What it was for, a seller or a button. See `tryingAgain`. */
  about?: unknown;
  /** On its way out. */
  going: boolean;
};

type Words = Pick<Notice, 'words' | 'hint' | 'action' | 'about'>;

/** To see that it is there. */
const NOTICE_MS = 2000;
const WORD_MS = 400;
const LEAST_MS = 4000;
/** Long enough to read it, look up, see it is wrong, and press Undo. */
const LEAST_WITH_BUTTON_MS = 8000;
/** For what nobody was waiting for, or has still to do. */
const LONG_MS = 20_000;

/** How long it is up: by its length, for somebody who reads slowly. */
export function showFor(kind: NoticeKind, { words, hint, action }: Words) {
  if (kind === 'stays') {
    return Number.POSITIVE_INFINITY;
  }
  if (kind !== 'said') {
    return LONG_MS;
  }
  const count = `${words} ${hint ?? ''}`.trim().split(/\s+/).length;
  return Math.max(
    action ? LEAST_WITH_BUTTON_MS : LEAST_MS,
    NOTICE_MS + count * WORD_MS
  );
}

export type Notices = Partial<Record<NoticeKind, Notice>>;

const NONE: Notices = {};
let now = NONE;
let made = 0;
const watchers = new Set<() => void>();

const set = (next: Notices) => {
  now = next;
  for (const watcher of watchers) {
    watcher();
  }
};

export const watchNotices = (watcher: () => void) => {
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
};
export const noticesNow = (): Notices => now;
export const noNotices = (): Notices => NONE;

/** The two to show, the upper one first. */
export const onScreen = (all: Notices): Notice[] =>
  [all.bad ?? all.news ?? all.stays, all.said].filter((n) => n !== undefined);

/** It fades for this long, and still catches the end of a double tap. */
export const GOING_MS = 320;

const isUp = ({ id, kind }: Notice) => now[kind]?.id === id;

/** Takes it away. One that has gone already, or been replaced, is left alone. */
export function putAway(notice: Notice) {
  if (!isUp(notice) || now[notice.kind]?.going) {
    return;
  }
  set({ ...now, [notice.kind]: { ...notice, going: true } });
  setTimeout(() => {
    if (isUp(notice)) {
      set({ ...now, [notice.kind]: undefined });
    }
  }, GOING_MS);
}

/** Says it. What it answers takes it back. */
export function tell(
  words: string,
  how: Omit<Words, 'words'> & { as?: NoticeKind } = {}
): () => void {
  const { as: kind = 'said', ...rest } = how;
  made += 1;
  const notice: Notice = {
    ...rest,
    id: made,
    kind,
    words,
    leftMs: showFor(kind, { words, ...rest }),
    over: howManyLayers(),
    going: false,
  };
  set({ ...now, [kind]: notice });
  return () => putAway(notice);
}

/**
 * They are having another go at it, so what went wrong the last time is over.
 * Without this "That did not save" was still up next to "Saved.".
 */
export function tryingAgain(about: unknown) {
  const { bad } = now;
  if (bad?.about !== undefined && bad.about === about) {
    putAway(bad);
  }
}

/** Read again after being looked away from: never gone in the same moment. */
const LEAST_AGAIN_MS = 1500;

/** Its clock runs until this is called again. */
export function runClock(notice: Notice): () => void {
  if (notice.leftMs === Number.POSITIVE_INFINITY || notice.going) {
    return () => undefined;
  }
  const from = Date.now();
  const timer = setTimeout(() => putAway(notice), notice.leftMs);
  return () => {
    clearTimeout(timer);
    notice.leftMs = Math.max(
      LEAST_AGAIN_MS,
      notice.leftMs - (Date.now() - from)
    );
  };
}
