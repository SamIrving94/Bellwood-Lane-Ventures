import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const load = createRequire(import.meta.url);
const repair = load('../next-late-answer.cjs') as (code: string) => string;
const where = load.resolve(
  'next/dist/client/components/router-reducer/reducers/server-patch-reducer.js'
);
const code = readFileSync(where, 'utf8');

// Next's own file, run as it is or with our check added.
type Tree = [string | string[], Record<string, Tree>, null?, null?, boolean?];
type Shown = { tree: Tree; canonicalUrl: string; cache: Cache };
type Cache = { rsc: unknown; parallelRoutes: Map<string, Map<string, Cache>> };
/** Opens one of Next's files, and the ones it needs, outside a browser. */
function open(path: string, source: string, seen = new Map<string, unknown>()) {
  const made = { exports: {} as Record<string, unknown> };
  seen.set(path, made.exports);
  const near = createRequire(path);
  const need = (name: string): unknown => {
    if (name.startsWith('react-server-dom')) {
      return {}; // only there once the app is built, and never called here
    }
    if (!name.startsWith('.')) {
      return near(name);
    }
    const next = near.resolve(name);
    return seen.get(next) ?? open(next, readFileSync(next, 'utf8'), seen);
  };
  new Function('require', 'module', 'exports', source)(
    need,
    made,
    made.exports
  );
  seen.set(path, made.exports);
  return made.exports;
}

const reducerFrom = (source: string) =>
  open(where, source).serverPatchReducer as (
    state: unknown,
    action: unknown
  ) => Shown;

const page = (name: string): Tree => [name, {}];
const seller = (id: string): Tree => [
  ['id', id, 'd'],
  { children: page('__PAGE__') },
];
const inbox = (inside: Tree): Tree => [
  '',
  { children: ['inbox', { children: inside }] },
  null,
  null,
  true, // the outermost layout is here
];
const node = (children?: [string, Map<string, Cache>][]): Cache => ({
  rsc: 'drawn',
  parallelRoutes: new Map(children),
});

/** One seller was opened, then the address moved on, then the answer came. */
function lateAnswer(source: string, nowOn: Tree, askedFrom: Tree) {
  const state = {
    tree: nowOn,
    canonicalUrl: '/inbox',
    cache: node([
      ['children', new Map([['inbox', node([['children', new Map()]])]])],
    ]),
    pushRef: {},
    focusAndScrollRef: {},
    nextUrl: '/inbox',
  };
  return reducerFrom(source)(state, {
    previousTree: askedFrom,
    navigatedAt: 1,
    serverResponse: {
      flightData: [
        {
          segmentPath: ['children', 'inbox', 'children', ['id', 'first', 'd']],
          tree: seller('first'),
          seedData: [['id', 'first', 'd'], 'the first seller', {}, null],
          head: null,
          isRootRender: false,
        },
      ],
    },
  });
}

const onScreen = (shown: Shown) => shown.tree[1].children[1].children[0];
const kept = (shown: Shown) =>
  shown.cache.parallelRoutes
    .get('children')
    ?.get('inbox')
    ?.parallelRoutes.get('children')
    ?.get('id|first|d')?.rsc;

// Without this, tapping one seller and then another shows the first one's
// messages under the second one's address. It only shows in a finished build.
describe('a page you have left', () => {
  it('still comes back by itself in this Next, so the check is still needed', () => {
    const shown = lateAnswer(
      code,
      inbox(seller('second')),
      inbox(seller('first'))
    );
    expect(onScreen(shown)).toEqual(['id', 'first', 'd']);
  });

  it('no longer takes over the page you are on', () => {
    const fixed = repair(code);
    const second = inbox(seller('second'));
    const other = lateAnswer(fixed, second, inbox(seller('first')));
    expect(other.tree).toBe(second);
    expect(other.canonicalUrl).toBe('/inbox');
    const list = inbox(page('__PAGE__'));
    expect(lateAnswer(fixed, list, inbox(seller('first'))).tree).toBe(list);
  });

  it('is kept, so opening it again is quick', () => {
    const shown = lateAnswer(
      repair(code),
      inbox(seller('second')),
      inbox(seller('first'))
    );
    expect(kept(shown)).toBe('the first seller');
  });

  it('shows as normal when you stayed', () => {
    const first = inbox(seller('first'));
    const shown = lateAnswer(repair(code), first, structuredClone(first));
    expect(onScreen(shown)).toEqual(['id', 'first', 'd']);
    expect(kept(shown)).toBe('the first seller');
  });

  it('stops the build when Next has moved on', () => {
    expect(() => repair('something else')).toThrow('no longer fits');
  });
});
