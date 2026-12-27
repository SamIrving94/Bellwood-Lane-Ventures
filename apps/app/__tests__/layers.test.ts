import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Back closes what is open on top. jsdom has a real history, so this is the
 * same walk a phone does: one extra step while something is open, and none
 * left behind.
 */

const router = { push: vi.fn(), replace: vi.fn() };
let path = '/leads';
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => path,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const pause = (ms = 90) =>
  act(() => new Promise<void>((done) => setTimeout(done, ms)));

const start = async () => {
  vi.resetModules();
  const layers = await import('../app/(authenticated)/components/layers');
  const page = renderHook(() => layers.Layers());
  const next = vi.fn();
  // Next listens too, after us.
  window.addEventListener('popstate', next);
  stops.push(() => window.removeEventListener('popstate', next));
  return { ...layers, page, next };
};
const stops: (() => void)[] = [];

beforeEach(() => {
  router.push.mockClear();
  router.replace.mockClear();
  window.history.pushState({ __NA: true }, '', '/pipeline');
  window.history.pushState({ __NA: true }, '', '/leads');
  path = '/leads';
});
afterEach(async () => {
  cleanup();
  await pause();
  for (const stop of stops.splice(0)) {
    stop();
  }
});

describe('Back, with something open over the page', () => {
  it('closes it, and Next is never told', async () => {
    const { useLayer, next } = await start();
    const steps = window.history.length;
    const close = vi.fn();
    const layer = renderHook(({ open }) => useLayer(open, close), {
      initialProps: { open: true },
    });
    await pause(10);
    expect(window.history.length).toBe(steps + 1);
    window.history.back();
    await pause(20);
    expect(close).toHaveBeenCalledTimes(1);
    layer.rerender({ open: false });
    await pause();
    expect(window.location.pathname).toBe('/leads');
    expect(next).not.toHaveBeenCalled();
    window.history.back();
    await pause();
    expect(window.location.pathname).toBe('/pipeline');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('leaves no step behind when it is closed by a button', async () => {
    const { useLayer } = await start();
    const layer = renderHook(({ open }) => useLayer(open, () => undefined), {
      initialProps: { open: true },
    });
    await pause(10);
    layer.rerender({ open: false });
    await pause();
    window.history.back();
    await pause();
    expect(window.location.pathname).toBe('/pipeline');
  });

  it('closes the top one first, and asks again when that says no', async () => {
    const { useLayer } = await start();
    const form = vi.fn();
    const question = vi.fn();
    renderHook(() => useLayer(true, form));
    const top = renderHook(({ open }) => useLayer(open, question), {
      initialProps: { open: true },
    });
    await pause(10);
    window.history.back();
    await pause(20);
    top.rerender({ open: false });
    await pause();
    expect(question).toHaveBeenCalledTimes(1);
    expect(form).not.toHaveBeenCalled();
    window.history.back();
    await pause();
    expect(form).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe('/leads');
  });

  it('opens a page only once the step is gone', async () => {
    const { useLayer, openPage } = await start();
    renderHook(() => useLayer(true, () => undefined));
    await pause(10);
    openPage('/auctions');
    expect(router.push).not.toHaveBeenCalled();
    await pause();
    expect(router.push).toHaveBeenCalledWith('/auctions');
    expect(window.history.state).toEqual({ __NA: true });
  });

  it('opens a page at once when nothing is open', async () => {
    const { openPage } = await start();
    openPage('/deals/abc', { instead: true });
    expect(router.replace).toHaveBeenCalledWith('/deals/abc');
  });

  it('gives the page the address a filter changed', async () => {
    const { useLayer, page } = await start();
    const layer = renderHook(({ open }) => useLayer(open, () => undefined), {
      initialProps: { open: true },
    });
    await pause(10);
    window.history.replaceState({ __NA: true }, '', '/leads?score=strong');
    page.rerender();
    layer.rerender({ open: false });
    await pause();
    expect(window.location.search).toBe('?score=strong');
    expect(window.history.state).toEqual({ __NA: true });
    window.history.back();
    await pause();
    expect(window.location.pathname).toBe('/pipeline');
  });

  it('takes the step out after a refresh with something open', async () => {
    window.history.pushState({ __NA: true, keptStep: true }, '');
    const { next } = await start();
    await pause();
    expect(window.history.state).toEqual({ __NA: true });
    expect(next).not.toHaveBeenCalled();
  });
});
