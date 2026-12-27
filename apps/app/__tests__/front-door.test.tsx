import { accountPage, elements, onThePage } from '@repo/auth/look';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import SignInPage from '../app/(unauthenticated)/sign-in/[[...sign-in]]/page';
import SignUpPage from '../app/(unauthenticated)/sign-up/[[...sign-up]]/page';

// Clerk's box is not here yet: what the page shows until it is.
const { NotYet } = vi.hoisted(() => ({
  NotYet: ({ fallback }: { fallback?: ReactNode }) => fallback,
}));
vi.mock('@repo/auth/components/sign-in', () => ({ SignIn: NotYet }));
vi.mock('@repo/auth/components/sign-up', () => ({ SignUp: NotYet }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('signing in', () => {
  test.each([
    ['Sign in', SignInPage],
    ['Create your account', SignUpPage],
  ])('"%s" is there before the box is', (name, Page) => {
    render(<Page />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name })).toBeDefined();
  });

  test('a box that never comes says so, with a way on', () => {
    vi.useFakeTimers();
    render(<SignInPage />);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    act(() => vi.advanceTimersByTime(12_000));
    expect(
      screen.getByRole('heading', { level: 1, name: 'This did not load' })
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeDefined();
  });
});

const BUTTONS = /button|actions|menu/i;
const THEIRS = /--(accent|border)\)/;

describe("the look of Clerk's parts", () => {
  const parts: Record<string, unknown>[] = [
    { ...elements },
    { ...onThePage.elements },
    { ...accountPage.elements },
  ];
  const all = parts.flatMap((p) => Object.entries(p));

  test('is styles, never class names, which do nothing there', () => {
    for (const [part, style] of all) {
      expect(typeof style, part).toBe('object');
    }
  });

  test('leaves alone the two colours a Clerk button has of its own', () => {
    const buttons = all.filter(([part]) => BUTTONS.test(part));
    expect(buttons.length).toBeGreaterThan(8);
    for (const [part, style] of buttons) {
      expect(JSON.stringify(style), part).not.toMatch(THEIRS);
    }
  });
});
