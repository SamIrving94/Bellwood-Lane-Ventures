import { flushSync } from 'react-dom';

/**
 * Moves cards to where they now belong, so an eye can follow them: the rest
 * close up, one that changed column on the board flies there, one that left
 * fades where it stood, and one that came back fades in. Every card is marked
 * `data-card`, and every column of the board `data-stage`.
 */

const MS = 240;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const still = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const cardsIn = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('[data-card]')].filter(
    (el) => el.offsetParent !== null
  );

const columnOf = (el: HTMLElement) =>
  el.closest<HTMLElement>('[data-stage]')?.dataset.stage;

type Spot = { el: HTMLElement; box: DOMRect; column: string | undefined };

const measure = (root: HTMLElement) =>
  new Map<string, Spot>(
    cardsIn(root).map((el) => [
      el.dataset.card ?? '',
      { el, box: el.getBoundingClientRect(), column: columnOf(el) },
    ])
  );

/**
 * A picture of a card that floats over the board. It stays inside the board,
 * so the card's own styles still reach it, but outside the columns, which
 * would cut it off at their edge.
 */
export function floatCard(
  root: HTMLElement,
  card: HTMLElement,
  box = card.getBoundingClientRect()
): HTMLElement {
  const from = root.getBoundingClientRect();
  const copy = document.createElement('div');
  const inside = card.cloneNode(true) as HTMLElement;
  for (const el of [inside, ...inside.querySelectorAll('[id]')]) {
    el.removeAttribute('id');
  }
  inside.removeAttribute('data-card');
  inside.removeAttribute('data-held');
  copy.append(inside);
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.dataset.float = '';
  Object.assign(copy.style, {
    left: `${box.left - from.left}px`,
    top: `${box.top - from.top}px`,
    width: `${box.width}px`,
  });
  root.append(copy);
  return copy;
}

/** Lands a floating card on the real one, then shows the real one. */
function land(copy: HTMLElement, card: HTMLElement) {
  const from = copy.getBoundingClientRect();
  const to = card.getBoundingClientRect();
  const now = new DOMMatrix(getComputedStyle(copy).transform);
  card.style.visibility = 'hidden';
  delete copy.dataset.lifted;
  const flight = copy.animate(
    [
      { transform: `translate(${now.e}px, ${now.f}px)` },
      {
        transform: `translate(${now.e + to.left - from.left}px, ${now.f + to.top - from.top}px)`,
      },
    ],
    { duration: MS, easing: EASE, fill: 'forwards' }
  );
  const done = () => {
    card.style.visibility = '';
    copy.remove();
  };
  flight.finished.then(done, done);
}

const LEAVE_MS = 160;

/** One that is gone from the page, fading where it was. */
function leave(root: HTMLElement, was: Spot) {
  const copy = floatCard(root, was.el, was.box);
  const fade = copy.animate(
    { opacity: [1, 0], transform: ['none', 'scale(0.97)'] },
    { duration: LEAVE_MS, easing: EASE, fill: 'forwards' }
  );
  const done = () => copy.remove();
  fade.finished.then(done, done);
}

/**
 * `change` is what moves them. `held` is the card in somebody's hand: it
 * lands wherever the change put it, or goes back where it came from.
 */
export function glide(
  root: HTMLElement | null,
  change: () => void,
  held?: { id: string; copy: HTMLElement }
) {
  if (!root || still()) {
    held?.copy.remove();
    change();
    return;
  }
  const before = measure(root);
  flushSync(change);
  for (const card of cardsIn(root)) {
    const id = card.dataset.card ?? '';
    if (held?.id === id) {
      land(held.copy, card);
      continue;
    }
    const was = before.get(id);
    before.delete(id);
    if (!was) {
      card.animate(
        { opacity: [0, 1], transform: ['scale(0.97)', 'none'] },
        { duration: MS, easing: EASE }
      );
      continue;
    }
    const box = card.getBoundingClientRect();
    const x = was.box.left - box.left;
    const y = was.box.top - box.top;
    if (was.column !== columnOf(card)) {
      const copy = floatCard(root, card);
      copy.style.transform = `translate(${x}px, ${y}px)`;
      land(copy, card);
    } else if (Math.abs(x) > 1 || Math.abs(y) > 1) {
      card.animate(
        { transform: [`translate(${x}px, ${y}px)`, 'none'] },
        { duration: MS, easing: EASE }
      );
    }
  }
  for (const [id, was] of before) {
    if (id !== held?.id) {
      leave(root, was);
    }
  }
}
