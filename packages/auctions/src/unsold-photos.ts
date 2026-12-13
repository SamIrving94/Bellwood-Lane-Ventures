/**
 * Which unsold lots get their photos read this morning.
 *
 * Founder, 13 Dec 2026: the condition reader saw one photo (the front of
 * the house, which says little about the kitchen) and should read them
 * all. Auction House UK lot pages carry 10 to 30 photos, so the reader is
 * sent up to ten of them, spread across the gallery.
 *
 * Each read is one model call with up to ten pictures, so only homes on
 * the "Worth a call" list are read, a few a morning, each ONCE. A read
 * that failed (page down, model down) is tried again on a later morning,
 * up to MAX_ATTEMPTS. A page with no photos is not tried again.
 *
 * Clive Emson lots are not read: its robots.txt asks for ten seconds
 * between requests, and its lot pages were already opened once for the
 * address. Pure, so the choice is tested without a network.
 */

import type { VisualAssessment } from './types';
import type { RankedUnsoldHome } from './unsold-rank';

/** Homes read per morning. Each is one model call with up to ten photos. */
export const PHOTO_READS_PER_RUN = 6;
/** A failed read is tried again on later mornings, this many times in all. */
export const PHOTO_READ_MAX_ATTEMPTS = 3;

export interface PhotoReadCandidateLot {
  id: string;
  sourceHouse: string;
  lotUrl: string;
  address: string;
}

export interface ExistingPhotoRead {
  subjectId: string;
  /** "read" | "no_photos" | "failed" */
  outcome: string;
  attempts: number;
}

export interface PhotoReadPlan {
  /** Lots to read now, best first. */
  toRead: PhotoReadCandidateLot[];
  /** Worth a call and still unread, left for a later morning. */
  waiting: number;
}

export function planUnsoldPhotoReads(input: {
  lots: readonly PhotoReadCandidateLot[];
  ranked: ReadonlyMap<string, RankedUnsoldHome>;
  reads: readonly ExistingPhotoRead[];
  /** Lots whose page has been taken down: no photos to read. */
  pageGone: ReadonlySet<string>;
  max?: number;
}): PhotoReadPlan {
  const max = input.max ?? PHOTO_READS_PER_RUN;
  const readByLot = new Map(input.reads.map((r) => [r.subjectId, r]));
  const due = input.lots
    .filter((lot) => {
      const entry = input.ranked.get(lot.id);
      if (!entry?.rank.worthACall) {
        return false;
      }
      if (
        lot.sourceHouse !== 'auction_house_uk' ||
        input.pageGone.has(lot.id)
      ) {
        return false;
      }
      const read = readByLot.get(lot.id);
      return (
        !read ||
        (read.outcome === 'failed' && read.attempts < PHOTO_READ_MAX_ATTEMPTS)
      );
    })
    .sort(
      (a, b) =>
        (input.ranked.get(b.id)?.rank.score ?? 0) -
        (input.ranked.get(a.id)?.rank.score ?? 0)
    );
  return { toRead: due.slice(0, max), waiting: Math.max(0, due.length - max) };
}

export type PhotoReadOutcome = 'read' | 'no_photos' | 'failed';

/**
 * The PhotoConditionRead columns for one try, from the reader's answer.
 * Shared by the morning job and the viewing button, so both store the
 * same thing. `attempts` is left to the caller.
 */
export function photoReadFields(
  assessment: VisualAssessment | null,
  photosFound: number,
  outcome: PhotoReadOutcome = assessment ? 'read' : 'failed'
) {
  return {
    outcome,
    condition: assessment?.condition ?? null,
    conditionScore: assessment?.conditionScore ?? null,
    flags: assessment?.flags ?? [],
    rationale: assessment?.rationale ?? null,
    confidence: assessment?.confidence ?? null,
    photosRead: assessment?.photoCount ?? 0,
    photosFound,
    modelUsed: assessment?.modelUsed ?? null,
    readAt: new Date(),
  };
}
