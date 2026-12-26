import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

/**
 * Opens one of Next's files, and the ones it needs, outside a browser. `mend`
 * is given each file on the way in, so it can be run as it is or with a fix.
 */
export function openNext(
  path: string,
  mend: (file: string, code: string) => string,
  seen = new Map<string, Record<string, unknown>>()
): Record<string, unknown> {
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
    return seen.get(next) ?? openNext(next, mend, seen);
  };
  new Function(
    'require',
    'module',
    'exports',
    mend(path, readFileSync(path, 'utf8'))
  )(need, made, made.exports);
  seen.set(path, made.exports);
  return made.exports;
}
