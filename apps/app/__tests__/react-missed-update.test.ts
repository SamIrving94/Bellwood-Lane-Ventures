import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const load = createRequire(import.meta.url);
const repair = load('../react-missed-update.cjs') as (code: string) => string;
const react = readFileSync(
  load.resolve(
    'next/dist/compiled/react-dom/cjs/react-dom-client.production.js'
  ),
  'utf8'
);

// Without this fix a tap can save, or open a page, while the screen stays as
// it was. It only shows in a finished build, so nothing else here would catch
// a Next bump that loses it.
describe('the fix for taps that look dead', () => {
  it('fits the React inside our Next', () => {
    const fixed = repair(react);
    expect(fixed).toContain(
      '? 0 === (executionContext & 2) ? prepareFreshStack(root, 0) : (workInProgressRootPingedLanes |= pingedLanes)'
    );
    expect(fixed).not.toContain('&& prepareFreshStack(root, 0)');
  });

  it('stops the build when React has moved on', () => {
    expect(() => repair('something else')).toThrow('16.3 or later');
  });
});
