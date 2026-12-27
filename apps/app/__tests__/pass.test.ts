import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attempt } from '../app/(authenticated)/components/saving';

/** What Clerk leaves on the window, as far as we use it. */
const signIn = (getToken: () => Promise<unknown>) =>
  vi.stubGlobal('Clerk', { session: { getToken } });

const save = vi.fn(async () => ({ ok: true }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('navigator', { onLine: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  save.mockClear();
});

// After a phone call the sign-in pass has run out, and a save sent with the
// old one is turned away.
describe('the first tap after being away', () => {
  it('waits for a new pass, then saves', async () => {
    let renewed: (pass: string) => void = () => undefined;
    signIn(
      () =>
        new Promise((done) => {
          renewed = done;
        })
    );
    const saving = attempt(save);
    await vi.advanceTimersByTimeAsync(500);
    expect(save).not.toHaveBeenCalled();
    renewed('a new pass');
    expect(await saving).toEqual({ ok: true });
  });

  it('still saves when sign-in does not answer, or says no', async () => {
    signIn(() => new Promise(() => undefined));
    const saving = attempt(save);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await saving).toEqual({ ok: true });
    signIn(() => Promise.reject(new Error('down')));
    expect(await attempt(save)).toEqual({ ok: true });
  });

  it('does not wait with no internet: the tap says so at once', async () => {
    const getToken = vi.fn(() => new Promise(() => undefined));
    signIn(getToken);
    vi.stubGlobal('navigator', { onLine: false });
    save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await attempt(save)).toMatchObject({
      ok: false,
      error: expect.stringContaining('No internet'),
    });
    expect(getToken).not.toHaveBeenCalled();
  });
});
