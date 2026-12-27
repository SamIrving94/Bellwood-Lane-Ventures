import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * Every page and layout behind the sign-in asks who you are before it reads
 * anything (lib/signed-in.ts says why). The gate in middleware.ts does it
 * first; this is for the day a request gets round the gate.
 */
const APP = join(__dirname, '../app');
const GROUPS = ['(authenticated)', '(marketing-view)'];

const ASKS =
  /\b(signedInOnly|requireFounder|getFounderSession|isFounder|getDashboardRole|currentUser|auth)\(\)/;

/** Bot protection. It reads nothing of ours, so it may come first. */
const BEFORE = /^await secure\(/;

const drawn = GROUPS.flatMap((group) =>
  readdirSync(join(APP, group), { recursive: true, encoding: 'utf8' })
    .filter((file) => /(^|\/)(page|layout|template|default)\.tsx$/.test(file))
    .map((file) => `${group}/${file}`)
);

/** What Next calls: the page itself, and what makes its title. */
const calledByNext = (source: ts.SourceFile) => {
  const found = new Map<string, ts.Node>();
  let main = '';
  for (const node of source.statements) {
    const exported =
      ts.canHaveModifiers(node) &&
      ts
        .getModifiers(node)
        ?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
    if (ts.isFunctionDeclaration(node) && node.name) {
      found.set(node.name.text, node);
      main = exported ? node.name.text : main;
    }
    if (ts.isVariableStatement(node)) {
      for (const one of node.declarationList.declarations) {
        found.set(one.name.getText(source), one);
      }
    }
    if (ts.isExportAssignment(node)) {
      main = node.expression.getText(source);
    }
  }
  return [main, 'generateMetadata'].flatMap((name) => {
    const node = found.get(name);
    return node ? [{ name, node }] : [];
  });
};

/** The first thing it waits for, in the order it is written. */
const firstWait = (node: ts.Node, source: ts.SourceFile): string => {
  let first = '';
  const look = (child: ts.Node) => {
    if (first) {
      return;
    }
    if (ts.isAwaitExpression(child)) {
      const text = child.getText(source);
      if (!BEFORE.test(text)) {
        first = text;
        return;
      }
    }
    ts.forEachChild(child, look);
  };
  look(node);
  return first;
};

describe('the second lock', () => {
  it('looks at every page and layout', () => {
    expect(drawn.length).toBeGreaterThan(55);
    expect(drawn).toContain('(authenticated)/inbox/layout.tsx');
  });

  it.each(drawn)('%s asks who you are before it reads anything', (file) => {
    const source = ts.createSourceFile(
      file,
      readFileSync(join(APP, file), 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    );
    const parts = calledByNext(source);
    expect(parts.length).toBeGreaterThan(0);
    for (const { name, node } of parts) {
      expect(`${name}: ${firstWait(node, source)}`).toMatch(ASKS);
    }
  });
});
