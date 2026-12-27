import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openNext } from './open-next';

const load = createRequire(import.meta.url);
const { mend } = load('../next-lost-signal.cjs') as {
  mend: (code: string, file: string) => string;
};
const router = 'next/dist/client/components/router-reducer';
const reducer = load.resolve(`${router}/reducers/refresh-reducer.js`);
const TAKES = ['fetch-server-response.js', 'refresh-reducer.js'];

const open = (mended: boolean) =>
  openNext(reducer, (file, code) => {
    const name = file.split(/[\\/]/).pop() ?? '';
    return mended && TAKES.includes(name) ? mend(code, name) : code;
  }).refreshReducer as (state: unknown, action: unknown) => Promise<unknown>;

const conversation = {
  tree: ['', { children: ['inbox', { children: ['__PAGE__', {}] }] }],
  canonicalUrl: '/inbox/seller/1',
  cache: { rsc: 'the messages', parallelRoutes: new Map() },
  pushRef: { pendingPush: false, mpaNavigation: false },
  focusAndScrollRef: {},
  nextUrl: null,
};
const readAgain = (mended: boolean) =>
  open(mended)(conversation, { origin: 'https://kept.test' });
/** Next is about to throw the page away and open it afresh. */
const opensAfresh = { pushRef: { mpaNavigation: true } };

beforeEach(() => {
  vi.stubGlobal('location', { origin: 'https://kept.test' });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const noSignal = () =>
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Load failed')));
const answers = (status: number) =>
  vi.stubGlobal('fetch', async () => {
    const res = new Response('<html>', {
      status,
      headers: { 'content-type': 'text/html' },
    });
    Object.defineProperty(res, 'url', {
      value: 'https://kept.test/inbox/seller/1',
    });
    return res;
  });

// Without this, an open conversation is swapped for "No internet" within 20
// seconds of losing the signal. It only shows in a finished build.
describe('the page you are reading, when it cannot be read again', () => {
  it('is still thrown away by this Next, so the fix is still needed', async () => {
    noSignal();
    expect(await readAgain(false)).toMatchObject(opensAfresh);
  });

  it('stays as it is with no signal', async () => {
    noSignal();
    expect(await readAgain(true)).toBe(conversation);
  });

  it('stays as it is when the server has fallen over', async () => {
    answers(504);
    expect(await readAgain(true)).toBe(conversation);
  });

  it('is still opened afresh when the server says so, as when signed out', async () => {
    answers(200);
    expect(await readAgain(true)).toMatchObject(opensAfresh);
  });

  it('stops the build when Next has moved on', () => {
    for (const file of TAKES) {
      expect(() => mend('something else', file)).toThrow('no longer fits');
    }
  });
});
