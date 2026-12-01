import { deepStrictEqual, strictEqual } from 'node:assert/strict';
import { test } from 'node:test';
import { parseDenyList } from './deny.mjs';
import { findHits, formatHit, parseLog } from './match.mjs';

const { patterns } = parseDenyList('acme-internal\n[a-z0-9-]+\\.corp\\.example\n');

test('a hit names its source, its line and the pattern', () => {
  const hits = findHits(
    [{ name: 'stdin', text: 'Summary\n\nDeployed from ACME-internal tooling.\n' }],
    patterns,
  );

  deepStrictEqual(hits, [{ source: 'stdin', line: 3, pattern: 'acme-internal' }]);
  strictEqual(formatHit(hits[0]), 'stdin:3: matches /acme-internal/i');
});

test('clean text has no hits', () => {
  deepStrictEqual(
    findHits([{ name: 'stdin', text: 'Adds a check.\nNothing private.\n' }], patterns),
    [],
  );
});

test('a pattern covers a shape, such as a host suffix', () => {
  const hits = findHits(
    [{ name: 'design.md', text: 'Reads from db-1.corp.example at start.' }],
    patterns,
  );

  deepStrictEqual(hits, [
    { source: 'design.md', line: 1, pattern: '[a-z0-9-]+\\.corp\\.example' },
  ]);
});

test('one hit per pattern per line, however often it matches there', () => {
  const hits = findHits(
    [{ name: 'stdin', text: 'acme-internal and acme-internal\n' }],
    patterns,
  );

  strictEqual(hits.length, 1);
});

test('two patterns on one line are two hits, in list order', () => {
  const hits = findHits(
    [{ name: 'stdin', text: 'acme-internal on a.corp.example\n' }],
    patterns,
  );

  deepStrictEqual(
    hits.map((h) => h.pattern),
    ['acme-internal', '[a-z0-9-]+\\.corp\\.example'],
  );
});

test('hits keep source order, then line order', () => {
  const hits = findHits(
    [
      { name: 'b.md', text: 'ok\nacme-internal\n' },
      { name: 'a.md', text: 'acme-internal\n' },
    ],
    patterns,
  );

  deepStrictEqual(
    hits.map((h) => `${h.source}:${h.line}`),
    ['b.md:2', 'a.md:1'],
  );
});

test('CRLF line endings do not shift line numbers', () => {
  const hits = findHits([{ name: 'stdin', text: 'one\r\ntwo\r\nacme-internal\r\n' }], patterns);

  strictEqual(hits[0].line, 3);
});

const SHA_A = 'a'.repeat(40);
const SHA_B = 'b'.repeat(40);

test('git log -z output splits into one source per commit, named by short SHA', () => {
  // `git log -z --format=%H%n%B` separates commits with NUL; %B ends with a
  // newline.
  const stdout = `${SHA_A}\nfeat: one\n\nBody on acme-internal.\n\0${SHA_B}\nfix: two\n`;
  const sources = parseLog(stdout);

  deepStrictEqual(sources, [
    { name: `commit ${SHA_A.slice(0, 12)}`, text: 'feat: one\n\nBody on acme-internal.\n' },
    { name: `commit ${SHA_B.slice(0, 12)}`, text: 'fix: two\n' },
  ]);
});

test('a commit message hit names the commit and the message line', () => {
  const stdout = `${SHA_A}\nfeat: one\nacme-internal in the body\n`;
  const hits = findHits(parseLog(stdout), patterns);

  deepStrictEqual(hits, [
    { source: `commit ${SHA_A.slice(0, 12)}`, line: 2, pattern: 'acme-internal' },
  ]);
});

test('an empty range is no commits', () => {
  deepStrictEqual(parseLog(''), []);
});
