import type { SheetSeller } from './seller-sheet';

/**
 * The call that has not been written down yet. A phone may throw the app away
 * while someone is talking, so "How did it go?" has to be there when they come
 * back to it. Kept on the phone itself, and for two hours at most.
 */

const KEY = 'kept.call';
const LASTS_MS = 2 * 60 * 60 * 1000;

export type UnfinishedCall = { seller: SheetSeller; at: number };

export function rememberCall(seller: SheetSeller, now = Date.now()): void {
  // A card carries more than this, and what a seller wrote is not kept.
  const { dealId, first, phone, keep, waiting, tries, laterToday, job } =
    seller;
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        seller: { dealId, first, phone, keep, waiting, tries, laterToday, job },
        at: now,
      } satisfies UnfinishedCall)
    );
  } catch {
    // Storage is off: the question is still on screen, just not kept.
  }
}

export function forgetCall(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}

export function unfinishedCall(now = Date.now()): UnfinishedCall | null {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (typeof kept?.seller?.dealId === 'string' && now - kept.at < LASTS_MS) {
      return kept as UnfinishedCall;
    }
  } catch {
    // Not ours, or not readable.
  }
  forgetCall();
  return null;
}
