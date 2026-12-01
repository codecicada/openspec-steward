/**
 * The two protection responses, turned into required names. One case per
 * shape, plus the ruleset response this repository's own `master` returned
 * when the change was written.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { requiredFromRules, requiredFromClassic, mergeRequired } from './required.mjs';

// Trimmed from `gh api repos/<owner>/<repo>/rules/branches/master` on this
// repository: three rule types that are not status checks, then the one that is.
const RULES = [
  { type: 'deletion' },
  { type: 'non_fast_forward' },
  { type: 'pull_request', parameters: { required_approving_review_count: 0 } },
  {
    type: 'required_status_checks',
    parameters: {
      strict_required_status_checks_policy: true,
      required_status_checks: [
        { context: 'unit tests (node 20)', integration_id: 15368 },
        { context: 'unit tests (node 22)', integration_id: 15368 },
        { context: 'unit tests (node 24)', integration_id: 15368 },
        { context: 'bin smoke test', integration_id: 15368 },
        { context: 'gate refusals', integration_id: 15368 },
        { context: 'plugin validate', integration_id: 15368 },
      ],
    },
  },
];

test('rulesets: only required_status_checks rules, each with its app', () => {
  const got = requiredFromRules(RULES);
  assert.equal(got.length, 6);
  assert.deepEqual(got[0], { name: 'unit tests (node 20)', appId: 15368 });
  assert.ok(got.every((r) => r.appId === 15368));
});

test('rulesets: a context with no integration_id binds no app', () => {
  const got = requiredFromRules([
    { type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'lint' }] } },
  ]);
  assert.deepEqual(got, [{ name: 'lint', appId: null }]);
});

test('rulesets: two rulesets naming one check give it once', () => {
  const rule = { type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'lint', integration_id: 1 }] } };
  assert.deepEqual(requiredFromRules([rule, rule]), [{ name: 'lint', appId: 1 }]);
});

test('rulesets: no rules, or not an array, give none', () => {
  assert.deepEqual(requiredFromRules([]), []);
  assert.deepEqual(requiredFromRules({ message: 'Not Found' }), []);
});

test('classic: checks[] carries the app', () => {
  const got = requiredFromClassic({
    contexts: ['build', 'lint'],
    checks: [
      { context: 'build', app_id: 15368 },
      { context: 'lint', app_id: null },
    ],
  });
  assert.deepEqual(got, [
    { name: 'build', appId: 15368 },
    { name: 'lint', appId: null },
  ]);
});

test('classic: contexts[] alone binds no app', () => {
  assert.deepEqual(requiredFromClassic({ contexts: ['build'] }), [{ name: 'build', appId: null }]);
});

test('merge: one name required by both sources is kept once, app bound if either binds it', () => {
  const got = mergeRequired([
    [{ name: 'build', appId: null }],
    [{ name: 'build', appId: 7 }, { name: 'lint', appId: null }],
  ]);
  assert.deepEqual(got, [
    { name: 'build', appId: 7 },
    { name: 'lint', appId: null },
  ]);
});

test('merge: one name bound to two apps keeps both bindings', () => {
  const got = mergeRequired([
    [{ name: 'ci', appId: 1 }],
    [{ name: 'ci', appId: 2 }],
  ]);
  assert.deepEqual(got, [
    { name: 'ci', appId: 1 },
    { name: 'ci', appId: 2 },
  ]);
});
