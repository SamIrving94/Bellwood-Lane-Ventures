'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useSyncExternalStore } from 'react';

/**
 * What is open over the page: a question, the Menu, Find. Back on a phone
 * closes the top one, as it does in every good app, and the page behind it
 * stays where it is.
 *
 * While anything is open there is one extra step in the browser's history,
 * with the page's own address. Back uses that step up, and we close the top
 * layer. Closed any other way, we take the step out again. A page opened from
 * a layer, by a link or by `openPage`, waits those few milliseconds, so Back
 * from there comes straight back here.
 */

type Layer = { close: () => void };
type Entry = { state: unknown; url: string };

const layers: Layer[] = [];

/** The extra step. Null when there is none. */
let step: {
  /** The page's address when it was put in, which is what Back lands on. */
  under: string;
  /** What it holds now: a filter in a sheet can change the address. */
  now: Entry;
} | null = null;
/** We are taking it out, and the browser has not done so yet. */
let removing = false;
/** A page is on its way, so what is still open goes with the old one. */
let leaving = false;
/** What waits for the step to be gone. */
let then: (() => void) | null = null;

/** Marks the step itself, in case somebody refreshes while it is there. */
const MARK = 'keptStep';

const address = () => window.location.href;
const pathOf = (url: string) => new URL(url).pathname;
const here = (): Entry => ({ state: window.history.state, url: address() });

// The browser's own methods. Next has put its own in front of them, and would
// take the step for another page.
const push = (state: unknown) =>
  History.prototype.pushState.call(window.history, state, '');
const put = ({ state, url }: Entry) =>
  History.prototype.replaceState.call(window.history, state, '', url);

/**
 * Coming back to a page, the browser scrolls it to where it was. When only
 * the step goes, the page has never left, and may be moving by itself.
 */
const scrolls = (how: ScrollRestoration) => {
  window.history.scrollRestoration = how;
};

function addStep() {
  scrolls('manual');
  push({ ...window.history.state, [MARK]: true });
  scrolls('auto');
  step = { under: address(), now: here() };
}

function removeStep() {
  if (step && !removing) {
    removing = true;
    step.now = here();
    window.history.back();
  }
}

/** Puts the step in or takes it out, to match what is open. */
function settle() {
  if (leaving) {
    return;
  }
  if (layers.length === 0) {
    removeStep();
  } else if (step === null) {
    addStep();
  }
}

const watchers = new Set<() => void>();
let settling = false;
/** One closing and the next one opening is one change, not two. */
function changed() {
  for (const watcher of watchers) {
    watcher();
  }
  if (!settling) {
    settling = true;
    queueMicrotask(() => {
      settling = false;
      settle();
    });
  }
}

/** A question can answer "close" with another question. Wait for it. */
const ANSWERED_MS = 60;

function onPop(e: PopStateEvent) {
  if (step === null) {
    return;
  }
  const { under, now } = step;
  const { [MARK]: _, ...state } = now.state as Record<string, unknown>;
  const ours = removing;
  step = null;
  removing = false;
  if (address() !== under) {
    // They went back further than the step, so this is another page.
    then = null;
    for (const layer of [...layers]) {
      layer.close();
    }
    return;
  }
  // The page has not changed, so Next has nothing to do.
  e.stopImmediatePropagation();
  scrolls('auto');
  if (now.url !== under) {
    put({ state, url: now.url });
  }
  if (!(ours || then)) {
    layers.at(-1)?.close();
  }
  then?.();
  then = null;
  setTimeout(settle, ANSWERED_MS);
}

/**
 * For what changes the address by itself: it runs once the step is gone, so
 * straight away when nothing was open.
 */
export function onceClosed(work: () => void) {
  if (step === null) {
    work();
  } else {
    then = work;
    removeStep();
  }
}

type Router = Pick<ReturnType<typeof useRouter>, 'push' | 'replace'>;
let router: Router | null = null;

/**
 * Opens a page from code. Use it instead of the router's own `push`, which
 * knows nothing of what is open. `instead` is for a page that Back should
 * skip, like the router's `replace`.
 */
export function openPage(href: string, { instead = false } = {}) {
  const go = () => {
    if (!router) {
      window.location.assign(href);
    } else if (instead) {
      router.replace(href);
    } else {
      router.push(href);
    }
  };
  leaving = step !== null;
  onceClosed(go);
}

/** A tap on a link in a layer. A download, or a new tab, is not a page. */
function onLink(e: MouseEvent) {
  const link = e.target instanceof Element && e.target.closest('a');
  const plain =
    e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
  if (
    step === null ||
    !(link && plain && navigator.onLine) ||
    e.defaultPrevented ||
    link.target ||
    link.hasAttribute('download') ||
    link.origin !== window.location.origin
  ) {
    return;
  }
  e.preventDefault();
  openPage(link.pathname + link.search + link.hash);
}

/** Another page, or the same one with another filter. */
function pageChanged() {
  leaving = false;
  if (step && address() !== step.now.url) {
    const same = pathOf(address()) === pathOf(step.now.url);
    // On its way out, the step hands the new address to the page under it.
    // A page that took its place needs no step, unless something is open.
    step = same || removing ? { ...step, now: here() } : null;
  }
  changed();
}

/** Drawn once, round every page. */
export function Layers() {
  const now = useRouter();
  const page = `${usePathname()}?${useSearchParams()}`;
  useEffect(() => {
    router = now;
    return () => {
      router = null;
    };
  }, [now]);
  useEffect(() => {
    // Before Next hears about it.
    window.addEventListener('popstate', onPop, true);
    window.addEventListener('click', onLink, true);
    // Refreshed with something open: nothing is now, so the step goes.
    if (step === null && window.history.state?.[MARK]) {
      step = { under: address(), now: here() };
      removeStep();
    }
    return () => {
      window.removeEventListener('popstate', onPop, true);
      window.removeEventListener('click', onLink, true);
    };
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another page is what it is about
  useEffect(pageChanged, [page]);
  return null;
}

/** For anything that opens over the page. */
export function useLayer(open: boolean, close: () => void) {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  }, [close]);
  useEffect(() => {
    if (!open) {
      return;
    }
    const layer = { close: () => latest.current() };
    layers.push(layer);
    leaving = false;
    changed();
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      changed();
    };
  }, [open]);
}

const watch = (watcher: () => void) => {
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
};

/** How many are open. */
export const howManyLayers = () => layers.length;
export const useLayers = () =>
  useSyncExternalStore(watch, howManyLayers, () => 0);
