#!/usr/bin/env node
/**
 * openspec-wait-ci: wait for a pull request's CI on one pinned head SHA, then
 * list its checks by name and judge them against the base branch's required
 * checks.
 *
 * `gh pr checks --watch` exits 0 when its head is replaced mid-watch, and a
 * wait loop written by hand solves the same race again each time. This pins
 * the SHA once, reads only checks on that SHA, and stops if the pull request's
 * head moves.
 *
 * This file owns `gh`, the clock and the exit code; `lib/` is pure. Uses `gh`
 * only, so the package keeps no dependencies, and auth is whatever `gh` has.
 */
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { requiredFromRules, requiredFromClassic, mergeRequired } from './lib/required.mjs';
import { normalise, step } from './lib/poll.mjs';
import { judge, format } from './lib/judge.mjs';

export const EXIT = { green: 0, notGreen: 1, usage: 2, headMoved: 3, timeout: 4, unreadable: 5, skipped: 6 };

const USAGE = `usage: openspec-wait-ci <pr> [--repo <owner/name>] [--sha <sha>]
                        [--interval <s>] [--timeout <s>] [--settle <s>]

Waits until the pull request's pinned head has at least one check, none
queued, in progress or pending, and the set unchanged for --settle seconds.
A required name still absent then is reported missing, not waited for. Then
prints each check as conclusion<TAB>name, required and not required apart,
and a verdict. With no required check readable, every check must pass; a
check that registers more than --settle seconds after the others can then be
missed, so lengthen --settle where CI queues slowly.

  --repo      owner/name (default: the repository gh resolves for the PR)
  --sha       pin this full SHA instead of the PR's head; a mismatch stops at once
  --interval  seconds between polls (default 15; doubles on a rate limit, to 300)
  --timeout   seconds before giving up (default 1800)
  --settle    seconds the set must hold still (default 30)

Exit codes:
  0  green: every required check (or, with none readable, every check) success
  1  not green: a failure, a missing required name, a failing optional check
  2  usage error
  3  head moved: the PR head is not the pinned SHA; both are named
  4  timed out; the checks still awaited are named
  5  could not read the PR or its checks
  6  green but for skipped checks: re-derive the archive-head rule by hand`;

const DEFAULTS = { interval: 15, timeout: 1800, settle: 30 };
const MAX_INTERVAL = 300;
const READ_STRIKES = 3;

/** @returns {{pr: string, repo?: string, sha?: string, interval: number, timeout: number, settle: number} | string} */
export function parseArgs(argv) {
  const out = { ...DEFAULTS };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      positional.push(a);
      continue;
    }
    const key = a.slice(2);
    if (!['repo', 'sha', 'interval', 'timeout', 'settle'].includes(key)) return `unknown argument: ${a}`;
    const value = argv[++i];
    if (value === undefined || value === '') return `${a} needs a value`;
    if (key === 'repo' || key === 'sha') {
      out[key] = value;
    } else {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0) return `${a} must be a number of seconds, 0 or more`;
      out[key] = n;
    }
  }
  if (positional.length !== 1) return 'one pull request number is required';
  if (!/^[1-9]\d*$/.test(positional[0])) return `not a pull request number: ${positional[0]}`;
  if (out.sha !== undefined && !/^[0-9a-f]{40}$/.test(out.sha)) return `--sha must be a full 40-character SHA: ${out.sha}`;
  if (out.repo !== undefined && !/^[^/\s]+\/[^/\s]+$/.test(out.repo)) return `--repo must be owner/name: ${out.repo}`;
  out.pr = positional[0];
  return out;
}

/** One `gh` call. Never throws: the caller decides what an error means. */
function gh(args) {
  const r = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) return { ok: false, error: r.error.message, http: null, rateLimited: false };
  if (r.status !== 0) {
    const error = (r.stderr || '').trim().split('\n').filter(Boolean).at(-1) || `gh exited ${r.status}`;
    const http = Number(/HTTP (\d{3})/.exec(r.stderr || '')?.[1]) || null;
    const rateLimited = http === 429 || /rate limit/i.test(r.stderr || '');
    return { ok: false, error, http, rateLimited };
  }
  try {
    return { ok: true, json: JSON.parse(r.stdout) };
  } catch (e) {
    return { ok: false, error: `unreadable JSON from gh ${args.join(' ')}: ${e.message}`, http: null, rateLimited: false };
  }
}

class ReadError extends Error {
  constructor(res) {
    super(res.error);
    this.rateLimited = res.rateLimited;
  }
}

function must(res) {
  if (!res.ok) throw new ReadError(res);
  return res.json;
}

/** Every page of a list endpoint whose body is `{ total_count, <key>: [...] }`. */
function allPages(path, key) {
  const items = [];
  for (let page = 1; ; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const body = must(gh(['api', `${path}${sep}per_page=100&page=${page}`]));
    const got = Array.isArray(body?.[key]) ? body[key] : [];
    items.push(...got);
    const total = typeof body?.total_count === 'number' ? body.total_count : items.length;
    if (got.length === 0 || items.length >= total) return items;
  }
}

/**
 * Every page of the branch's rules: an array endpoint, 30 to a page by
 * default, counting rules of every type. A required_status_checks rule on a
 * second page must not read as "none".
 */
function allRules(path) {
  const rules = [];
  for (let page = 1; ; page++) {
    const res = gh(['api', `${path}?per_page=100&page=${page}`]);
    if (!res.ok) return res;
    if (!Array.isArray(res.json)) return { ok: false, error: `${path}: not a list of rules`, http: null, rateLimited: false };
    rules.push(...res.json);
    if (res.json.length < 100) return { ok: true, json: rules };
  }
}

function readPr(pr, repo) {
  const args = ['pr', 'view', pr, '--json', 'headRefOid,baseRefName,url'];
  if (repo) args.push('--repo', repo);
  const body = must(gh(args));
  const m = /^https?:\/\/[^/]+\/([^/]+\/[^/]+)\/pull\/\d+/.exec(body.url ?? '');
  if (!body.headRefOid || !body.baseRefName || !m) {
    throw new ReadError({ error: `pull request #${pr}: no head, base or URL in gh's answer`, rateLimited: false });
  }
  return { head: body.headRefOid, base: body.baseRefName, repo: repo ?? m[1] };
}

/** Required names, and what each source said. A source that cannot be read is said, never skipped silently. */
function readRequired(repo, base) {
  const b = encodeURIComponent(base);
  const sources = [];
  const lists = [];

  const rules = allRules(`repos/${repo}/rules/branches/${b}`);
  if (rules.ok) {
    const names = requiredFromRules(rules.json);
    lists.push(names);
    sources.push(names.length ? { source: 'rulesets', status: 'read', count: names.length } : { source: 'rulesets', status: 'none' });
  } else {
    sources.push({ source: 'rulesets', status: 'unreadable', error: rules.error });
  }

  const classic = gh(['api', `repos/${repo}/branches/${b}/protection/required_status_checks`]);
  if (classic.ok) {
    const names = requiredFromClassic(classic.json);
    lists.push(names);
    sources.push(names.length ? { source: 'classic protection', status: 'read', count: names.length } : { source: 'classic protection', status: 'none' });
  } else if (classic.http === 404 && /not protected|required status checks not enabled/i.test(classic.error)) {
    sources.push({ source: 'classic protection', status: 'none' });
  } else {
    // Needs admin rights; a 404 "Not Found" or a 403 is a read refused, not "none".
    sources.push({ source: 'classic protection', status: 'unreadable', error: classic.error });
  }

  return { required: mergeRequired(lists), sources, strict: sources.some((s) => s.status === 'unreadable') };
}

function readChecks(repo, sha) {
  return normalise({
    checkRuns: allPages(`repos/${repo}/commits/${sha}/check-runs?filter=latest`, 'check_runs'),
    statuses: allPages(`repos/${repo}/commits/${sha}/status`, 'statuses'),
  });
}

function readHead(pr, repo) {
  const body = must(gh(['pr', 'view', pr, '--repo', repo, '--json', 'headRefOid']));
  if (!body.headRefOid) throw new ReadError({ error: `pull request #${pr}: no head in gh's answer`, rateLimited: false });
  return body.headRefOid;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(USAGE);
    return EXIT.green;
  }
  const args = parseArgs(argv);
  if (typeof args === 'string') {
    console.error(`openspec-wait-ci: ${args}\n\n${USAGE}`);
    return EXIT.usage;
  }

  let pr;
  let required;
  let sources;
  let strict;
  try {
    pr = readPr(args.pr, args.repo);
    ({ required, sources, strict } = readRequired(pr.repo, pr.base));
  } catch (e) {
    console.error(`openspec-wait-ci: ${e.message}`);
    return EXIT.unreadable;
  }

  const pinned = args.sha ?? pr.head;
  const started = Date.now();
  const deadline = started + args.timeout * 1000;
  const base = args.interval * 1000;
  let interval = base;
  let strikes = 0;
  let state;
  let checks = [];
  let lastNote = '';
  console.error(`openspec-wait-ci: pinned ${pinned} for pull request #${args.pr} (${pr.repo}, base ${pr.base})`);

  for (;;) {
    let head;
    try {
      head = readHead(args.pr, pr.repo);
      if (head === pinned) checks = readChecks(pr.repo, pinned);
      strikes = 0;
      interval = base;
    } catch (e) {
      if (!(e instanceof ReadError)) throw e;
      if (e.rateLimited) {
        interval = Math.min(Math.max(interval * 2, 1000), MAX_INTERVAL * 1000);
        console.error(`openspec-wait-ci: rate limited; next poll in ${Math.round(interval / 1000)}s`);
      } else if (++strikes >= READ_STRIKES) {
        console.error(`openspec-wait-ci: ${READ_STRIKES} reads failed in a row; last: ${e.message}`);
        return EXIT.unreadable;
      } else {
        console.error(`openspec-wait-ci: read failed (${strikes}/${READ_STRIKES}): ${e.message}`);
      }
      if (Date.now() >= deadline) {
        console.log(`verdict: timed out; the last read failed: ${e.message}`);
        return EXIT.timeout;
      }
      await sleep(Math.min(interval, Math.max(0, deadline - Date.now())));
      continue;
    }

    const now = Date.now();
    const r = step({ pinned, head, checks, required, now, deadline, settleMs: args.settle * 1000, state });
    state = r.state;

    if (r.action === 'stop') {
      console.log(`stopped: ${r.reason}`);
      return EXIT.headMoved;
    }
    if (r.action === 'finish') {
      const result = judge({ checks, required, strict });
      console.log(format({ pinned, pr: args.pr, base: pr.base, sources, result }).join('\n'));
      return result.exit;
    }
    if (r.action === 'timeout') {
      const lines = format({ pinned, pr: args.pr, base: pr.base, sources, result: judge({ checks, required, strict }) });
      lines[lines.length - 1] = `verdict: timed out after ${args.timeout}s, waiting for: ${r.waitingFor.join(', ')}`;
      console.log(lines.join('\n'));
      return EXIT.timeout;
    }

    const note = r.waitingFor.join(', ');
    if (note !== lastNote) {
      console.error(`openspec-wait-ci: ${Math.round((now - started) / 1000)}s, waiting for: ${note}`);
      lastNote = note;
    }
    await sleep(Math.min(interval, Math.max(0, deadline - Date.now())));
  }
}

/** Same guard as scripts/check-specs/index.mjs: npm installs a bin as a symlink. */
function invokedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  process.exit(await main(process.argv.slice(2)));
}
