/**
 * Required check names, from the two places a base branch keeps them.
 *
 * Each name is `{ name, appId }`. `appId` is the app the rule binds the check
 * to (`integration_id` in a ruleset, `app_id` in classic protection), or null
 * when any app may report it. GitHub matches a bound check by app as well as
 * name, so a same-named run from another app does not satisfy it.
 */

/**
 * `gh api repos/<owner>/<repo>/rules/branches/<base>`: every active rule on the
 * branch, of every type. Only `required_status_checks` rules name checks.
 * @returns {{name: string, appId: number|null}[]}
 */
export function requiredFromRules(rules) {
  if (!Array.isArray(rules)) return [];
  const out = [];
  for (const rule of rules) {
    if (rule?.type !== 'required_status_checks') continue;
    for (const c of rule.parameters?.required_status_checks ?? []) {
      if (typeof c?.context !== 'string') continue;
      out.push({ name: c.context, appId: c.integration_id ?? null });
    }
  }
  return mergeRequired([out]);
}

/**
 * `gh api repos/<owner>/<repo>/branches/<base>/protection/required_status_checks`.
 * `checks[]` carries the app; older responses carry only `contexts[]`.
 * @returns {{name: string, appId: number|null}[]}
 */
export function requiredFromClassic(body) {
  if (!body || typeof body !== 'object') return [];
  if (Array.isArray(body.checks) && body.checks.length > 0) {
    return mergeRequired([
      body.checks
        .filter((c) => typeof c?.context === 'string')
        .map((c) => ({ name: c.context, appId: c.app_id ?? null })),
    ]);
  }
  if (Array.isArray(body.contexts)) {
    return mergeRequired([
      body.contexts.filter((c) => typeof c === 'string').map((name) => ({ name, appId: null })),
    ]);
  }
  return [];
}

/**
 * One entry per name and app across sources, in first-seen order. A name bound
 * to an app by any source stays bound, since a bound check also satisfies the
 * unbound rule. A name bound to two apps keeps both: GitHub enforces both.
 */
export function mergeRequired(lists) {
  const byName = new Map();
  for (const list of lists) {
    for (const r of list) {
      if (!byName.has(r.name)) byName.set(r.name, []);
      const apps = byName.get(r.name);
      const appId = r.appId ?? null;
      if (!apps.includes(appId)) apps.push(appId);
    }
  }
  const out = [];
  for (const [name, apps] of byName) {
    const bound = apps.filter((a) => a !== null);
    for (const appId of bound.length ? bound : [null]) out.push({ name, appId });
  }
  return out;
}
