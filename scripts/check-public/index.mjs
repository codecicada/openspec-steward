#!/usr/bin/env node
/**
 * openspec-check-public: does text about to be published name something
 * private?
 *
 * In a repository that declares `"public": true` in `openspec-steward.json`,
 * matches the text the change flow publishes against a deny-list kept outside
 * the tree: a pull request body or a commit message on stdin, the files of a
 * change folder, and the messages of the commits on the branch.
 *
 * Exit 0 when nothing matches, or when the repository is not declared public
 * (said on stderr: nothing was checked). Exit 1 on any hit, each printed as
 * `<source>:<line>: matches /<pattern>/i`. Exit 2 when the check could not run:
 * a usage error, no deny-list, a deny-list inside the tree, an empty list, an
 * invalid pattern or declaration, no repository root, a path that is missing or
 * cannot be read, `git` failing. Exit 2 is never a pass.
 *
 * This file owns every read and the git subprocesses; `lib/` is pure.
 */
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CONFIG_FILE,
  LEGACY_CONFIG_FILE,
  selectConfig,
} from '../check-specs/lib/config.mjs';
import { denyLocation, insideRoot, parseDenyList } from './lib/deny.mjs';
import { findHits, formatHit, parseLog } from './lib/match.mjs';

const NAME = 'openspec-check-public';

const USAGE = `usage: ${NAME} [--stdin] [--path <file-or-dir>]... [--log <base>]
                            [--deny <file>] [--root <dir>]

  --stdin   scan text on stdin: a pull request body, a commit message
  --path    scan a file, or every file under a directory (repeatable),
            relative to the root; e.g. a change folder
  --log     scan the messages of the commits in <base>..HEAD
  --deny    the deny-list; default $OPENSPEC_STEWARD_DENY, then
            $XDG_CONFIG_HOME/openspec-steward/deny, then
            ~/.config/openspec-steward/deny. Never inside the repository.
  --root    the repository root (default: git rev-parse --show-toplevel)

Runs only when ${CONFIG_FILE} declares "public": true. The deny-list holds one
case-insensitive regular expression per line; # comments and blank lines are
ignored.

Exits 0 when nothing matches or the repository is not declared public, 1 on any
hit, 2 when the check could not run.`;

/** Directories never walked: not text the flow publishes. */
const SKIP_DIRS = new Set(['.git', 'node_modules']);

class Refusal extends Error {}

/** @returns {{ stdin: boolean, paths: string[], log?: string, deny?: string, root?: string }} */
export function parseArgs(argv) {
  const args = { stdin: false, paths: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--stdin') {
      args.stdin = true;
      continue;
    }
    if (!['--path', '--log', '--deny', '--root'].includes(flag)) {
      throw new Refusal(`unknown argument: ${flag}\n\n${USAGE}`);
    }
    const value = argv[i + 1];
    if (value === undefined || value === '') {
      throw new Refusal(`${flag} needs a value\n\n${USAGE}`);
    }
    i += 1;
    // A base starting with a dash would reach git as an option: `--output=x`
    // writes the log to a file and leaves nothing to scan, a silent pass.
    if (flag === '--log' && value.startsWith('-')) {
      throw new Refusal(`--log ${value}: a base cannot start with "-"`);
    }
    if (flag === '--path') args.paths.push(value);
    else args[flag.slice(2)] = value;
  }
  if (!args.stdin && args.paths.length === 0 && args.log === undefined) {
    throw new Refusal(`no source: give --stdin, --path or --log\n\n${USAGE}`);
  }
  return args;
}

function readOptional(abs) {
  return existsSync(abs) ? readFileSync(abs, 'utf8') : null;
}

/** `true`, `false`, or a Refusal for anything else. Notes go to stderr. */
function readDeclaration(root) {
  let config;
  try {
    config = selectConfig({
      current: readOptional(join(root, CONFIG_FILE)),
      legacy: readOptional(join(root, LEGACY_CONFIG_FILE)),
    });
  } catch (error) {
    throw new Refusal(`cannot read the configuration: ${error.message}`);
  }
  for (const note of config.notes) console.error(note);
  if (typeof config.public !== 'boolean') {
    throw new Refusal(
      `"public" in ${config.file} must be true or false, not ${JSON.stringify(config.public)}`,
    );
  }
  return config.public;
}

function readPatterns(root, flag) {
  const { path, from } = denyLocation({
    flag,
    env: process.env,
    home: homedir(),
    cwd: process.cwd(),
  });
  if (!existsSync(path) || !statSync(path).isFile()) {
    throw new Refusal(
      `no deny-list at ${path} (from ${from}). Write one there, outside the repository: one pattern per line`,
    );
  }
  // Real paths on both sides: a symlink from outside into the tree is still
  // inside it.
  if (insideRoot(realpathSync(root), realpathSync(path))) {
    throw new Refusal(
      `the deny-list ${path} is inside the repository; it must live outside the tree, or committing it publishes what it protects`,
    );
  }
  const { patterns, errors } = parseDenyList(readFileSync(path, 'utf8'));
  if (errors.length > 0) {
    throw new Refusal(
      errors.map((e) => `${path}: line ${e.line}: invalid pattern ${e.message}`).join('\n'),
    );
  }
  if (patterns.length === 0) {
    throw new Refusal(`the deny-list ${path} holds no patterns; a check against nothing is not a pass`);
  }
  return patterns;
}

/**
 * The repository root: `--root` when given, which must exist, else git's top
 * level. Never the bare working directory: run from a subdirectory, that holds
 * no `openspec-steward.json`, and the check would pass as "not declared".
 */
function resolveRoot(flag) {
  if (flag !== undefined) {
    const root = resolve(flag);
    if (!existsSync(root) || !statSync(root).isDirectory()) {
      throw new Refusal(`--root ${flag}: no such directory`);
    }
    return root;
  }
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  if (r.error || r.status !== 0) {
    throw new Refusal('not inside a git repository; pass --root <dir>');
  }
  return r.stdout.trim();
}

/**
 * Every text file under `abs`, sorted, named relative to the root.
 *
 * A symlinked directory is not walked, so a link loop cannot recurse; a
 * symlinked file is read through its link. A file that cannot be read throws,
 * and `main` turns that into exit 2: an unread file is not a clean one.
 */
function collectFiles(root, abs, out, { top }) {
  const link = lstatSync(abs);
  const stat = link.isSymbolicLink() ? statSync(abs) : link;
  const name = relative(root, abs) || abs;
  if (stat.isDirectory()) {
    if (link.isSymbolicLink() && !top) {
      console.error(`${NAME}: skipped ${name}: a symlinked directory is not walked`);
      return;
    }
    for (const entry of readdirSync(abs).sort()) {
      if (!SKIP_DIRS.has(entry)) collectFiles(root, join(abs, entry), out, { top: false });
    }
    return;
  }
  if (!stat.isFile()) return;
  const text = readFileSync(abs, 'utf8');
  // A NUL byte means binary, or UTF-16: said on stderr, never dropped silently.
  if (text.includes('\0')) {
    console.error(`${NAME}: skipped ${name}: binary or not UTF-8`);
    return;
  }
  out.push({ name, text });
}

function readLog(root, base) {
  const r = spawnSync('git', ['log', '-z', '--format=%H%n%B', `${base}..HEAD`], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error || r.status !== 0) {
    throw new Refusal(
      `git log ${base}..HEAD failed: ${(r.stderr || r.error?.message || '').trim()}`,
    );
  }
  return parseLog(r.stdout);
}

function collectSources(root, args) {
  const sources = [];
  if (args.stdin) {
    sources.push({ name: 'stdin', text: readFileSync(0, 'utf8') });
  }
  for (const path of args.paths) {
    const abs = resolve(root, path);
    if (!existsSync(abs)) throw new Refusal(`--path ${path}: no such file or directory`);
    collectFiles(root, abs, sources, { top: true });
  }
  if (args.log !== undefined) {
    sources.push(...readLog(root, args.log));
  }
  return sources;
}

export function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(USAGE);
    return 0;
  }
  try {
    const args = parseArgs(argv);
    const root = resolveRoot(args.root);

    if (!readDeclaration(root)) {
      console.error(
        `${NAME}: ${root} is not declared public ("public": true in ${CONFIG_FILE}); nothing checked`,
      );
      return 0;
    }

    const patterns = readPatterns(root, args.deny);
    const sources = collectSources(root, args);
    const hits = findHits(sources, patterns);

    for (const hit of hits) console.log(formatHit(hit));
    if (hits.length > 0) {
      const named = new Set(hits.map((h) => h.source)).size;
      console.log(
        `public text check: ${hits.length} hit(s) in ${named} source(s); reword the text, or narrow the pattern in the deny-list`,
      );
      return 1;
    }
    console.log(
      `public text check passed: ${sources.length} source(s), ${patterns.length} pattern(s)`,
    );
    return 0;
  } catch (error) {
    // Anything that stopped the check, an I/O error included, is exit 2. A
    // crash would exit 1, which the flow reads as "hits found" with none named.
    console.error(`${NAME}: ${error.message}`);
    return 2;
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

// `exitCode`, not `exit()`: a long list of hits written to a pipe must not be
// cut off by the process ending before stdout drains.
if (invokedDirectly()) {
  process.exitCode = main(process.argv.slice(2));
}
