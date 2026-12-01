/**
 * The deny-list: where it is, and what it holds.
 *
 * The list names the private things a public repository must not publish, so
 * it is never part of that repository. Committing it would publish exactly
 * what it protects. It is found outside the tree, in a fixed order, and a list
 * that resolves inside the repository root is refused by the entry point.
 *
 * Pure: the entry point passes the environment, the home directory and the
 * working directory in, and owns every read.
 */
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

export const DENY_ENV = 'OPENSPEC_STEWARD_DENY';

/**
 * Patterns from the list's text: one case-insensitive regular expression per
 * line. Blank lines and lines starting with `#` are ignored. An invalid
 * pattern is an error naming its line, never a skipped line: a pattern that
 * silently drops out reads as "nothing private here".
 *
 * Compiled without the `g` flag, so `regex.test` keeps no state between lines.
 *
 * @returns {{ patterns: { source: string, regex: RegExp, line: number }[],
 *             errors: { line: number, message: string }[] }}
 */
export function parseDenyList(text) {
  const patterns = [];
  const errors = [];

  text.split('\n').forEach((raw, index) => {
    const source = raw.trim();
    const line = index + 1;
    if (source === '' || source.startsWith('#')) {
      return;
    }
    try {
      patterns.push({ source, regex: new RegExp(source, 'i'), line });
    } catch (error) {
      errors.push({ line, message: `${source}: ${error.message}` });
    }
  });

  return { patterns, errors };
}

/**
 * Where the list is, and which setting chose it: the `--deny` flag, then
 * `$OPENSPEC_STEWARD_DENY`, then `$XDG_CONFIG_HOME/openspec-steward/deny`, then
 * `~/.config/openspec-steward/deny`.
 *
 * One location, not a search: a list named explicitly that is missing must be
 * reported, not quietly replaced by another list further down. An empty
 * variable counts as unset, so it cannot resolve to the working directory.
 */
export function denyLocation({ flag, env, home, cwd }) {
  if (flag) {
    return { path: resolve(cwd, flag), from: '--deny' };
  }
  if (env[DENY_ENV]) {
    return { path: resolve(cwd, env[DENY_ENV]), from: DENY_ENV };
  }
  if (env.XDG_CONFIG_HOME) {
    return {
      path: join(resolve(cwd, env.XDG_CONFIG_HOME), 'openspec-steward', 'deny'),
      from: 'XDG_CONFIG_HOME',
    };
  }
  return {
    path: join(home, '.config', 'openspec-steward', 'deny'),
    from: '~/.config',
  };
}

/** Is `path` the root or under it? Compared by path segments, not by prefix. */
export function insideRoot(root, path) {
  const rel = relative(root, path);
  const up = rel === '..' || rel.startsWith(`..${sep}`);
  return !up && !isAbsolute(rel);
}
