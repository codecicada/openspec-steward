/**
 * One poll of a pinned head, decided without I/O: wait, finish, stop or time
 * out. The shell in `../index.mjs` does the calls and the sleeping, and feeds
 * each poll here with the clock reading and the state this returned last time.
 *
 * A check is `{ name, state: 'pending'|'completed', conclusion, appId }`, where
 * `conclusion` is what `/verify-green` has always printed: the conclusion once
 * completed, the status (`queued`, `in_progress`, `pending`, ...) before.
 */

/**
 * Check runs (`commits/<SHA>/check-runs`) and commit statuses
 * (`commits/<SHA>/status`, its `statuses`) in one shape. A ruleset's required
 * context can be met by either kind, so both are read.
 */
export function normalise({ checkRuns = [], statuses = [] }) {
  const runs = checkRuns.map((r) => {
    const completed = r.status === 'completed';
    return {
      name: r.name,
      state: completed ? 'completed' : 'pending',
      conclusion: completed ? (r.conclusion ?? 'completed') : (r.status ?? 'pending'),
      appId: r.app?.id ?? null,
    };
  });
  const sts = statuses.map((s) => ({
    name: s.context,
    state: s.state === 'pending' ? 'pending' : 'completed',
    conclusion: s.state,
    appId: null,
  }));
  return [...runs, ...sts];
}

/** True when `check` can satisfy `req`: the same name, and the same app when the rule binds one. */
export function satisfies(check, req) {
  return check.name === req.name && (req.appId === null || check.appId === req.appId);
}

/** Required names with no matching check on the SHA. */
export function missingRequired(checks, required) {
  return required.filter((req) => !checks.some((c) => satisfies(c, req))).map((r) => r.name);
}

function signature(checks) {
  return checks
    .map((c) => `${c.name}\u0000${c.appId}\u0000${c.conclusion}`)
    .sort()
    .join('\u0001');
}

/**
 * @param {object} p
 * @param {string} p.pinned    the SHA pinned at the start
 * @param {string} p.head      the pull request's head on this poll
 * @param {object[]} p.checks  normalised checks on the pinned SHA
 * @param {{name: string, appId: number|null}[]} p.required
 * @param {number} p.now       ms
 * @param {number} p.deadline  ms
 * @param {number} p.settleMs  how long the set must hold still, nothing pending
 * @param {{signature: string, since: number}|undefined} p.state  what the last step returned
 * @returns {{action: 'wait'|'finish'|'stop'|'timeout', state: object, waitingFor: string[], reason?: string}}
 */
export function step({ pinned, head, checks, required, now, deadline, settleMs, state }) {
  // First, before any judgement: a result about a head that is no longer the
  // pull request's head is the false green this bin exists to refuse.
  if (head !== pinned) {
    return {
      action: 'stop',
      state,
      waitingFor: [],
      reason: `head moved: pinned ${pinned}, pull request head is now ${head}`,
    };
  }

  const sig = signature(checks);
  const next = state && state.signature === sig ? state : { signature: sig, since: now };

  const pending = checks.filter((c) => c.state === 'pending').map((c) => c.name);
  const missing = missingRequired(checks, required);
  const quiet = checks.length > 0 && pending.length === 0;

  if (quiet && now - next.since >= settleMs) {
    return { action: 'finish', state: next, waitingFor: [] };
  }

  let waitingFor;
  if (checks.length === 0) waitingFor = [`no check on ${pinned} yet`];
  else if (pending.length > 0) waitingFor = [...new Set(pending)].sort();
  else if (missing.length > 0) waitingFor = missing;
  else waitingFor = [`the set to hold still for ${Math.round(settleMs / 1000)}s`];

  return { action: now >= deadline ? 'timeout' : 'wait', state: next, waitingFor };
}
