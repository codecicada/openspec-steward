/**
 * One poll at a time: wait, finish, stop or time out. One case per scenario of
 * "It waits on one pinned head", "It stops when the head moves" and "It times
 * out" in `ci-wait`. The clock is a number passed in, so no case sleeps.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { normalise, step } from './poll.mjs';

const PIN = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);
const SETTLE = 30_000;

const done = (name, conclusion = 'success', appId = 15368) => ({ name, state: 'completed', conclusion, appId });
const running = (name, appId = 15368) => ({ name, state: 'pending', conclusion: 'in_progress', appId });

function poll(over = {}) {
  return {
    pinned: PIN,
    head: PIN,
    checks: [done('unit'), done('smoke')],
    required: [{ name: 'unit', appId: 15368 }, { name: 'smoke', appId: null }],
    now: 100_000,
    deadline: 1_000_000,
    settleMs: SETTLE,
    state: undefined,
    ...over,
  };
}

/** Two polls SETTLE apart over the same checks: the second one is settled. */
function settled(over = {}) {
  const first = step(poll(over));
  return step(poll({ ...over, now: 100_000 + SETTLE, state: first.state }));
}

test('normalise: check runs and statuses share one shape', () => {
  const got = normalise({
    checkRuns: [
      { name: 'unit', status: 'completed', conclusion: 'success', app: { id: 15368 } },
      { name: 'lint', status: 'queued', conclusion: null, app: { id: 15368 } },
      { name: 'e2e', status: 'in_progress', conclusion: null, app: null },
    ],
    statuses: [
      { context: 'ci/legacy', state: 'pending' },
      { context: 'ci/deploy', state: 'error' },
    ],
  });
  assert.deepEqual(got, [
    { name: 'unit', state: 'completed', conclusion: 'success', appId: 15368 },
    { name: 'lint', state: 'pending', conclusion: 'queued', appId: 15368 },
    { name: 'e2e', state: 'pending', conclusion: 'in_progress', appId: null },
    { name: 'ci/legacy', state: 'pending', conclusion: 'pending', appId: null },
    { name: 'ci/deploy', state: 'completed', conclusion: 'error', appId: null },
  ]);
});

test('nothing registered yet: wait', () => {
  const r = step(poll({ checks: [], settleMs: 0 }));
  assert.equal(r.action, 'wait');
  assert.match(r.waitingFor.join(' '), /no check/);
});

test('a check still running: wait, naming it', () => {
  const r = step(poll({ checks: [done('unit'), running('smoke')], settleMs: 0 }));
  assert.equal(r.action, 'wait');
  assert.deepEqual(r.waitingFor, ['smoke']);
});

test('a queued check also waits', () => {
  const r = step(poll({ checks: [done('unit'), { ...running('smoke'), conclusion: 'queued' }], settleMs: 0 }));
  assert.equal(r.action, 'wait');
});

test('a late job behind needs: a set that just changed waits out the window', () => {
  const first = step(poll({ checks: [done('unit')] }));
  // Within the window, a new completed check appears: the clock restarts.
  const second = step(poll({ checks: [done('unit'), done('smoke')], now: 100_000 + SETTLE - 1, state: first.state }));
  assert.equal(second.action, 'wait');
  const third = step(poll({ checks: [done('unit'), done('smoke')], now: 100_000 + SETTLE, state: second.state }));
  assert.equal(third.action, 'wait', 'only SETTLE - (SETTLE - 1) has passed since the set changed');
  const fourth = step(poll({ checks: [done('unit'), done('smoke')], now: 100_000 + 2 * SETTLE, state: third.state }));
  assert.equal(fourth.action, 'finish');
});

test('a required name missing inside the window: wait, naming it', () => {
  const r = step(poll({ checks: [done('unit')] }));
  assert.equal(r.action, 'wait');
  assert.deepEqual(r.waitingFor, ['smoke']);
});

test('a required name still missing after the window: finish, the judge reports it', () => {
  assert.equal(settled({ checks: [done('unit')] }).action, 'finish');
});

test('settled: every required name present, nothing pending, set unchanged for the window', () => {
  const first = step(poll());
  assert.equal(first.action, 'wait', 'the first poll has seen the set for no time at all');
  assert.equal(settled().action, 'finish');
});

test('a change of conclusion restarts the window too', () => {
  const first = step(poll({ checks: [done('unit'), running('smoke')] }));
  const second = step(poll({ checks: [done('unit'), done('smoke')], now: 100_000 + SETTLE, state: first.state }));
  assert.equal(second.action, 'wait');
});

test('settle 0 finishes on the first settled poll', () => {
  assert.equal(step(poll({ settleMs: 0 })).action, 'finish');
});

test('pushed during the wait: stop, naming both SHAs', () => {
  const r = step(poll({ head: OTHER }));
  assert.equal(r.action, 'stop');
  assert.match(r.reason, new RegExp(PIN));
  assert.match(r.reason, new RegExp(OTHER));
});

test('the head check comes before everything, a green set included', () => {
  assert.equal(step(poll({ head: OTHER, settleMs: 0 })).action, 'stop');
});

test('timed out: a check still running at the deadline is named', () => {
  const r = step(poll({ checks: [done('unit'), running('smoke')], now: 1_000_000 }));
  assert.equal(r.action, 'timeout');
  assert.deepEqual(r.waitingFor, ['smoke']);
});

test('a settled set at the deadline finishes rather than timing out', () => {
  const first = step(poll());
  const r = step(poll({ now: 1_000_000, state: first.state }));
  assert.equal(r.action, 'finish');
});
