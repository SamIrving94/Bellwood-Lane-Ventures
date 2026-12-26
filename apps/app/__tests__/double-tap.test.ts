import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Two lots on a list. The first one leaves when it is tapped. */
const pressed: string[] = [];
const button = (name: string, extra = '') => {
  document.body.insertAdjacentHTML(
    'beforeend',
    `<button type="button" id="${name}" ${extra}><span>Pass</span></button>`
  );
  const made = document.getElementById(name) as HTMLElement;
  made.addEventListener('click', () => pressed.push(name));
  return made;
};
const tap = (on: Element, { x = 100, y = 400, detail = 1 } = {}) =>
  on.dispatchEvent(
    new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
      detail,
    })
  );
const wait = (ms: number) => vi.advanceTimersByTime(ms);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['performance', 'setTimeout'] });
  vi.resetModules();
  pressed.length = 0;
  document.body.innerHTML = '';
  const guard = await import('../app/(authenticated)/components/double-tap');
  renderHook(() => guard.DoubleTap());
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('a double tap', () => {
  it('does not press what took the place of the first', () => {
    tap(button('first'));
    document.getElementById('first')?.remove();
    const second = button('second');
    wait(120);
    // A thumb never lands on the very same spot.
    const went = tap(second.querySelector('span') as Element, { x: 110 });
    expect(pressed).toEqual(['first']);
    expect(went).toBe(false); // so a link does not open either
  });

  it('is over after a moment, or when it is somewhere else', () => {
    tap(button('first'));
    wait(360);
    tap(button('second'));
    wait(120);
    tap(button('third'), { y: 460 });
    expect(pressed).toEqual(['first', 'second', 'third']);
  });

  it('counts twice on the same button, and on one made to be tapped fast', () => {
    const same = button('switch');
    tap(same);
    wait(120);
    tap(same);
    wait(120);
    tap(button('next', 'data-again'));
    expect(pressed).toEqual(['switch', 'switch', 'next']);
  });

  it('leaves the keyboard, and a label pressing its box, alone', () => {
    tap(button('first'));
    wait(120);
    tap(button('by keyboard'), { detail: 0 });
    wait(1000);
    document.body.insertAdjacentHTML(
      'beforeend',
      '<label for="box">Buzz my phone</label><input type="checkbox" id="box" />'
    );
    const box = document.getElementById('box') as HTMLInputElement;
    tap(document.querySelector('label') as Element);
    expect(box.checked).toBe(true);
    expect(pressed).toEqual(['first', 'by keyboard']);
  });
});
