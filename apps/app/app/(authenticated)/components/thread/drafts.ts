'use client';

import { useSyncExternalStore } from 'react';
import { phoneStore } from '../phone-store';

/**
 * What is in the box and not sent yet. It waits on the phone, so going to
 * check something and coming back finds the words where they were.
 */

export type Way = 'text' | 'email' | 'whatsapp' | 'note';

export type Draft = {
  /** Null until they pick one: then the page chooses. */
  way: Way | null;
  body: string;
  /** Null until they change it. */
  subject: string | null;
  at: number;
};

const EMPTY: Draft = { way: null, body: '', subject: null, at: 0 };

/** A half-written message from weeks ago helps nobody. */
const KEEP_MS = 14 * 24 * 60 * 60 * 1000;

const store = phoneStore<Draft>('kept.drafts', (d) =>
  d.body.trim() && Date.now() - d.at < KEEP_MS ? d : null
);

export const useDraft = (path: string): Draft =>
  useSyncExternalStore(
    store.watch,
    () => store.get(path) ?? EMPTY,
    () => EMPTY
  );

export const writeDraft = (path: string, next: Partial<Draft>) =>
  store.set(path, {
    ...(store.get(path) ?? EMPTY),
    ...next,
    at: Date.now(),
  });

/** Sent, or taken back. The way they were writing stays as it was. */
export const clearDraft = (path: string) =>
  writeDraft(path, { ...EMPTY, way: store.get(path)?.way ?? null });
