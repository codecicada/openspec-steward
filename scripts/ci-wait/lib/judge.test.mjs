/**
 * The verdict and the printed list. One case per scenario of "Green is judged
 * against the required checks", "Checks that are not required are listed
 * apart" and "The wait bin leaves the rule to the reader".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { judge, format } from './judge.mjs';

const APP = 15368;
const c = (name, conclusion = 'success', appId = APP) => ({ name, state: 'completed', conclusion, appId });
const REQUIRED = [
  { name: 'unit tests', appId: APP },
  { name: 'smoke', appId: null },
];
const READ = [
  { source: 'rulesets', status: 'read', count: 2 },
  { source: 'classic protection', status: 'none' },
];

test('required checks all pass: green, exit 0', () => {
  const r = judge({ checks: [c('unit tests'), c('smoke'), c('archive head')], required: REQUIRED });
  assert.equal(r.rule, 'required');
  assert.equal(r.verdict, 'green');
  assert.equal(r.exit, 0);
});

test('a required check fails: not green, exit 1, named', () => {
  const r = judge({ checks: [c('unit tests', 'failure'), c('smoke')], required: REQUIRED });
  assert.equal(r.exit, 1);
  assert.deepEqual(r.failing, ['unit tests']);
});

test('a required check still in progress is not green', () => {
  const r = judge({ checks: [{ ...c('unit tests'), state: 'pending', conclusion: 'in_progress' }, c('smoke')], required: REQUIRED });
  assert.equal(r.exit, 1);
});

test('required name missing: outstanding, exit 1', () => {
  const r = judge({ checks: [c('smoke')], required: [...REQUIRED, { name: 'unit tests (node 20)', appId: APP }] });
  assert.equal(r.exit, 1);
  assert.deepEqual(r.missing, ['unit tests', 'unit tests (node 20)']);
});

test('same name from another app: the required name is outstanding', () => {
  const r = judge({ checks: [c('unit tests', 'success', 999), c('smoke')], required: REQUIRED });
  assert.deepEqual(r.missing, ['unit tests']);
  assert.equal(r.exit, 1);
  assert.deepEqual(r.other.map((x) => x.name), ['unit tests'], 'the other app\'s run is listed apart');
});

test('an unbound required name accepts any app, statuses included', () => {
  const r = judge({ checks: [c('unit tests'), c('smoke', 'success', null)], required: REQUIRED });
  assert.equal(r.exit, 0);
});

test('duplicate names: judged by the worst', () => {
  const r = judge({ checks: [c('unit tests'), c('unit tests', 'failure'), c('smoke')], required: REQUIRED });
  assert.equal(r.exit, 1);
  assert.deepEqual(r.failing, ['unit tests']);
});

for (const bad of ['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure', 'error']) {
  test(`optional check reads ${bad}: exit 1 naming it`, () => {
    const r = judge({ checks: [c('unit tests'), c('smoke'), c('lint', bad)], required: REQUIRED });
    assert.equal(r.exit, 1);
    assert.deepEqual(r.failing, ['lint']);
  });
}

for (const fine of ['skipped', 'neutral']) {
  test(`optional check reads ${fine}: still green`, () => {
    const r = judge({ checks: [c('unit tests'), c('smoke'), c('sign-off', fine)], required: REQUIRED });
    assert.equal(r.exit, 0);
  });
}

test('a skipped required check: exit 6, named, never green', () => {
  const r = judge({ checks: [c('unit tests', 'skipped'), c('smoke'), c('archive head')], required: REQUIRED });
  assert.equal(r.verdict, 'skipped');
  assert.equal(r.exit, 6);
  assert.deepEqual(r.skipped, ['unit tests']);
});

test('skipped beside a failure is plain not green', () => {
  const r = judge({ checks: [c('unit tests', 'skipped'), c('smoke', 'failure')], required: REQUIRED });
  assert.equal(r.exit, 1);
});

test('no required names: the every-check rule', () => {
  const green = judge({ checks: [c('a'), c('b')], required: [] });
  assert.equal(green.rule, 'every');
  assert.equal(green.exit, 0);
  assert.equal(judge({ checks: [c('a'), c('b', 'neutral')], required: [] }).exit, 1);
  const skipped = judge({ checks: [c('a'), c('b', 'skipped')], required: [] });
  assert.equal(skipped.exit, 6);
  assert.deepEqual(skipped.skipped, ['b']);
});

test('format: sections sorted as conclusion<TAB>name, missing lines, rule and verdict', () => {
  const checks = [c('smoke'), c('unit tests', 'failure'), c('lint', 'skipped'), c('archive head')];
  const required = [...REQUIRED, { name: 'gate', appId: null }];
  const lines = format({ pinned: 'f'.repeat(40), pr: 7, base: 'master', sources: READ, result: judge({ checks, required }) });
  assert.deepEqual(lines, [
    `pinned: ${'f'.repeat(40)} (pull request #7, base master)`,
    'rule: required checks (rulesets: 2 names; classic protection: none)',
    'required:',
    'failure\tunit tests',
    'success\tsmoke',
    'missing\tgate',
    'not required:',
    'skipped\tlint',
    'success\tarchive head',
    'verdict: not green: gate (missing), unit tests',
  ]);
});

test('format: the every-check rule says why it applied', () => {
  const sources = [
    { source: 'rulesets', status: 'none' },
    { source: 'classic protection', status: 'unreadable', error: 'HTTP 403' },
  ];
  const lines = format({ pinned: 'f'.repeat(40), pr: 7, base: 'main', sources, result: judge({ checks: [c('b'), c('a', 'skipped')], required: [] }) });
  assert.equal(lines[1], 'rule: every check (no required check readable; rulesets: none; classic protection: unreadable (HTTP 403))');
  assert.deepEqual(lines.slice(2, 5), ['checks:', 'skipped\ta', 'success\tb']);
  assert.match(lines.at(-1), /^verdict: skipped: a; green only if the archive-head rule is re-derived/);
});

test('format: green', () => {
  const lines = format({ pinned: 'f'.repeat(40), pr: 7, base: 'master', sources: READ, result: judge({ checks: [c('unit tests'), c('smoke')], required: REQUIRED }) });
  assert.equal(lines.at(-1), 'verdict: green');
  assert.deepEqual(lines.slice(-2, -1), ['not required:'], 'an empty section is still printed');
});

test('a source unreadable: optional checks are held to the every-check rule', () => {
  const checks = [c('unit tests'), c('smoke'), c('e2e', 'skipped'), c('docs', 'neutral')];
  const r = judge({ checks, required: REQUIRED, strict: true });
  assert.equal(r.exit, 1);
  assert.deepEqual(r.failing, ['docs']);
  assert.deepEqual(r.skipped, ['e2e']);
  assert.equal(judge({ checks: [c('unit tests'), c('smoke'), c('e2e', 'skipped')], required: REQUIRED, strict: true }).exit, 6);
});

test('a name required from two apps needs both', () => {
  const required = [{ name: 'ci', appId: 1 }, { name: 'ci', appId: 2 }];
  const r = judge({ checks: [c('ci', 'success', 1)], required });
  assert.deepEqual(r.missing, ['ci']);
  assert.equal(judge({ checks: [c('ci', 'success', 1), c('ci', 'success', 2)], required }).exit, 0);
  const f = judge({ checks: [c('ci', 'failure', 1), c('ci', 'failure', 2)], required });
  assert.deepEqual(f.failing, ['ci'], 'named once');
});

test('format: a strict judgement says why', () => {
  const sources = [
    { source: 'rulesets', status: 'read', count: 2 },
    { source: 'classic protection', status: 'unreadable', error: 'HTTP 403' },
  ];
  const lines = format({ pinned: 'f'.repeat(40), pr: 7, base: 'master', sources, result: judge({ checks: [c('unit tests'), c('smoke')], required: REQUIRED, strict: true }) });
  assert.equal(lines[1], 'rule: required checks, and every other check held to success because a source was unreadable (rulesets: 2 names; classic protection: unreadable (HTTP 403))');
});
