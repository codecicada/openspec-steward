/**
 * Watched failing: written against a stub returning `[]`, 9 of 15 went red.
 *
 * Archived changes and changes with no `design.md` are skipped by `index.mjs`,
 * not here; `smoke-bin.sh` covers that wiring.
 */
import { deepStrictEqual, match, strictEqual } from 'node:assert/strict';
import { test } from 'node:test';
import { checkSeamDeclaration } from './seam.mjs';

const PATH = 'openspec/changes/demo/design.md';

function check(text) {
  return checkSeamDeclaration({ path: PATH, text });
}

function design(decision) {
  return `# Design

## Context

Why.

## Decision

${decision}

## Consequences

None.
`;
}

test('scenario "Declared seam": a Seam line with a value passes', () => {
  deepStrictEqual(check(design('Seam: scripts/check-specs/index.mjs')), []);
});

test('the key may follow a list marker and is case-insensitive', () => {
  deepStrictEqual(check(design('- seam: `runAllChecks`')), []);
  deepStrictEqual(check(design('1. SEAM: the rules block')), []);
  deepStrictEqual(check(design('  * Seam: lib/tdd.mjs')), []);
});

test('scenario "No seam declared": a design without the line fails, naming the file', () => {
  const failures = check(design('We extend the checker.'));

  strictEqual(failures.length, 1);
  match(failures[0].what, /openspec\/changes\/demo\/design\.md/);
  match(failures[0].what, /no seam declaration/);
  match(failures[0].fix, /Seam: <module, file or interface>/);
  match(failures[0].fix, /Seam: none — <reason>/);
});

test('an empty file fails', () => {
  strictEqual(check('').length, 1);
});

test('prose that mentions a seam is not a declaration', () => {
  strictEqual(check(design('The seam is `index.mjs`. A **Seam:** in bold.')).length, 1);
});

test('scenario "Empty value": nothing after the colon fails, naming file and line', () => {
  const failures = check(design('Seam:'));

  strictEqual(failures.length, 1);
  match(failures[0].what, /design\.md:9/);
  match(failures[0].what, /empty/);
});

test('a value of separators only is empty', () => {
  strictEqual(check(design('Seam: — ')).length, 1);
  strictEqual(check(design('Seam:   ')).length, 1);
});

test('scenario "Declared twice": two lines give one finding', () => {
  const failures = check(design('Seam: a.mjs\n\nSeam: b.mjs'));

  strictEqual(failures.length, 1);
  match(failures[0].what, /2 seam declarations/);
});

test('scenario "No seam, with a reason": none with a reason passes', () => {
  deepStrictEqual(
    check(design('Seam: none — a new capability with no code to extend')),
    [],
  );
});

test('every separator the rule names is accepted after none', () => {
  for (const separator of ['—', '–', '-', ':']) {
    deepStrictEqual(check(design(`Seam: none ${separator} docs only`)), []);
  }
  deepStrictEqual(check(design('Seam: None: docs only')), []);
});

test('scenario "No seam, without a reason": a bare none fails', () => {
  const failures = check(design('Seam: none'));

  strictEqual(failures.length, 1);
  match(failures[0].what, /design\.md:9/);
  match(failures[0].what, /none gives no reason/);
});

test('none with a separator and no reason fails', () => {
  strictEqual(check(design('Seam: none —')).length, 1);
});

test('a value that starts with "none" as part of a word is a seam', () => {
  deepStrictEqual(check(design('Seam: nonesuch.mjs')), []);
});

test('scenario "Example in a code fence": a fenced line is not a declaration', () => {
  const failures = check(design('```\nSeam: example.mjs\n```'));

  strictEqual(failures.length, 1);
  match(failures[0].what, /no seam declaration/);
});

test('a fenced example beside the real declaration is not a second one', () => {
  deepStrictEqual(
    check(design('Seam: index.mjs\n\n~~~md\nSeam: none — example\n~~~')),
    [],
  );
});

test('CRLF line endings do not hide the declaration', () => {
  deepStrictEqual(check('# Design\r\n\r\nSeam: index.mjs\r\n'), []);
  strictEqual(check('# Design\r\n\r\nSeam:\r\n').length, 1);
});

test('a fence line with an info string opens a block but does not close one', () => {
  const failures = check(design('```\nx\n```js\nSeam: example.mjs\n```'));

  strictEqual(failures.length, 1);
  match(failures[0].what, /no seam declaration/);
});

test('"none" followed by a hyphenated word is a seam name, not none', () => {
  deepStrictEqual(check(design('Seam: none-legacy.mjs')), []);
  strictEqual(check(design('Seam: none of these apply')).length, 1);
});

test('the missing-line fix says the key is plain text at the start of a line', () => {
  match(check(design('**Seam:** index.mjs'))[0].fix, /plain text at the start of a line/);
});
