import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { openNext } from './open-next';

const load = createRequire(import.meta.url);
const mend = load('../next-lost-save.cjs') as (code: string) => string;
const where = load.resolve(
  'next/dist/client/components/app-router-instance.js'
);
const types = load(
  'next/dist/client/components/router-reducer/router-reducer-types'
) as Record<
  'ACTION_REFRESH' | 'ACTION_NAVIGATE' | 'ACTION_SERVER_ACTION',
  string
>;
const READ_AGAIN = types.ACTION_REFRESH;
const OPEN = types.ACTION_NAVIGATE;
const SAVE = types.ACTION_SERVER_ACTION;

type Queue = {
  state: string;
  action: (state: string, payload: { type: string; what: string }) => unknown;
  dispatch: (
    payload: { type: string; what: string },
    show: (page: unknown) => void
  ) => void;
};

/** Next's own queue, with somebody on the "list" page. */
function queueFrom(change: (code: string) => string) {
  const { createMutableActionQueue } = openNext(where, (file, code) =>
    file === where ? change(code) : code
  ) as { createMutableActionQueue: (at: string, hooks: null) => Queue };
  const queue = createMutableActionQueue('list', null);
  const sent: string[] = [];
  const ends: Record<string, { done: () => void; fail: () => void }> = {};
  queue.action = (at, { type, what }) =>
    new Promise((resolve, reject) => {
      sent.push(what);
      ends[what] = {
        done: () => resolve(type === OPEN ? what : at),
        fail: () => reject(new Error('No answer.')),
      };
    });
  return {
    queue,
    sent,
    ask: (type: string, what: string) =>
      queue.dispatch({ type, what }, (page) => {
        // React's part: it waits for the page, and hears when it fails.
        Promise.resolve(page).catch(() => undefined);
      }),
    end: async (what: string, how: 'done' | 'fail' = 'done') => {
      ends[what][how]();
      await new Promise((wait) => setTimeout(wait));
    },
  };
}

/** The list is being read again. They press Pass: the next home, and a save. */
async function passWhileReading(change: (code: string) => string) {
  const { ask, end, sent } = queueFrom(change);
  ask(READ_AGAIN, 'list again');
  ask(OPEN, 'next home');
  ask(SAVE, 'passed');
  await end('list again');
  await end('next home');
  return sent;
}

/** They save, open another page, and only then does the save fail. */
async function failsAfterLeaving(change: (code: string) => string) {
  const { ask, end, queue, sent } = queueFrom(change);
  ask(SAVE, 'booked');
  ask(OPEN, 'inbox');
  await end('booked', 'fail');
  const tooSoon = sent.slice(2);
  await end('inbox');
  return { tooSoon, at: queue.state };
}

const asItIs = (code: string) => code;

// Without this a tap can save nothing, and say nothing. It only shows in a
// finished build.
describe('a save asked for as another page opens', () => {
  it('is still lost by this Next, so the mend is still needed', async () => {
    expect(await passWhileReading(asItIs)).toEqual(['list again', 'next home']);
    expect((await failsAfterLeaving(asItIs)).tooSoon).not.toEqual([]);
  });

  it('is sent once the page is there', async () => {
    expect(await passWhileReading(mend)).toEqual([
      'list again',
      'next home',
      'passed',
    ]);
  });

  it('does not end the turn of the page when it fails', async () => {
    expect(await failsAfterLeaving(mend)).toEqual({
      tooSoon: [],
      at: 'inbox',
    });
  });

  it('stops the build when Next has moved on', () => {
    expect(() => mend('something else')).toThrow('no longer fits');
  });
});
