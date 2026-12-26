import type { DealStatus } from '@repo/database/generated/client';
import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useRef,
  useState,
} from 'react';
import { floatCard } from '../../components/glide';

/**
 * Drags a card to another column with a mouse. A thumb scrolls instead, and
 * a keyboard has "Move" in the card's own menu, so nothing needs a drag.
 */

/** Less than this is a click with an unsteady hand. */
const START_PX = 6;
/** Near this edge of the board, the board slides along. */
const EDGE_PX = 56;
const SLIDE_PX = 14;

export type Held = { id: string; copy: HTMLElement };

type Drop = (held: Held, to: DealStatus | null) => void;

export function useDrag(root: RefObject<HTMLElement | null>, onDrop: Drop) {
  const [held, setHeld] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>, id: string) => {
    const board = root.current;
    const onButton = (e.target as HTMLElement).closest('button');
    if (e.pointerType !== 'mouse' || e.button !== 0 || onButton || !board) {
      return;
    }
    const card = e.currentTarget;
    const from = { x: e.clientX, y: e.clientY };
    const slider = card.closest<HTMLElement>('[data-slider]');
    let copy: HTMLElement | null = null;
    let at = from;
    let frame = 0;

    const follow = () => {
      if (!copy) {
        return;
      }
      copy.style.transform = `translate(${at.x - from.x}px, ${at.y - from.y}px)`;
      const column = document
        .elementFromPoint(at.x, at.y)
        ?.closest<HTMLElement>('[data-stage]');
      setOver(column?.dataset.stage ?? null);
    };
    const slide = () => {
      const edge = slider?.getBoundingClientRect();
      if (slider && edge) {
        const by =
          Number(at.x > edge.right - EDGE_PX) -
          Number(at.x < edge.left + EDGE_PX);
        if (by !== 0) {
          slider.scrollBy({ left: by * SLIDE_PX, behavior: 'instant' });
          follow();
        }
      }
      frame = requestAnimationFrame(slide);
    };
    const onMove = (ev: PointerEvent) => {
      at = { x: ev.clientX, y: ev.clientY };
      if (!copy) {
        if (Math.hypot(at.x - from.x, at.y - from.y) < START_PX) {
          return;
        }
        copy = floatCard(board, card);
        copy.dataset.lifted = '';
        document.documentElement.dataset.dragging = '';
        setHeld(id);
        frame = requestAnimationFrame(slide);
      }
      follow();
    };
    const finish = (to: DealStatus | null) => {
      stop();
      if (!copy) {
        return;
      }
      cancelAnimationFrame(frame);
      delete document.documentElement.dataset.dragging;
      // The click that ends a drag is not a click on the link under it.
      const swallow = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, true));
      setHeld(null);
      setOver(null);
      drop.current({ id, copy }, to);
    };
    const onUp = () => {
      const column = document
        .elementFromPoint(at.x, at.y)
        ?.closest<HTMLElement>('[data-stage]');
      finish((column?.dataset.stage as DealStatus | undefined) ?? null);
    };
    const onCancel = () => finish(null);
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        finish(null);
      }
    };
    const stop = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
      window.removeEventListener('keydown', onKey, true);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onCancel);
    window.addEventListener('keydown', onKey, true);
  };

  return { held, over, onPointerDown };
}
