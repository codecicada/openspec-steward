/**
 * The verdict on a settled head, and the lines that print it.
 *
 * With required names, green is every required name present (from its app
 * when the rule binds one) and reading `success`. Checks that are not
 * required are listed apart: a failure among them is not green, a `skipped`
 * or `neutral` one is. With no required names, every check must read
 * `success`. Either way `skipped` on a judged check is never green here: it
 * exits 6 and the archive-head rule is re-derived by the reader, by hand
 * (docs/archive-head.md). A bin that waived a test job would be the trust that
 * rule withholds.
 *
 * Exit codes: 0 green, 1 not green, 6 green but for `skipped` checks.
 */
import { satisfies, missingRequired } from './poll.mjs';

/** Worse is higher. Anything unlisted (failure, cancelled, in_progress, ...) is worst. */
function rank(conclusion) {
  if (conclusion === 'success') return 0;
  if (conclusion === 'skipped') return 1;
  if (conclusion === 'neutral') return 2;
  return 3;
}

function push(list, name) {
  if (!list.includes(name)) list.push(name);
}

function worst(checks) {
  return checks.reduce((w, c) => (rank(c.conclusion) > rank(w) ? c.conclusion : w), 'success');
}

/**
 * `strict` is set when a source of required names could not be read: a
 * check it would have required may sit among the others, so they are held to
 * the every-check rule rather than let `skipped` or `neutral` pass quietly.
 *
 * @param {{checks: object[], required: {name: string, appId: number|null}[], strict?: boolean}} p
 * @returns {{rule: 'required'|'every', strict: boolean, verdict: 'green'|'not green'|'skipped', exit: 0|1|6,
 *   judged: object[], other: object[], missing: string[], failing: string[], skipped: string[]}}
 */
export function judge({ checks, required, strict = false }) {
  const failing = [];
  const skipped = [];
  let judged;
  let other;
  let missing = [];

  if (required.length > 0) {
    judged = checks.filter((ch) => required.some((req) => satisfies(ch, req)));
    other = checks.filter((ch) => !judged.includes(ch));
    missing = [...new Set(missingRequired(checks, required))];
    for (const req of required) {
      const mine = checks.filter((ch) => satisfies(ch, req));
      if (mine.length === 0) continue;
      const w = worst(mine);
      if (w === 'skipped') push(skipped, req.name);
      else if (w !== 'success') push(failing, req.name);
    }
    // Not required: only skipped and neutral pass quietly, and only when every
    // source was read. Anything else that is not success, a check still
    // pending included, is reported.
    for (const name of [...new Set(other.map((ch) => ch.name))].sort()) {
      const w = worst(other.filter((ch) => ch.name === name));
      if (strict && w === 'skipped') push(skipped, name);
      else if (strict ? w !== 'success' : rank(w) === 3) push(failing, name);
    }
  } else {
    judged = checks;
    other = [];
    for (const name of [...new Set(checks.map((ch) => ch.name))].sort()) {
      const w = worst(checks.filter((ch) => ch.name === name));
      if (w === 'skipped') skipped.push(name);
      else if (w !== 'success') failing.push(name);
    }
  }

  const rule = required.length > 0 ? 'required' : 'every';
  const base = { rule, strict: rule === 'required' && strict, judged, other, missing, failing, skipped };
  if (missing.length > 0 || failing.length > 0) return { ...base, verdict: 'not green', exit: 1 };
  if (skipped.length > 0) return { ...base, verdict: 'skipped', exit: 6 };
  return { ...base, verdict: 'green', exit: 0 };
}

const lines = (checks) => checks.map((ch) => `${ch.conclusion}\t${ch.name}`).sort();

function describeSource(s) {
  if (s.status === 'read') return `${s.source}: ${s.count} name${s.count === 1 ? '' : 's'}`;
  if (s.status === 'unreadable') return `${s.source}: unreadable (${s.error})`;
  return `${s.source}: none`;
}

/**
 * @param {{pinned: string, pr: number|string, base: string,
 *   sources: {source: string, status: 'read'|'none'|'unreadable', count?: number, error?: string}[],
 *   result: ReturnType<typeof judge>}} p
 * @returns {string[]}
 */
export function format({ pinned, pr, base, sources, result }) {
  const read = sources.map(describeSource).join('; ');
  const out = [`pinned: ${pinned} (pull request #${pr}, base ${base})`];

  if (result.rule === 'required') {
    const held = result.strict ? ', and every other check held to success because a source was unreadable' : '';
    out.push(`rule: required checks${held} (${read})`);
    out.push('required:', ...lines(result.judged), ...result.missing.map((n) => `missing\t${n}`));
    out.push('not required:', ...lines(result.other));
  } else {
    out.push(`rule: every check (no required check readable; ${read})`);
    out.push('checks:', ...lines(result.judged));
  }

  if (result.verdict === 'green') {
    out.push('verdict: green');
  } else if (result.verdict === 'skipped') {
    out.push(
      `verdict: skipped: ${result.skipped.join(', ')}; green only if the archive-head rule is re-derived (docs/archive-head.md)`,
    );
  } else {
    const names = [...result.missing.map((n) => `${n} (missing)`), ...result.failing];
    out.push(`verdict: not green: ${names.join(', ')}`);
  }
  return out;
}
