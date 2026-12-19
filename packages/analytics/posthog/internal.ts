/**
 * "Don't count this browser": the switch the Kept team turns on in their own
 * browsers at /internal on the public site, so their visits and test
 * enquiries stop showing up as customers.
 *
 * Why a switch on the device. PostHog on the public site keeps its visitor id
 * in memory only and records no IP (apps/web/app/layout.tsx), so it cannot
 * recognise anyone, the team included, and its test-account filter has
 * nothing to match on. A flag the browser keeps is the only thing that can.
 *
 * What it does. Every PostHog event from a flagged browser carries
 * `internal_traffic: true`, and the project's test-account filter leaves
 * those events out. They still arrive, so tracking can be checked by turning
 * the filter off. Funnel events and leads are not sent to Google or Meta at
 * all (canSend in apps/web/components/cookie-consent.tsx), so a test enquiry
 * is never reported to the ad platforms as a lead.
 *
 * Storage. One localStorage key, written only when someone presses the
 * button on /internal. Every other visitor's browser is read, never written,
 * so the privacy notice's "nothing stored on your device" still holds for
 * them.
 */

export const INTERNAL_KEY = 'kept-internal-visitor';

/** The event property the PostHog test-account filter excludes. */
export const INTERNAL_PROPERTY = 'internal_traffic';

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const browserStorage = (): KeyValueStore | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    // Some browsers throw on the mere access when storage is blocked.
    return null;
  }
};

/** True when this browser has been switched to "don't count". */
export const isInternalVisitor = (
  store: KeyValueStore | null = browserStorage()
): boolean => {
  try {
    return store?.getItem(INTERNAL_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Turn the switch on or off for this browser. Returns whether it held: false
 * when storage is blocked (a private window, say), so the page can say so
 * rather than show a switch that resets on the next visit.
 */
export const setInternalVisitor = (
  on: boolean,
  store: KeyValueStore | null = browserStorage()
): boolean => {
  if (!store) {
    return false;
  }
  try {
    if (on) {
      store.setItem(INTERNAL_KEY, '1');
    } else {
      store.removeItem(INTERNAL_KEY);
    }
    return isInternalVisitor(store) === on;
  } catch {
    return false;
  }
};
