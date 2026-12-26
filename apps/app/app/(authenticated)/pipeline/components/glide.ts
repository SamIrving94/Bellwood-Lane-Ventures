import { flushSync } from 'react-dom';

/**
 * Moves the board's cards to where they now belong, so an eye can follow
 * them: cards in a column close up, and one that changed column flies there.
 * Every card is marked `data-card`, and every column `data-stage`.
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

type Spot = { box: DOMRect; column: string | undefined };

const measure = (root: HTMLElement) =>
  new Map<string, Spot>(
    cardsIn(root).map((el) => [
      el.dataset.card ?? '',
      { box: el.getBoundingClientRect(), column: columnOf(el) },
    ])
  );

/**
 * A picture of a card that floats over the board. It stays inside the board,
 * so the card's own styles still reach it, but outside the columns, which
 * would cut it off at their edge.
 */
export function floatCard(root: HTMLElement, card: HTMLElement): HTMLElement {
  const box = card.getBoundingClientRect();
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
    if (!was) {
      continue;
    }
    const box = card.getBoundingClientRect();
    if (was.column !== columnOf(card)) {
      const copy = floatCard(root, card);
      copy.style.transform = `translate(${was.box.left - box.left}px, ${was.box.top - box.top}px)`;
      land(copy, card);
    } else if (Math.abs(was.box.top - box.top) > 1) {
      card.animate(
        [
          { transform: `translateY(${was.box.top - box.top}px)` },
          { transform: 'none' },
        ],
        { duration: MS, easing: EASE }
      );
    }
  }
}
